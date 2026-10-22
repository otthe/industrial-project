import { validateCdatHeader } from "../scripts/binaryCodec"

const BLOCK_HEADER_SIZE = 16
const FILE_HEADER_SIZE = 9

interface WorkerRequest {
  file: File
}

function appendBytes(left: Uint8Array, right: Uint8Array) {
  const combined = new Uint8Array(left.length + right.length)
  combined.set(left)
  combined.set(right, left.length)
  return combined
}

function postBlock(block: Uint8Array) {
  const buffer = block.buffer as ArrayBuffer
  self.postMessage({ type: "block", block: buffer }, { transfer: [buffer] })
}

async function readCdat(file: File) {
  if (file.size < FILE_HEADER_SIZE) {
    throw new Error("CDAT file header is truncated")
  }

  const header = new Uint8Array(
    await file.slice(0, FILE_HEADER_SIZE).arrayBuffer(),
  )
  const declaredBlockSize = validateCdatHeader(header)
  const reader = file.slice(FILE_HEADER_SIZE).stream().getReader()
  let pending = new Uint8Array(0)
  let bytesRead = FILE_HEADER_SIZE
  let decodedRecords = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      bytesRead += value.byteLength
      pending = appendBytes(pending, value)

      while (pending.length >= BLOCK_HEADER_SIZE) {
        const view = new DataView(
          pending.buffer,
          pending.byteOffset,
          pending.byteLength,
        )
        const recordCount = view.getUint32(8, true)
        const dataSize = view.getUint32(12, true)

        if (recordCount === 0 || recordCount > declaredBlockSize) {
          throw new Error("Invalid CDAT block record count")
        }
        if (dataSize < recordCount * 3 || dataSize > recordCount * 11) {
          throw new Error("Invalid CDAT block data size")
        }

        const totalSize = BLOCK_HEADER_SIZE + dataSize
        if (pending.length < totalSize) break

        const block = pending.slice(0, totalSize)
        pending = pending.slice(totalSize)
        decodedRecords += recordCount
        postBlock(block)
      }

      self.postMessage({
        type: "progress",
        progress: file.size === 0 ? 1 : bytesRead / file.size,
      })
    }
  } finally {
    reader.releaseLock()
  }

  if (pending.length !== 0) {
    throw new Error("CDAT file ends with an incomplete block")
  }

  self.postMessage({
    type: "complete",
    summary: { written: decodedRecords },
  })
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  try {
    const { file } = event.data
    if (!file.name.toLowerCase().endsWith(".cdat")) {
      throw new Error("Choose a converted .cdat file")
    }

    await readCdat(file)
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
