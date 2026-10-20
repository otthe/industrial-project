import fs from "node:fs";
import { once } from "node:events";

const BLOCK_SIZE = 4096;

// -----------------------------------------------------------------------------
// VarUint
// -----------------------------------------------------------------------------

function writeVarUint(value, output) {
    value = BigInt(value);

    while (value >= 128n) {
        output.push(Number((value & 0x7fn) | 0x80n));
        value >>= 7n;
    }

    output.push(Number(value));
}

// -----------------------------------------------------------------------------
// Channels: 12 bits each, 3 bytes total (0..4095)
// -----------------------------------------------------------------------------

function writeChannels(ch1, ch2, output) {
    if (!Number.isInteger(ch1) || ch1 < 0 || ch1 > 4095) {
        throw new Error(`CH1 out of range: ${ch1}`);
    }

    if (!Number.isInteger(ch2) || ch2 < 0 || ch2 > 4095) {
        throw new Error(`CH2 out of range: ${ch2}`);
    }

    const packed = ch1 | (ch2 << 12);

    output.push(
        packed & 0xff,
        (packed >>> 8) & 0xff,
        (packed >>> 16) & 0xff
    );
}

// -----------------------------------------------------------------------------
// BinaryWriter
//
//   new BinaryWriter("out.cdat")                          // file only
//   new BinaryWriter("out.cdat", { onBlock })             // file + UI
//   new BinaryWriter(null, { onBlock })                   // UI only
//
// onBlock(buffer, meta) is called for every completed block.
//   buffer: Buffer = 16-byte block header + block data (self-contained)
//   meta:   { firstIndex, lastIndex, recordCount }
//
// onBlock may be async; write()/flush() await it, which gives backpressure.
// -----------------------------------------------------------------------------

export class BinaryWriter {
    constructor(outputFile = null, { onBlock = null, blockSize = BLOCK_SIZE } = {}) {
        this.outputFile = outputFile;
        this.onBlock = onBlock;
        this.blockSize = blockSize;

        this.output = outputFile ? fs.createWriteStream(outputFile) : null;

        this.block = [];
        this.previousIndex = null;
        this.closed = false;

        // Most recently completed block (handy for polling instead of callbacks).
        this.lastBlock = null;
        this.lastBlockMeta = null;

        if (this.output) {
            this.output.write(this.createHeader());
        }
    }

    createHeader() {
        const header = Buffer.alloc(9);

        header.write("CDAT", 0, 4, "ascii");
        header.writeUInt8(1, 4);
        header.writeUInt32LE(this.blockSize, 5);

        return header;
    }

    async write(index, ch1, ch2) {
        if (this.closed) {
            throw new Error("Cannot write to a closed BinaryWriter");
        }

        index = BigInt(index);

        if (this.previousIndex !== null && index <= this.previousIndex) {
            throw new Error(
                `Indexes must increase: ${this.previousIndex} -> ${index}`
            );
        }

        this.block.push({ index, ch1, ch2 });
        this.previousIndex = index;

        if (this.block.length >= this.blockSize) {
            await this.flushBlock();
        }
    }

    /*
     * Public: force the current (possibly partial) block out now.
     * Call this e.g. when an event ends so the UI gets it promptly.
     */
    async flush() {
        await this.flushBlock();
    }

    async flushBlock() {
        if (this.block.length === 0) {
            return;
        }

        // Take the block first so nothing can be added to it while we await.
        const records = this.block;
        this.block = [];

        const firstIndex = records[0].index;
        const lastIndex = records[records.length - 1].index;

        const data = [];

        // First record: index lives in the block header, only channels here.
        writeChannels(records[0].ch1, records[0].ch2, data);

        let previousIndex = firstIndex;

        for (let i = 1; i < records.length; i++) {
            const record = records[i];
            const delta = record.index - previousIndex;

            if (delta <= 0n) {
                throw new Error(`Invalid delta: ${delta}`);
            }

            writeVarUint(delta, data);
            writeChannels(record.ch1, record.ch2, data);

            previousIndex = record.index;
        }

        const blockData = Buffer.from(data);

        // Block header: firstIndex (8) + recordCount (4) + dataSize (4)
        const blockHeader = Buffer.alloc(16);
        blockHeader.writeBigUInt64LE(firstIndex, 0);
        blockHeader.writeUInt32LE(records.length, 8);
        blockHeader.writeUInt32LE(blockData.length, 12);

        // One self-contained buffer: what the file gets is exactly what the UI gets.
        const blockBuffer = Buffer.concat([blockHeader, blockData]);

        const meta = {
            firstIndex: Number(firstIndex),
            lastIndex: Number(lastIndex),
            recordCount: records.length
        };

        this.lastBlock = blockBuffer;
        this.lastBlockMeta = meta;

        if (this.output) {
            await this.writeBuffer(blockBuffer);
        }

        if (this.onBlock) {
            await this.onBlock(blockBuffer, meta);
        }
    }

    async writeBuffer(buffer) {
        const ok = this.output.write(buffer);

        if (!ok) {
            await once(this.output, "drain");
        }
    }

    async close() {
        if (this.closed) {
            return;
        }

        // Final partial block (also goes to onBlock).
        await this.flushBlock();

        this.closed = true;

        if (this.output) {
            this.output.end();
            await once(this.output, "finish");
        }
    }
}