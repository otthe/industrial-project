import fs from "node:fs";
import readline from "node:readline";

const BLOCK_SIZE = 4096;

// ---------------------------------------------------------
// Binary format
// ---------------------------------------------------------
//
// Header:
//
// 4 bytes   magic: "CDAT"
// 1 byte    version
// 4 bytes   block size
//
// Block:
//
// 8 bytes   first index (uint64 LE)
// 4 bytes   record count (uint32 LE)
// 4 bytes   data size (uint32 LE)
// N bytes   records
//
// Record:
//
// variable  index delta (varuint)
// 3 bytes   packed channels (12 bits + 12 bits)
//
// ---------------------------------------------------------


// =========================================================
// VARINT
// =========================================================

function writeVarUint(value, output) {
    value = BigInt(value);

    while (value >= 128n) {
        output.push(Number((value & 0x7fn) | 0x80n));
        value >>= 7n;
    }

    output.push(Number(value));
}


function readVarUint(bytes, state) {
    let value = 0n;
    let shift = 0n;

    while (true) {
        if (state.pos >= bytes.length) {
            throw new Error("Unexpected end of data while reading varuint");
        }

        const byte = bytes[state.pos++];

        value |= BigInt(byte & 0x7f) << shift;

        // High bit = 0 means this is the final byte
        if ((byte & 0x80) === 0) {
            return value;
        }

        shift += 7n;
    }
}


// =========================================================
// CHANNEL PACKING
// =========================================================
//
// Each channel is 0..4095.
//
// 12 bits + 12 bits = 24 bits = 3 bytes.
//
//   bits  0..11 = channel 1
//   bits 12..23 = channel 2
//

function writeChannels(ch1, ch2, output) {

    if (ch1 < 0 || ch1 > 4095) {
        throw new Error(`channel 1 out of range: ${ch1}`);
    }

    if (ch2 < 0 || ch2 > 4095) {
        throw new Error(`channel 2 out of range: ${ch2}`);
    }

    const packed = ch1 | (ch2 << 12);

    output.push(
        packed & 0xff,
        (packed >>> 8) & 0xff,
        (packed >>> 16) & 0xff
    );
}


function readChannels(bytes, state) {

    if (state.pos + 3 > bytes.length) {
        throw new Error("Unexpected end of data while reading channels");
    }

    const packed =
        bytes[state.pos++] |
        (bytes[state.pos++] << 8) |
        (bytes[state.pos++] << 16);

    return {
        ch1: packed & 0xfff,
        ch2: (packed >>> 12) & 0xfff
    };
}


// =========================================================
// FILE HEADER
// =========================================================

function createHeader() {

    const buffer = Buffer.alloc(9);

    // "CDAT"
    buffer.write("CDAT", 0, 4, "ascii");

    // Version
    buffer.writeUInt8(1, 4);

    // Block size
    buffer.writeUInt32LE(BLOCK_SIZE, 5);

    return buffer;
}


function readHeader(buffer) {

    if (buffer.length < 9) {
        throw new Error("File is too small");
    }

    const magic = buffer.toString("ascii", 0, 4);

    if (magic !== "CDAT") {
        throw new Error(`Invalid magic: ${magic}`);
    }

    const version = buffer.readUInt8(4);

    if (version !== 1) {
        throw new Error(`Unsupported version: ${version}`);
    }

    const blockSize = buffer.readUInt32LE(5);

    return {
        version,
        blockSize
    };
}


// =========================================================
// WRITE ONE BLOCK
// =========================================================

function encodeBlock(records) {

    if (records.length === 0) {
        throw new Error("Cannot encode empty block");
    }

    const firstIndex = records[0].index;

    const data = [];

    let previousIndex = firstIndex;

    for (let i = 1; i < records.length; i++) {

        const record = records[i];

        const delta = record.index - previousIndex;

        if (delta <= 0n) {
            throw new Error(
                `Indexes must increase: ${previousIndex} -> ${record.index}`
            );
        }

        writeVarUint(delta, data);

        writeChannels(
            record.ch1,
            record.ch2,
            data
        );

        previousIndex = record.index;
    }

    //
    // Notice that the first record doesn't have a delta.
    //
    // Its index is stored in the block header.
    //
    // We DO need its channels, however.
    //

    const firstChannels = [];

    writeChannels(
        records[0].ch1,
        records[0].ch2,
        firstChannels
    );

    //
    // Put first record's channels before the remaining records.
    //

    const finalData = Buffer.from([
        ...firstChannels,
        ...data
    ]);

    //
    // Block header
    //
    // 8 bytes first index
    // 4 bytes record count
    // 4 bytes data size
    //

    const header = Buffer.alloc(16);

    header.writeBigUInt64LE(firstIndex, 0);
    header.writeUInt32LE(records.length, 8);
    header.writeUInt32LE(finalData.length, 12);

    return Buffer.concat([
        header,
        finalData
    ]);
}


// =========================================================
// CSV -> BINARY
// =========================================================

async function csvToBinary(inputFile, outputFile) {

    const input = fs.createReadStream(inputFile);

    const rl = readline.createInterface({
        input,
        crlfDelay: Infinity
    });

    const output = fs.createWriteStream(outputFile);

    //
    // Write file header
    //

    output.write(createHeader());

    let block = [];

    let lineNumber = 0;

    for await (const line of rl) {

        lineNumber++;

        if (!line.trim()) {
            continue;
        }

        const parts = line.split(",");

        if (parts.length !== 3) {
            throw new Error(
                `Invalid CSV at line ${lineNumber}: ${line}`
            );
        }

        const index = BigInt(parts[0].trim());
        const ch1 = Number(parts[1].trim());
        const ch2 = Number(parts[2].trim());

        block.push({
            index,
            ch1,
            ch2
        });

        if (block.length === BLOCK_SIZE) {

            const encoded = encodeBlock(block);

            await writeBuffer(output, encoded);

            block = [];
        }
    }

    //
    // Write final partial block
    //

    if (block.length > 0) {
        const encoded = encodeBlock(block);
        await writeBuffer(output, encoded);
    }

    output.end();

    await onceFinished(output);

    console.log(`Converted ${inputFile} -> ${outputFile}`);
}


// =========================================================
// BINARY -> RECORDS
// =========================================================

async function binaryToRecords(inputFile) {

    const buffer = fs.readFileSync(inputFile);

    const header = readHeader(buffer);

    console.log("Header:");
    console.log(header);

    let pos = 9;

    let recordsRead = 0;

    while (pos < buffer.length) {

        //
        // Block header
        //

        if (pos + 16 > buffer.length) {
            throw new Error("Incomplete block header");
        }

        const firstIndex = buffer.readBigUInt64LE(pos);
        const recordCount = buffer.readUInt32LE(pos + 8);
        const dataSize = buffer.readUInt32LE(pos + 12);

        pos += 16;

        console.log(
            `Block: firstIndex=${firstIndex}, records=${recordCount}, bytes=${dataSize}`
        );

        if (pos + dataSize > buffer.length) {
            throw new Error("Block extends beyond file");
        }

        const blockBytes = buffer.subarray(
            pos,
            pos + dataSize
        );

        pos += dataSize;

        //
        // Decode block
        //

        const state = {
            pos: 0
        };

        //
        // First record:
        //
        // absolute index comes from block header
        // channels are first 3 bytes
        //

        let index = firstIndex;

        const firstChannels = readChannels(
            blockBytes,
            state
        );

        console.log(
            index.toString(),
            firstChannels.ch1,
            firstChannels.ch2
        );

        recordsRead++;

        //
        // Remaining records
        //

        for (let i = 1; i < recordCount; i++) {

            const delta = readVarUint(
                blockBytes,
                state
            );

            index += delta;

            const channels = readChannels(
                blockBytes,
                state
            );

            console.log(
                index.toString(),
                channels.ch1,
                channels.ch2
            );

            recordsRead++;
        }

        //
        // Very useful corruption check.
        //

        if (state.pos !== blockBytes.length) {
            throw new Error(
                `Block has ${blockBytes.length - state.pos} unread bytes`
            );
        }
    }

    console.log(`Read ${recordsRead} records`);
}


// =========================================================
// STREAM HELPERS
// =========================================================

function writeBuffer(stream, buffer) {

    return new Promise((resolve, reject) => {

        if (stream.write(buffer)) {
            resolve();
            return;
        }

        stream.once("drain", resolve);
        stream.once("error", reject);
    });
}


function onceFinished(stream) {

    return new Promise((resolve, reject) => {

        stream.once("finish", resolve);
        stream.once("error", reject);
    });
}


// =========================================================
// MAIN
// =========================================================

const inputFile = process.argv[2];
const outputFile = process.argv[3];

if (!inputFile || !outputFile) {

    console.log(
        "Usage: node converter.js input.csv output.cdat"
    );

    process.exit(1);
}

await csvToBinary(
    inputFile,
    outputFile
);

await binaryToRecords(
    outputFile
);

///home/null/Desktop/industrial-project/data/important-samples.csv
//