import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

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
// Channels
//
// 12 bits per channel:
//     ch1: bits 0-11
//     ch2: bits 12-23
//
// Total: 24 bits = 3 bytes
//
// This supports 0..4095.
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
// -----------------------------------------------------------------------------

export class BinaryWriter {
    constructor(outputFile) {
        this.outputFile = outputFile;

        this.output = fs.createWriteStream(outputFile);

        this.block = [];

        this.previousIndex = null;

        this.closed = false;

        // Write file header immediately.
        this.output.write(this.createHeader());
    }


    createHeader() {
        const header = Buffer.alloc(9);

        // Magic
        header.write("CDAT", 0, 4, "ascii");

        // Version
        header.writeUInt8(1, 4);

        // Block size
        header.writeUInt32LE(BLOCK_SIZE, 5);

        return header;
    }


    /*
     * Add one important sample.
     *
     * The caller doesn't need to know anything about
     * blocks or delta encoding.
     */
    async write(index, ch1, ch2) {
        if (this.closed) {
            throw new Error("Cannot write to a closed BinaryWriter");
        }

        index = BigInt(index);

        // Indexes must increase.
        if (
            this.previousIndex !== null &&
            index <= this.previousIndex
        ) {
            throw new Error(
                `Indexes must increase: ` +
                `${this.previousIndex} -> ${index}`
            );
        }

        this.block.push({
            index,
            ch1,
            ch2,
        });

        this.previousIndex = index;

        // Block is full.
        if (this.block.length >= BLOCK_SIZE) {
            await this.flushBlock();
        }
    }


    /*
     * Write the current block to disk.
     */
    async flushBlock() {
        if (this.block.length === 0) {
            return;
        }

        const records = this.block;

        const firstIndex = records[0].index;

        const data = [];

        // First record:
        //
        // The index itself is stored in the block header.
        // Therefore we only need to store its channels.
        writeChannels(
            records[0].ch1,
            records[0].ch2,
            data
        );

        let previousIndex = firstIndex;

        // Remaining records:
        //
        // delta + channels
        for (let i = 1; i < records.length; i++) {
            const record = records[i];

            const delta = record.index - previousIndex;

            if (delta <= 0n) {
                throw new Error(
                    `Invalid delta: ${delta}`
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

        const blockData = Buffer.from(data);

        // -----------------------------------------------------------------
        // Block header
        //
        // firstIndex   8 bytes
        // recordCount  4 bytes
        // dataSize     4 bytes
        // -----------------------------------------------------------------

        const blockHeader = Buffer.alloc(16);

        blockHeader.writeBigUInt64LE(firstIndex, 0);

        blockHeader.writeUInt32LE(
            records.length,
            8
        );

        blockHeader.writeUInt32LE(
            blockData.length,
            12
        );

        await this.writeBuffer(blockHeader);
        await this.writeBuffer(blockData);

        // Start a completely new block.
        this.block = [];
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

        // Write final partial block.
        await this.flushBlock();

        this.closed = true;

        this.output.end();

        await once(this.output, "finish");
    }
}
