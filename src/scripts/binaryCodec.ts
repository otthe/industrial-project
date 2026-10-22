const BLOCK_HEADER_SIZE = 16
const VERSION = 1

export interface DecodedBlock {
  indices: Float64Array
  ch1: Uint16Array
  ch2: Uint16Array
}

function readVarUint(data: Uint8Array, state: { position: number }) {
  let value = 0n
  let shift = 0n

  while (state.position < data.length) {
    const byte = data[state.position++]
    value |= BigInt(byte & 0x7f) << shift

    if ((byte & 0x80) === 0) {
      return value
    }

    shift += 7n
    if (shift >= 70n) {
      throw new Error("Invalid delta varuint")
    }
  }

  throw new Error("Truncated delta varuint")
}

function readChannels(data: Uint8Array, state: { position: number }) {
  if (state.position + 3 > data.length) {
    throw new Error("Truncated channel data")
  }

  const packed =
    data[state.position] |
    (data[state.position + 1] << 8) |
    (data[state.position + 2] << 16)
  state.position += 3

  return {
    ch1: packed & 0xfff,
    ch2: (packed >>> 12) & 0xfff,
  }
}

export function hasCdatHeader(header: Uint8Array) {
  return (
    header.length >= 4 &&
    header[0] === 0x43 &&
    header[1] === 0x44 &&
    header[2] === 0x41 &&
    header[3] === 0x54
  )
}

export function validateCdatHeader(header: Uint8Array) {
  if (header.length < 9) {
    throw new Error("CDAT file header is truncated")
  }
  if (!hasCdatHeader(header)) {
    throw new Error("Invalid CDAT magic")
  }

  const view = new DataView(header.buffer, header.byteOffset, header.byteLength)
  const version = view.getUint8(4)
  if (version !== VERSION) {
    throw new Error(`Unsupported CDAT version: ${version}`)
  }
  const blockSize = view.getUint32(5, true)
  if (blockSize === 0) {
    throw new Error("Invalid CDAT block size")
  }
  return blockSize
}

export function decodeRawBlock(input: ArrayBuffer | Uint8Array): DecodedBlock {
  const buffer = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (buffer.length < BLOCK_HEADER_SIZE) {
    throw new Error("Block too short")
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  const firstIndex = view.getBigUint64(0, true)
  if (firstIndex > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError("Sample index exceeds JavaScript's safe integer range")
  }

  const recordCount = view.getUint32(8, true)
  const dataSize = view.getUint32(12, true)
  if (recordCount === 0) {
    throw new Error("Block must contain at least one record")
  }
  if (dataSize < recordCount * 3 || dataSize > recordCount * 11) {
    throw new Error("Invalid block data size")
  }
  if (buffer.length !== BLOCK_HEADER_SIZE + dataSize) {
    throw new Error("Block size does not match its header")
  }

  const data = buffer.subarray(BLOCK_HEADER_SIZE)
  const indices = new Float64Array(recordCount)
  const ch1 = new Uint16Array(recordCount)
  const ch2 = new Uint16Array(recordCount)
  const state = { position: 0 }
  let index = firstIndex

  for (let i = 0; i < recordCount; i++) {
    if (i > 0) {
      const delta = readVarUint(data, state)
      if (delta === 0n) {
        throw new Error("Sample index deltas must be positive")
      }
      index += delta
      if (index > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new RangeError("Sample index exceeds JavaScript's safe integer range")
      }
    }

    const channels = readChannels(data, state)
    indices[i] = Number(index)
    ch1[i] = channels.ch1
    ch2[i] = channels.ch2
  }

  if (state.position !== data.length) {
    throw new Error(`Block has ${data.length - state.position} unread bytes`)
  }

  return { indices, ch1, ch2 }
}
