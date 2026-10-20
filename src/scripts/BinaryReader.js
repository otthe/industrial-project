import fs from "node:fs/promises";

const HEADER_SIZE = 9;
const BLOCK_HEADER_SIZE = 16;

const MAGIC = "CDAT";
const VERSION = 1;

export class BinaryReader {
    constructor(filePath) {
        this.filePath = filePath;

        this.file = null;

        this.version = null;
        this.blockSize = null;

        // Metadata for every block.
        //
        // {
        //     number,
        //     offset,
        //     firstIndex,
        //     recordCount,
        //     dataSize
        // }
        this.blocks = null;
    }


    // -------------------------------------------------------------------------
    // Open
    // -------------------------------------------------------------------------

    async open() {
        if (this.file) {
            return;
        }

        this.file = await fs.open(this.filePath, "r");

        const header = await this.readExactly(
            0,
            HEADER_SIZE
        );

        const magic = header.toString(
            "ascii",
            0,
            4
        );

        if (magic !== MAGIC) {
            throw new Error(
                `Invalid magic: ${magic}`
            );
        }

        this.version = header.readUInt8(4);

        if (this.version !== VERSION) {
            throw new Error(
                `Unsupported version: ${this.version}`
            );
        }

        this.blockSize = header.readUInt32LE(5);
    }


    // -------------------------------------------------------------------------
    // Basic information
    // -------------------------------------------------------------------------

    getBlockSize() {
        this.ensureOpen();

        return this.blockSize;
    }


    getVersion() {
        this.ensureOpen();

        return this.version;
    }


    // -------------------------------------------------------------------------
    // Build block index
    //
    // This does NOT read block data.
    //
    // It only walks through the block headers:
    //
    //     16 bytes per block
    //
    // That makes this very cheap even for a huge data file.
    // -------------------------------------------------------------------------

    async buildBlockIndex() {
        this.ensureOpen();

        if (this.blocks !== null) {
            return this.blocks;
        }

        const blocks = [];

        let offset = HEADER_SIZE;
        let blockNumber = 0;

        while (true) {
            const header = await this.tryRead(
                offset,
                BLOCK_HEADER_SIZE
            );

            if (header === null) {
                break;
            }

            const firstIndex =
                header.readBigUInt64LE(0);

            const recordCount =
                header.readUInt32LE(8);

            const dataSize =
                header.readUInt32LE(12);

            const dataOffset =
                offset + BLOCK_HEADER_SIZE;

            blocks.push({
                number: blockNumber,
                offset,
                dataOffset,
                firstIndex,
                recordCount,
                dataSize,
            });

            offset =
                dataOffset +
                dataSize;

            blockNumber++;
        }

        this.blocks = blocks;

        return blocks;
    }


    // -------------------------------------------------------------------------
    // Number of blocks
    // -------------------------------------------------------------------------

    async getBlockCount() {
        const blocks = await this.buildBlockIndex();

        return blocks.length;
    }


    // -------------------------------------------------------------------------
    // Get metadata about one block
    // -------------------------------------------------------------------------

    async getBlockInfo(blockNumber) {
        const blocks = await this.buildBlockIndex();

        if (
            blockNumber < 0 ||
            blockNumber >= blocks.length
        ) {
            throw new RangeError(
                `Block ${blockNumber} does not exist`
            );
        }

        return blocks[blockNumber];
    }


    // -------------------------------------------------------------------------
    // Find the block containing an index
    //
    // Because firstIndex is sorted, we can binary-search the
    // block metadata.
    //
    // Example:
    //
    //     findBlock(5000000)
    //
    // returns the block whose firstIndex is the greatest
    // firstIndex <= 5000000.
    // -------------------------------------------------------------------------

    async findBlock(index) {
        const blocks = await this.buildBlockIndex();

        index = BigInt(index);

        if (blocks.length === 0) {
            return null;
        }

        let low = 0;
        let high = blocks.length - 1;

        let best = null;

        while (low <= high) {
            const middle =
                Math.floor((low + high) / 2);

            const block = blocks[middle];

            if (block.firstIndex <= index) {
                best = block;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }

        return best;
    }


    // -------------------------------------------------------------------------
    // Read one complete block
    //
    // This reads ONLY that block into memory.
    // -------------------------------------------------------------------------

    async readBlock(blockNumber) {
        const info =
            await this.getBlockInfo(blockNumber);

        const data =
            await this.readExactly(
                info.dataOffset,
                info.dataSize
            );

        return this.decodeBlock(
            info,
            data
        );
    }


    // -------------------------------------------------------------------------
    // Decode one block
    //
    // Returns an array of:
    //
    //     [index, ch1, ch2]
    //
    // Since blocks contain only BLOCK_SIZE records, this is
    // bounded memory.
    // -------------------------------------------------------------------------

    decodeBlock(info, data) {
        const records = new Array(
            info.recordCount
        );

        const state = {
            pos: 0
        };

        let index = info.firstIndex;


        // -------------------------------------------------------------
        // First record
        // -------------------------------------------------------------

        const firstChannels =
            readChannels(data, state);

        records[0] = [
            index,
            firstChannels.ch1,
            firstChannels.ch2
        ];


        // -------------------------------------------------------------
        // Remaining records
        // -------------------------------------------------------------

        for (
            let i = 1;
            i < info.recordCount;
            i++
        ) {
            const delta =
                readVarUint(data, state);

            index += delta;

            const channels =
                readChannels(data, state);

            records[i] = [
                index,
                channels.ch1,
                channels.ch2
            ];
        }


        // -------------------------------------------------------------
        // Corruption check
        // -------------------------------------------------------------

        if (state.pos !== data.length) {
            throw new Error(
                `Block ${info.number} has ` +
                `${data.length - state.pos} unread bytes`
            );
        }

        return records;
    }

    // read block buffer on UI without file involvement
    static decodeRawBlock(buffer) {
        if (buffer.length < BLOCK_HEADER_SIZE) {
            throw new Error("Block too short");
        }
    
        const firstIndex = buffer.readBigUInt64LE(0);
        const recordCount = buffer.readUInt32LE(8);
        const dataSize = buffer.readUInt32LE(12);
    
        if (buffer.length < BLOCK_HEADER_SIZE + dataSize) {
            throw new Error("Block is truncated");
        }
    
        const data = buffer.subarray(BLOCK_HEADER_SIZE, BLOCK_HEADER_SIZE + dataSize);
    
        return new BinaryReader(null).decodeBlock(
            { number: -1, firstIndex, recordCount, dataSize },
            data
        );
    }
    
    // -------------------------------------------------------------------------
    // Stream all records
    //
    // IMPORTANT:
    //
    // This does NOT create an array containing the entire dataset.
    //
    // Only one block is in memory at a time.
    // -------------------------------------------------------------------------

    async *records() {
        const blocks =
            await this.buildBlockIndex();

        for (const info of blocks) {
            const data =
                await this.readExactly(
                    info.dataOffset,
                    info.dataSize
                );

            const state = {
                pos: 0
            };

            let index = info.firstIndex;


            // First record

            let channels =
                readChannels(data, state);

            yield [
                index,
                channels.ch1,
                channels.ch2
            ];


            // Remaining records

            for (
                let i = 1;
                i < info.recordCount;
                i++
            ) {
                const delta =
                    readVarUint(data, state);

                index += delta;

                channels =
                    readChannels(data, state);

                yield [
                    index,
                    channels.ch1,
                    channels.ch2
                ];
            }


            if (state.pos !== data.length) {
                throw new Error(
                    `Block ${info.number} has ` +
                    `${data.length - state.pos} unread bytes`
                );
            }
        }
    }


    // -------------------------------------------------------------------------
    // Stream records starting from a particular block
    // -------------------------------------------------------------------------

    async *recordsFromBlock(blockNumber) {
        const blocks =
            await this.buildBlockIndex();

        if (
            blockNumber < 0 ||
            blockNumber >= blocks.length
        ) {
            throw new RangeError(
                `Block ${blockNumber} does not exist`
            );
        }

        for (
            let b = blockNumber;
            b < blocks.length;
            b++
        ) {
            const info = blocks[b];

            const data =
                await this.readExactly(
                    info.dataOffset,
                    info.dataSize
                );

            const state = {
                pos: 0
            };

            let index = info.firstIndex;


            let channels =
                readChannels(data, state);

            yield [
                index,
                channels.ch1,
                channels.ch2
            ];


            for (
                let i = 1;
                i < info.recordCount;
                i++
            ) {
                const delta =
                    readVarUint(data, state);

                index += delta;

                channels =
                    readChannels(data, state);

                yield [
                    index,
                    channels.ch1,
                    channels.ch2
                ];
            }
        }
    }


    // -------------------------------------------------------------------------
    // Close
    // -------------------------------------------------------------------------

    async close() {
        if (this.file) {
            await this.file.close();
            this.file = null;
        }
    }


    // -------------------------------------------------------------------------
    // Internal helpers
    // -------------------------------------------------------------------------

    ensureOpen() {
        if (!this.file) {
            throw new Error(
                "BinaryReader is not open"
            );
        }
    }


    /*
     * Read exactly `length` bytes.
     *
     * FileHandle.read() is allowed to return fewer bytes,
     * so we keep reading until the requested amount arrives.
     */
    async readExactly(position, length) {
        this.ensureOpen();

        const buffer = Buffer.alloc(length);

        let totalRead = 0;

        while (totalRead < length) {
            const result =
                await this.file.read(
                    buffer,
                    totalRead,
                    length - totalRead,
                    position + totalRead
                );

            if (result.bytesRead === 0) {
                throw new Error(
                    "Unexpected end of file"
                );
            }

            totalRead += result.bytesRead;
        }

        return buffer;
    }


    /*
     * Same as readExactly(), except EOF returns null.
     *
     * Used while building the block index.
     */
    async tryRead(position, length) {
        this.ensureOpen();

        const buffer = Buffer.alloc(length);

        let totalRead = 0;

        while (totalRead < length) {
            const result =
                await this.file.read(
                    buffer,
                    totalRead,
                    length - totalRead,
                    position + totalRead
                );

            if (result.bytesRead === 0) {
                if (totalRead === 0) {
                    return null;
                }

                throw new Error(
                    "Unexpected end of file"
                );
            }

            totalRead += result.bytesRead;
        }

        return buffer;
    }
}


// -----------------------------------------------------------------------------
// VarUint decoder
// -----------------------------------------------------------------------------

function readVarUint(bytes, state) {
    let value = 0n;
    let shift = 0n;

    while (true) {
        if (state.pos >= bytes.length) {
            throw new Error(
                "Unexpected end of block while reading varuint"
            );
        }

        const byte =
            bytes[state.pos++];

        value |=
            BigInt(byte & 0x7f) << shift;

        if ((byte & 0x80) === 0) {
            return value;
        }

        shift += 7n;
    }
}


// -----------------------------------------------------------------------------
// 12-bit + 12-bit channel decoder
// -----------------------------------------------------------------------------

function readChannels(bytes, state) {
    if (state.pos + 3 > bytes.length) {
        throw new Error(
            "Unexpected end of block while reading channels"
        );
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