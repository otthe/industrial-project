
const CHUNK_SIZE = 16 * 1024 * 1024;
const BUCKET_COUNT = 100;//65_536/2;

type SparseSample = [index: number, ch1: number, ch2: number];

function processLines(
  text: string,
  remainder: string,
  onLine: (line: string) => void,
): string {
  let start = 0;

  if (remainder.length > 0) {
    const newline = text.indexOf("\n");

    if (newline === -1) {
      return remainder + text;
    }

    onLine(remainder + text.slice(0, newline));
    start = newline + 1;
  }

  while (true) {
    const newline = text.indexOf("\n", start);
    if (newline === -1) break;

    onLine(text.slice(start, newline));
    start = newline + 1;
  }

  return text.slice(start);
}

function parseSparseSample(line: string): SparseSample | null {
  // Remove Windows CRLF line ending.
  if (line.charCodeAt(line.length - 1) === 13) {
    line = line.slice(0, -1);
  }

  // Skip header, empty lines, and malformed rows.
  const firstComma = line.indexOf(",");
  if (firstComma <= 0) return null;

  const secondComma = line.indexOf(",", firstComma + 1);

  if (
    secondComma === -1 ||
    secondComma === firstComma + 1 ||
    secondComma === line.length - 1
  ) {
    return null;
  }

  const index = parseUnsignedInteger(line, 0, firstComma);
  const ch1 = parseUnsignedInteger(line, firstComma + 1, secondComma);
  const ch2 = parseUnsignedInteger(line, secondComma + 1, line.length);

  if (index === null || ch1 === null || ch2 === null) {
    return null;
  }

  return [index, ch1, ch2];
}

function parseUnsignedInteger(
  text: string,
  start: number,
  end: number,
): number | null {
  if (start >= end) return null;

  let value = 0;

  for (let i = start; i < end; i++) {
    const code = text.charCodeAt(i);

    if (code < 48 || code > 57) return null;

    value = value * 10 + code - 48;

    if (!Number.isSafeInteger(value)) return null;
  }

  return value;
}

self.onmessage = async (event: MessageEvent<File>) => {
  const file = event.data;

  // ------------------------------------------------------------
  // Pass 1: find the final original sample index.
  // Assumes indexes start at 0 and the final sample was retained.
  // ------------------------------------------------------------

  let maxIndex = -1;
  let offset = 0;
  let remainder = "";

  while (offset < file.size) {
    const text = await file.slice(offset, offset + CHUNK_SIZE).text();

    remainder = processLines(text, remainder, (line) => {
      const sample = parseSparseSample(line);
      if (sample !== null && sample[0] > maxIndex) {
        maxIndex = sample[0];
      }
    });

    offset += CHUNK_SIZE;
  }

  if (remainder.length > 0) {
    const sample = parseSparseSample(remainder);
    if (sample !== null && sample[0] > maxIndex) {
      maxIndex = sample[0];
    }
  }

  const sampleCount = maxIndex + 1;

  if (sampleCount <= 0) {
    self.postMessage({
      type: "complete",
      data: {
        ch1Max: new Uint16Array(0),
        ch2Max: new Uint16Array(0),
        bucketCount: 0,
        sampleCount: 0,
      },
    });
    return;
  }

  const bucketCount = Math.min(BUCKET_COUNT, sampleCount);
  const ch1Max = new Uint16Array(bucketCount);
  const ch2Max = new Uint16Array(bucketCount);
  const samplesPerBucket = sampleCount / bucketCount;

  // ------------------------------------------------------------
  // Pass 2: interpolate missing indexes and calculate maxima.
  // ------------------------------------------------------------

  let previous: SparseSample | null = null;
  let reconstructedCount = 0;

  const processReconstructedSample = (
    index: number,
    ch1: number,
    ch2: number,
  ) => {
    const bucketIndex = Math.min(
      Math.floor(index / samplesPerBucket),
      bucketCount - 1,
    );

    if (ch1 > ch1Max[bucketIndex]) ch1Max[bucketIndex] = ch1;
    if (ch2 > ch2Max[bucketIndex]) ch2Max[bucketIndex] = ch2;

    reconstructedCount++;
  };

  const processSparseSample = (line: string) => {
    const current = parseSparseSample(line);
    if (current === null) return;

    if (previous === null) {
      previous = current;

      processReconstructedSample(
        current[0],
        current[1],
        current[2],
      );

      return;
    }

    const [previousIndex, previousCh1, previousCh2] = previous;
    const [currentIndex, currentCh1, currentCh2] = current;

    // Reject duplicates or out-of-order indexes.
    
    // todo: old
    // if (currentIndex <= previousIndex) {
    //   previous = current;
    //   return;
    // }

    if (currentIndex <= previousIndex) {
        console.warn("Skipping duplicate or out-of-order index", {
          previousIndex,
          currentIndex,
        });
        return;
      }

    const gap = currentIndex - previousIndex;

    // Reconstruct every missing index, including the current endpoint.
    for (let step = 1; step <= gap; step++) {
      const ratio = step / gap;

      const ch1 = Math.round(
        previousCh1 + (currentCh1 - previousCh1) * ratio,
      );

      const ch2 = Math.round(
        previousCh2 + (currentCh2 - previousCh2) * ratio,
      );

      processReconstructedSample(
        previousIndex + step,
        ch1,
        ch2,
      );
    }

    previous = current;
  };

  offset = 0;
  remainder = "";

  while (offset < file.size) {
    const text = await file.slice(offset, offset + CHUNK_SIZE).text();

    remainder = processLines(text, remainder, processSparseSample);

    offset += CHUNK_SIZE;
  }

  if (remainder.length > 0) {
    processSparseSample(remainder);
  }

  console.log("Reconstruction complete", {
    sampleCount,
    bucketCount,
    reconstructedCount,
    firstCh1: ch1Max[0],
    firstCh2: ch2Max[0],
    lastCh1: ch1Max[bucketCount - 1],
    lastCh2: ch2Max[bucketCount - 1],
  });

  self.postMessage({
    type: "complete",
    data: {
      ch1Max,
      ch2Max,
      bucketCount,
      sampleCount,
      reconstructedCount,
    },
  });
};