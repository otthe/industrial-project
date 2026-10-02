const CHUNK_SIZE = 16 * 1024 * 1024
const BUCKET_COUNT = 65_536

/**
 * Iterate over complete lines in a chunk without String.split().
 *
 * `remainder` is the incomplete line from the previous chunk.
 */
function processLines(
  text: string,
  remainder: string,
  onLine: (line: string) => void,
): string {
  let start = 0

  // If we have an incomplete line from the previous chunk,
  // find its terminating newline in the current chunk.
  if (remainder) {
    const newline = text.indexOf("\n")

    if (newline === -1) {
      return remainder + text
    }

    onLine(remainder + text.slice(0, newline))
    start = newline + 1
    remainder = ""
  }

  while (true) {
    const newline = text.indexOf("\n", start)

    if (newline === -1) {
      break
    }

    onLine(text.slice(start, newline))
    start = newline + 1
  }

  return text.slice(start)
}

// function parseSample(line: string): [number, number] | null {
//   // Avoid trim() unless necessary.
//   // Handle CRLF by removing the trailing \r.
//   if (line.length === 0) {
//     return null
//   }

//   if (line.charCodeAt(0) === 13) {
//     return null
//   }

//   let end = line.length

//   if (line.charCodeAt(end - 1) === 13) {
//     end--
//   }

//   if (end === 0) {
//     return null
//   }

//   const comma = line.indexOf(",")

//   if (comma === -1 || comma >= end) {
//     return null
//   }

//   const ch1 = Number(line.slice(0, comma))
//   const ch2 = Number(line.slice(comma + 1, end))

//   if (!Number.isInteger(ch1) || !Number.isInteger(ch2)) {
//     return null
//   }

//   return [ch1, ch2]
// }

function parseSample(line: string): [number, number] | null {
    const comma = line.indexOf(",");

    if (comma <= 0 || comma === line.length - 1) {
        return null;
    }

    let ch1 = 0;

    for (let i = 0; i < comma; i++) {
        const code = line.charCodeAt(i);

        if (code < 48 || code > 57) {
            return null;
        }

        ch1 = ch1 * 10 + (code - 48);
    }

    let ch2 = 0;

    for (let i = comma + 1; i < line.length; i++) {
        const code = line.charCodeAt(i);

        if (code < 48 || code > 57) {
            return null;
        }

        ch2 = ch2 * 10 + (code - 48);
    }

    return [ch1, ch2];
}

self.onmessage = async (event: MessageEvent<File>) => {
  const file = event.data

  // ------------------------------------------------------------
  // Pass 1: count samples
  // ------------------------------------------------------------

  let sampleCount = 0
  let offset = 0
  let remainder = ""

  while (offset < file.size) {
    const chunk = file.slice(offset, offset + CHUNK_SIZE)
    const text = await chunk.text()

    remainder = processLines(text, remainder, (line) => {
      if (line.trim().length > 0) {
        sampleCount++
      }
    })

    offset += CHUNK_SIZE
  }

  // Last line without trailing newline.
  if (remainder.trim().length > 0) {
    sampleCount++
  }

  if (sampleCount === 0) {
    self.postMessage({
      type: "complete",
      data: {
        ch1Max: new Uint16Array(0),
        ch2Max: new Uint16Array(0),
        bucketCount: 0,
        sampleCount: 0,
      },
    })

    return
  }

  const bucketCount = Math.min(BUCKET_COUNT, sampleCount)

  const ch1Max = new Uint16Array(bucketCount)
  const ch2Max = new Uint16Array(bucketCount)

  const samplesPerBucket = sampleCount / bucketCount

  // ------------------------------------------------------------
  // Pass 2: parse + calculate max
  // ------------------------------------------------------------

  offset = 0
  remainder = ""

  let sampleIndex = 0

  const processSample = (line: string) => {
    const sample = parseSample(line)

    if (sample === null) {
      return
    }

    const [ch1, ch2] = sample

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

  while (offset < file.size) {
    const chunk = file.slice(offset, offset + CHUNK_SIZE)
    const text = await chunk.text()

    remainder = processLines(text, remainder, processSample)

    offset += CHUNK_SIZE
  }

  // Last line without trailing newline.
  if (remainder.trim().length > 0) {
    processSample(remainder)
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





// OLLIN VERSIO
// const CHUNK_SIZE = 16 * 1024 * 1024
// const BUCKET_COUNT = 65_536

// self.onmessage = async (event: MessageEvent<File>) => {
//   const file = event.data

//   let sampleCount = 0
//   let offset = 0
//   let remainder = "" // Pop last line of each chunk to handle chunk splitting

//   // Two rounds, first round: counts sample count to form bucket size
//   while (offset < file.size) {
//     const chunk = file.slice(offset, offset + CHUNK_SIZE)

//     const text = await chunk.text()

//     const lines = (remainder + text).split("\n")

//     remainder = lines.pop() ?? ""

//     for (const line of lines) {
//       if (line.trim()) {
//         sampleCount++
//       }
//     }

//     offset += CHUNK_SIZE
//   }

//   if (remainder.trim()) {
//     sampleCount++
//   }

//   const bucketCount = Math.min(BUCKET_COUNT, sampleCount)

//   const ch1Max = new Uint16Array(bucketCount)
//   const ch2Max = new Uint16Array(bucketCount)

//   const samplesPerBucket = sampleCount / bucketCount

//   // Second round: parse data and max
//   offset = 0
//   remainder = ""

//   let sampleIndex = 0

//   while (offset < file.size) {
//     const chunk = file.slice(offset, offset + CHUNK_SIZE)

//     const text = await chunk.text()

//     const lines = (remainder + text).split("\n")

//     remainder = lines.pop() ?? ""

//     for (const line of lines) {
//       const trimmed = line.trim()

//       if (!trimmed) {
//         continue
//       }

//       const commaIndex = trimmed.indexOf(",")

//       if (commaIndex === -1) {
//         continue
//       }

//       const ch1 = Number(trimmed.slice(0, commaIndex))

//       const ch2 = Number(trimmed.slice(commaIndex + 1))

//       if (!Number.isInteger(ch1) || !Number.isInteger(ch2)) {
//         continue
//       }

//       const bucketIndex = Math.min(
//         Math.floor(sampleIndex / samplesPerBucket),
//         bucketCount - 1,
//       )

//       if (ch1 > ch1Max[bucketIndex]) {
//         ch1Max[bucketIndex] = ch1
//       }

//       if (ch2 > ch2Max[bucketIndex]) {
//         ch2Max[bucketIndex] = ch2
//       }

//       sampleIndex++
//     }

//     offset += CHUNK_SIZE
//   }

//   // last bucket last line (remainder) = last sample (might be without \n)
//   if (remainder.trim()) {
//     const commaIndex = remainder.indexOf(",")

//     if (commaIndex !== -1) {
//       const ch1 = Number(remainder.slice(0, commaIndex))

//       const ch2 = Number(remainder.slice(commaIndex + 1))

//       if (Number.isInteger(ch1) && Number.isInteger(ch2)) {
//         const bucketIndex = Math.min(
//           Math.floor(sampleIndex / samplesPerBucket),
//           bucketCount - 1,
//         )

//         if (ch1 > ch1Max[bucketIndex]) {
//           ch1Max[bucketIndex] = ch1
//         }

//         if (ch2 > ch2Max[bucketIndex]) {
//           ch2Max[bucketIndex] = ch2
//         }

//         sampleIndex++
//       }
//     }
//   }

//   self.postMessage({
//     type: "complete",
//     data: {
//       ch1Max,
//       ch2Max,
//       bucketCount,
//       sampleCount,
//     },
//   })
// }
