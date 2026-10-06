import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { ChartJSNodeCanvas } from "chartjs-node-canvas";

// const rawFile =
//   "/home/null/Desktop/industrial-project/data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

const rawFile = "/home/null/Desktop/industrial-project/data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

const reducedFile = "../../data/important-samples.csv";
const outputDir = "./visualizations";

const SAMPLE_RATE = 50000;
const WIDTH = 20000;
const HEIGHT = 300;
const BUCKET_COUNT = 2000;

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

const chartCanvas = new ChartJSNodeCanvas({
  width: WIDTH,
  height: HEIGHT,
  backgroundColour: "white",
});

// Keep only min/max per bucket for each channel.
function createBuckets() {
  return Array.from({ length: BUCKET_COUNT }, () => ({
    min: null,
    max: null,
  }));
}

function addToBuckets(buckets, index, value) {
  const bucketIndex = Math.min(
    BUCKET_COUNT - 1,
    Math.floor(
      ((index - startIndex) / (endIndex - startIndex + 1)) *
        BUCKET_COUNT
    )
  );

  const bucket = buckets[bucketIndex];
  const point = { x: index, y: value };

  if (bucket.min === null || value < bucket.min.y) {
    bucket.min = point;
  }

  if (bucket.max === null || value > bucket.max.y) {
    bucket.max = point;
  }
}

// Reconstruct chronological points so spikes remain visible.
function finishBuckets(buckets) {
    const points = [];
  
    for (const bucket of buckets) {
      const candidates = [bucket.min, bucket.max]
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


  //v3
  async function streamRaw(ch1, ch2) {
    const stream = fs.createReadStream(rawFile, {
      encoding: "utf8",
    });
  
    const rl = readline.createInterface({
      input: stream,
      crlfDelay: Infinity,
    });
  
    let index = 0;
  
    for await (const line of rl) {
      if (line.trim().length === 0) continue;
  
      // Stop once we have passed the requested range.
      if (index > endIndex) break;
  
      // We only need samples inside the requested range.
      if (index >= startIndex) {
        const [ch1String, ch2String] = line.trim().split(",");
  
        const value1 = Number(ch1String);
        const value2 = Number(ch2String);
  
        if (
          Number.isFinite(value1) &&
          Number.isFinite(value2)
        ) {
          addToBuckets(ch1, index, value1);
          addToBuckets(ch2, index, value2);
        }
      }
  
      index++;
    }
  }

//v2
// async function streamRaw(ch1, ch3) {
//     const stream = fs.createReadStream(rawFile, {
//       encoding: "utf8",
//     });
  
//     const rl = readline.createInterface({
//       input: stream,
//       crlfDelay: Infinity,
//     });
  
//     for await (const line of rl) {
//       if (line.length === 0) continue;
  
//       const [indexString, ch1String, ch3String] =
//         line.trim().split(",");
  
//       const index = Number(indexString);
  
//       if (index > endIndex) break;
//       if (index < startIndex) continue;
  
//       const value1 = Number(ch1String);
//       const value3 = Number(ch3String);
  
//       if (
//         !Number.isSafeInteger(index) ||
//         !Number.isFinite(value1) ||
//         !Number.isFinite(value3)
//       ) {
//         continue;
//       }
  
//       addToBuckets(ch1, index, value1);
//       addToBuckets(ch3, index, value3);
//     }
//   }

//v1
// async function streamRaw(ch1, ch2) {
//   const stream = fs.createReadStream(rawFile, {
//     encoding: "utf8",
//   });

//   const rl = readline.createInterface({
//     input: stream,
//     crlfDelay: Infinity,
//   });

//   let index = 0;

//   for await (const line of rl) {
//     if (line.length === 0) continue;

//     // Assumes one non-empty CSV record per sample.
//     if (index > endIndex) break;

//     if (index >= startIndex) {
//       const [a, b] = line.trim().split(",");

//       addToBuckets(ch1, index, Number(a));
//       addToBuckets(ch2, index, Number(b));
//     }

//     index++;
//   }
// }

async function streamReduced(ch1, ch2) {
  const stream = fs.createReadStream(reducedFile, {
    encoding: "utf8",
  });

  const rl = readline.createInterface({
    input: stream,
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (line.length === 0) continue;

    const [i, a, b] = line.trim().split(",");
    const index = Number(i);

    // Assumes the reduced file is sorted by index.
    if (index > endIndex) break;
    if (index < startIndex) continue;

    addToBuckets(ch1, index, Number(a));
    addToBuckets(ch2, index, Number(b));
  }
}

async function main() {
  const rawCh1 = createBuckets();
  const rawCh2 = createBuckets();
  const reducedCh1 = createBuckets();
  const reducedCh2 = createBuckets();

  console.log(`Comparing ${startIndex} → ${endIndex}`);

  console.log("Streaming raw data...");
  await streamRaw(rawCh1, rawCh2);

  console.log("Streaming reduced data...");
  await streamReduced(reducedCh1, reducedCh2);

  const datasets = [
    {
      label: "Raw CH1",
      data: finishBuckets(rawCh1),
      borderWidth: 1,
      pointRadius: 0,
      tension: 0,
    },
    {
      label: "Reduced CH1",
      data: finishBuckets(reducedCh1),
      borderWidth: 3,
      pointRadius: 2,
      tension: 0,
    },
    {
      label: "Raw CH2",
      data: finishBuckets(rawCh2),
      borderWidth: 1,
      pointRadius: 0,
      tension: 0,
    },
    {
      label: "Reduced CH2",
      data: finishBuckets(reducedCh2),
      borderWidth: 3,
      pointRadius: 2,
      tension: 0,
    },
  ];



  const duration =
    (endIndex - startIndex + 1) / SAMPLE_RATE;

  const configuration = {
    type: "line",
    data: { datasets },
    options: {
      responsive: false,
      parsing: false,
      animation: false,
      plugins: {
        title: {
          display: true,
          text: `Raw vs reduced: ${startIndex}–${endIndex} (${duration.toFixed(4)} s)`,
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

  fs.mkdirSync(outputDir, { recursive: true });

  const outputFile = path.join(
    outputDir,
    `comparison-${startIndex}-${endIndex}.png`
  );

  const image = await chartCanvas.renderToBuffer(configuration);
  fs.writeFileSync(outputFile, image);

  console.log(`Chart created: ${outputFile}`);

  for (const dataset of datasets) {
    console.log(
      `${dataset.label}: ${dataset.data.length} plotted points`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});