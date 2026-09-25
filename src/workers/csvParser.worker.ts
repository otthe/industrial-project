const CHUNK_SIZE = 16 * 1024 * 1024
const BUCKET_COUNT = 65_536

self.onmessage = async (event: MessageEvent<File>) => {
  const file = event.data

  let sampleCount = 0
  let offset = 0
  let remainder = "" // Pop last line of each chunk to handle chunk splitting

  // Two rounds, first round: counts sample count to form bucket size
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + CHUNK_SIZE)

    const text = await chunk.text()

    const lines = (remainder + text).split("\n")

    remainder = lines.pop() ?? ""

    for (const line of lines) {
      if (line.trim()) {
        sampleCount++
      }
    }

    offset += CHUNK_SIZE
  }

  if (remainder.trim()) {
    sampleCount++
  }

  const bucketCount = Math.min(BUCKET_COUNT, sampleCount)

  const ch1Max = new Uint16Array(bucketCount)
  const ch2Max = new Uint16Array(bucketCount)

  const samplesPerBucket = sampleCount / bucketCount

  // Second round: parse data and max
  offset = 0
  remainder = ""

  let sampleIndex = 0

  while (offset < file.size) {
    const chunk = file.slice(offset, offset + CHUNK_SIZE)

    const text = await chunk.text()

    const lines = (remainder + text).split("\n")

    remainder = lines.pop() ?? ""

    for (const line of lines) {
      const trimmed = line.trim()

      if (!trimmed) {
        continue
      }

      const commaIndex = trimmed.indexOf(",")

      if (commaIndex === -1) {
        continue
      }

      const ch1 = Number(trimmed.slice(0, commaIndex))

      const ch2 = Number(trimmed.slice(commaIndex + 1))

      if (!Number.isInteger(ch1) || !Number.isInteger(ch2)) {
        continue
      }

      const bucketIndex = Math.min(
        Math.floor(sampleIndex / samplesPerBucket),
        bucketCount - 1,
      )

      if (ch1 > ch1Max[bucketIndex]) {
        ch1Max[bucketIndex] = ch1
      }

      if (ch2 > ch2Max[bucketIndex]) {
        ch2Max[bucketIndex] = ch2
      }

      sampleIndex++
    }

    offset += CHUNK_SIZE
  }

  // last bucket last line (remainder) = last sample (might be without \n)
  if (remainder.trim()) {
    const commaIndex = remainder.indexOf(",")

    if (commaIndex !== -1) {
      const ch1 = Number(remainder.slice(0, commaIndex))

      const ch2 = Number(remainder.slice(commaIndex + 1))

      if (Number.isInteger(ch1) && Number.isInteger(ch2)) {
        const bucketIndex = Math.min(
          Math.floor(sampleIndex / samplesPerBucket),
          bucketCount - 1,
        )

        if (ch1 > ch1Max[bucketIndex]) {
          ch1Max[bucketIndex] = ch1
        }

        if (ch2 > ch2Max[bucketIndex]) {
          ch2Max[bucketIndex] = ch2
        }

        sampleIndex++
      }
    }
  }

  self.postMessage({
    type: "complete",
    data: {
      ch1Max,
      ch2Max,
      bucketCount,
      sampleCount,
    },
  })
}
