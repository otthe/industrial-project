import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { ChartJSNodeCanvas } from "chartjs-node-canvas";
import { BinaryReader } from "./BinaryReader.js";

// --------------------------------------------------
// Configuration
// --------------------------------------------------

// const rawFile =
//   "/home/null/Desktop/industrial-project/data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

//const rawFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";

// const rawFile = "../../data/6. suction_MIDDLE_CONC_3ml_(and_no_resuction).csv";
const rawFile = "/home/null/Desktop/industrial-project/data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

const reducedFile = "large_test.cdat";

const outputDir = "./visualizations";

const SAMPLE_RATE = 50000;

const WIDTH = 20000;
const HEIGHT = 300;

const BUCKET_COUNT = 2000; //2000

// const MAX_REDUCED_GAP = 100; // samples = 2 ms at 50 kHz

// function breakLargeGaps(points, maxGap) {
//   if (points.length < 2) return points;

//   const result = [points[0]];

//   for (let i = 1; i < points.length; i++) {
//     const previous = points[i - 1];
//     const current = points[i];

//     if (current.x - previous.x > maxGap) {
//       // Break the Chart.js line.
//       result.push({
//         x: current.x,
//         y: null,
//       });
//     }

//     result.push(current);
//   }

//   return result;
// }

// --------------------------------------------------
// Arguments
// --------------------------------------------------

const startIndex = Number(process.argv[2]);
const endIndex = Number(process.argv[3]);

if (
  !Number.isSafeInteger(startIndex) ||
  !Number.isSafeInteger(endIndex) ||
  startIndex < 0 ||
  startIndex >= endIndex
) {
  console.error(
    "Usage: node visualize.js <startIndex> <endIndex>"
  );
  process.exit(1);
}

// BigInt versions used for binary index comparisons.
const startIndexBig = BigInt(startIndex);
const endIndexBig = BigInt(endIndex);

// --------------------------------------------------
// Chart
// --------------------------------------------------

const chartCanvas = new ChartJSNodeCanvas({
  width: WIDTH,
  height: HEIGHT,
  backgroundColour: "white",
});

// --------------------------------------------------
// Buckets
// --------------------------------------------------

function createBuckets() {
  return Array.from(
    { length: BUCKET_COUNT },
    () => ({
      min: null,
      max: null,
    })
  );
}

// function addToBuckets(buckets, index, value, startIndex, endIndex) {
//     const requestedSamples = endIndex - startIndex + 1;
  
//     const relativeIndex = index - startIndex;
  
//     const bucketIndex = Math.floor(
//       (relativeIndex / requestedSamples) * buckets.length
//     );
  
//     if (
//       bucketIndex < 0 ||
//       bucketIndex >= buckets.length
//     ) {
//       return;
//     }
  
//     const bucket = buckets[bucketIndex];
  
//     if (bucket.min === null || value < bucket.min.y) {
//       bucket.min = { x: index, y: value };
//     }
  
//     if (bucket.max === null || value > bucket.max.y) {
//       bucket.max = { x: index, y: value };
//     }
//   }

function addToBuckets(buckets, index, value) {
  if (
    !Number.isFinite(index) ||
    !Number.isFinite(value)
  ) {
    return;
  }

  const range = endIndex - startIndex + 1;

  let bucketIndex = Math.floor(
    ((index - startIndex) / range) *
      BUCKET_COUNT
  );

  bucketIndex = Math.max(
    0,
    Math.min(
      BUCKET_COUNT - 1,
      bucketIndex
    )
  );

  const bucket = buckets[bucketIndex];

  const point = {
    x: index,
    y: value,
  };

  if (
    bucket.min === null ||
    value < bucket.min.y
  ) {
    bucket.min = point;
  }

  if (
    bucket.max === null ||
    value > bucket.max.y
  ) {
    bucket.max = point;
  }
}

// --------------------------------------------------
// Finish buckets
// --------------------------------------------------

function finishBuckets(buckets) {
  const points = [];

  for (const bucket of buckets) {
    const candidates = [
      bucket.min,
      bucket.max,
    ]
      .filter(Boolean)
      .sort((a, b) => a.x - b.x);

    for (const point of candidates) {
      if (
        points.length === 0 ||
        points[points.length - 1].x !== point.x
      ) {
        points.push(point);
      }
    }
  }

  return points;
}

// --------------------------------------------------
// RAW CSV
//
// Format:
//
// 343,434
// 234,434
// 235,435
//
// The line number is the sample index.
// --------------------------------------------------

async function streamRaw(
  ch1Buckets,
  ch2Buckets
) {
  console.log("Streaming raw CSV...");

  const stream = fs.createReadStream(
    rawFile,
    {
      encoding: "utf8",
    }
  );

  const rl = readline.createInterface({
    input: stream,
    crlfDelay: Infinity,
  });

  let index = 0;

  try {
    for await (const line of rl) {
      if (line.trim().length === 0) {
        continue;
      }

      if (index > endIndex) {
        break;
      }

      if (index < startIndex) {
        index++;
        continue;
      }

      const parts = line.trim().split(",");

      if (parts.length < 2) {
        index++;
        continue;
      }

      const ch1 = Number(parts[0]);
      const ch2 = Number(parts[1]);

      if (
        Number.isFinite(ch1) &&
        Number.isFinite(ch2)
      ) {

        addToBuckets(
          ch1Buckets,
          index,
          ch1
        );

        addToBuckets(
          ch2Buckets,
          index,
          ch2
        );
      }

      index++;
    }
  } finally {
    rl.close();
    stream.destroy();
  }

  console.log(
    `Raw samples processed: ${
      Math.max(
        0,
        Math.min(index, endIndex + 1) -
          startIndex
      )
    }`
  );
}

// --------------------------------------------------
// REDUCED BINARY
//
// BinaryReader returns:
//
// [2979531n, 654, 672]
//
// The index is BigInt.
// --------------------------------------------------

async function streamReduced(
    ch1Buckets,
    ch2Buckets
  ) {
    console.log("Streaming reduced binary...");
  
    const reader = new BinaryReader(reducedFile);
  
    await reader.open();
  
    let count = 0;
    let firstIndex = null;
    let lastIndex = null;
  
    try {
      const blockCount =
        await reader.getBlockCount();
  
      console.log(
        `Binary blocks: ${blockCount}`
      );
  
      // ------------------------------------------------
      // Find the first block whose firstIndex is >=
      // startIndex, OR the last block before startIndex.
      //
      // This is important because the binary file is
      // sparse and may not contain startIndex at all.
      // ------------------------------------------------
  
      let firstBlockNumber = 0;
  
      for (let i = 0; i < blockCount; i++) {
        const info =
          await reader.getBlockInfo(i);
  
        console.log(
          `Block ${i}: firstIndex=${info.firstIndex}`
        );
  
        if (info.firstIndex >= startIndexBig) {
          firstBlockNumber = i;
          break;
        }
  
        firstBlockNumber = i;
      }
  
      console.log(
        `Starting binary scan at block ${firstBlockNumber}`
      );
  
      // ------------------------------------------------
      // Read from that block onward.
      // ------------------------------------------------
  
      for (
        let blockNumber = firstBlockNumber;
        blockNumber < blockCount;
        blockNumber++
      ) {
        const block =
          await reader.readBlock(blockNumber);
  
        if (block.length === 0) {
          continue;
        }
  
        for (const [
          indexBig,
          ch1,
          ch2,
        ] of block) {
  
          // Binary index is BigInt.
          if (indexBig > endIndexBig) {
            console.log(
              `Reached end at binary index ${indexBig}`
            );
  
            console.log(
              `Reduced samples processed: ${count}`
            );
  
            if (firstIndex !== null) {
              console.log(
                `Reduced range: ${firstIndex} → ${lastIndex}`
              );
            }
  
            return;
          }
  
          // The binary file may begin after the requested
          // startIndex, so simply skip anything before it.
          if (indexBig < startIndexBig) {
            continue;
          }
  
          const index = Number(indexBig);
  
          if (!Number.isSafeInteger(index)) {
            throw new Error(
              `Index ${indexBig} exceeds Number safe integer range`
            );
          }
  
          if (
            !Number.isFinite(ch1) ||
            !Number.isFinite(ch2)
          ) {
            continue;
          }
  
          addToBuckets(
            ch1Buckets,
            index,
            ch1
          );
  
          addToBuckets(
            ch2Buckets,
            index,
            ch2
          );
  
          count++;
  
          if (firstIndex === null) {
            firstIndex = indexBig;
          }
  
          lastIndex = indexBig;
        }
      }
    } finally {
      await reader.close();
    }
  
    console.log(
      `Reduced samples processed: ${count}`
    );
  
    if (firstIndex !== null) {
      console.log(
        `Reduced range: ${firstIndex} → ${lastIndex}`
      );
    } else {
      console.log(
        "No reduced samples found in requested range."
      );
    }
  }

// --------------------------------------------------
// Main
// --------------------------------------------------

async function main() {

    // const ch1Buckets = Array.from(
    //     { length: BUCKET_COUNT },
    //     () => ({ min: null, max: null })
    //   );
      
    //   const ch2Buckets = Array.from(
    //     { length: BUCKET_COUNT },
    //     () => ({ min: null, max: null })
    //   );

  console.log("");
  console.log(
    `Comparing ${startIndex} → ${endIndex}`
  );

  const duration =
    (endIndex - startIndex + 1) /
    SAMPLE_RATE;

  console.log(
    `Duration: ${duration.toFixed(4)} s`
  );

  console.log(
    `Requested samples: ${
      endIndex - startIndex + 1
    }`
  );

  console.log(
    `Chart buckets: ${BUCKET_COUNT}`
  );

  console.log("");

  // ------------------------------------------------
  // Create buckets
  // ------------------------------------------------

  const rawCh1 = createBuckets();
  const rawCh2 = createBuckets();

  const reducedCh1 = createBuckets();
  const reducedCh2 = createBuckets();

//todo:
// const reducedCh1 = breakLargeGaps(
//     finishBuckets(ch1Buckets),
//     MAX_REDUCED_GAP
//   );
  
//   const reducedCh2 = breakLargeGaps(
//     finishBuckets(ch2Buckets),
//     MAX_REDUCED_GAP
//   );

  // ------------------------------------------------
  // Read RAW
  // ------------------------------------------------

  const rawStart =
    performance.now();

  await streamRaw(
    rawCh1,
    rawCh2
  );

  const rawElapsed =
    performance.now() -
    rawStart;

  console.log(
    `Raw CSV time: ${
      (rawElapsed / 1000).toFixed(3)
    } s`
  );

  console.log("");

  // ------------------------------------------------
  // Read REDUCED
  // ------------------------------------------------

  const reducedStart =
    performance.now();

  await streamReduced(
    reducedCh1,
    reducedCh2
  );

  const reducedElapsed =
    performance.now() -
    reducedStart;

  console.log(
    `Binary time: ${
      (reducedElapsed / 1000).toFixed(3)
    } s`
  );

  // ------------------------------------------------
  // Finish buckets
  // ------------------------------------------------

  const rawCh1Points =
    finishBuckets(rawCh1);

  const reducedCh1Points =
    finishBuckets(reducedCh1);

  const rawCh2Points =
    finishBuckets(rawCh2);

  const reducedCh2Points =
    finishBuckets(reducedCh2);

  // ------------------------------------------------
  // Report point counts
  // ------------------------------------------------

  console.log("");
  console.log(
    `Raw CH1:     ${rawCh1Points.length} plotted points`
  );

  console.log(
    `Reduced CH1: ${reducedCh1Points.length} plotted points`
  );

  console.log(
    `Raw CH2:     ${rawCh2Points.length} plotted points`
  );

  console.log(
    `Reduced CH2: ${reducedCh2Points.length} plotted points`
  );

  // ------------------------------------------------
  // Chart
  // ------------------------------------------------

  const datasets = [
    {
      label: "Raw CH1",
      data: rawCh1Points,
      borderWidth: 1,
      pointRadius: 0,
      tension: 0,
    },

    {
      label: "Reduced CH1",
      data: reducedCh1Points,
      borderWidth: 3,
      pointRadius: 2,
      tension: 0,
    },

    //todo:
    // {
    //     label: "Reduced CH1",
    //     data: reducedCh1,
    //     parsing: false,
    //     borderWidth: 1,
    //     pointRadius: 0,
    //     spanGaps: false,
    //   },

    {
      label: "Raw CH2",
      data: rawCh2Points,
      borderWidth: 1,
      pointRadius: 0,
      tension: 0,
    },

    {
      label: "Reduced CH2",
      data: reducedCh2Points,
      borderWidth: 3,
      pointRadius: 2,
      tension: 0,
    },

    // {
    //     label: "Reduced CH2",
    //     data: reducedCh2,
    //     parsing: false,
    //     borderWidth: 1,
    //     pointRadius: 0,
    //     spanGaps: false,
    //   }
  ];

  const configuration = {
    type: "line",

    data: {
      datasets,
    },

    options: {
      responsive: false,
      parsing: false,
      animation: false,

      plugins: {
        title: {
          display: true,

          text:
            `Raw CSV vs reduced binary: ` +
            `${startIndex}–${endIndex} ` +
            `(${duration.toFixed(4)} s)`,
        },

        legend: {
          display: true,
        },
      },

      scales: {
        x: {
          type: "linear",

          title: {
            display: true,
            text: "Original sample index",
          },
        },

        y: {
          title: {
            display: true,
            text: "Signal value",
          },
        },
      },
    },
  };

  // ------------------------------------------------
  // Save
  // ------------------------------------------------

  fs.mkdirSync(
    outputDir,
    {
      recursive: true,
    }
  );

  const outputFile = path.join(
    outputDir,
    `v2_comparison-${startIndex}-${endIndex}.png`
  );

  const image =
    await chartCanvas.renderToBuffer(
      configuration
    );

  fs.writeFileSync(
    outputFile,
    image
  );

  console.log("");
  console.log(
    `Chart created: ${outputFile}`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});