const ch1 = 343;
const ch2 = 454;

//0xff = 255
//0xfff = 4095

// [varint index delta][packed channels] <---- structure

function writeVarUint(value, output) {
    while (value >= 128) {
        output.push((value & 0x7f) | 0x80);
        value >>>= 7;
    }
    output.push(value);
}

function writeChannels(ch1, ch2, output) {
    const packed = ch1 | (ch2 << 12);

    output.push(
        packed & 0xff,
        (packed >>> 8) & 0xff,
        (packed >>> 16) & 0xff
    );
}

function writeRecord(index, previousIndex, ch1, ch2, output) {
    const delta = index - previousIndex;

    writeVarUint(delta, output);
    writeChannels(ch1, ch2, output);

    console.log(output);
}

function readVarUint(bytes, state) {
    let value = 0;
    let shift = 0;

    while (true) {
        const byte = bytes[state.pos++];

        value |= (byte & 0x7f) << shift;

        console.log("val: " + value);
        console.log("shift: " + shift);

        // High bit is 0 → varint is finished
        if ((byte & 0x80) === 0) {
            return value;
        }

        shift += 7;
    }
}

// // WRITE

// const packed = ch1 | (ch2 << 12);

// const b0 = packed & 0xff;
// const b1 = (packed >>> 8) & 0xff;
// const b2 = (packed >>> 16) & 0xff;

// console.log(packed);
// console.log(b0);
// console.log(b1);
// console.log(b2);

// // READ

// const reconstructed = b0 | (b1 << 8) | (b2 << 16);

// const decodedCh1 = reconstructed & 0xfff;
// const decodedCh2 = (reconstructed >>> 12) & 0xfff;

// console.log(decodedCh1); // 343
// console.log(decodedCh2); // 454

writeRecord(342342, 5, 556, 765, []);

readVarUint([ 193, 242, 20, 44, 210, 47 ], 0);