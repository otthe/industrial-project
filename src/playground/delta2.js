import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

import { parseSample } from "./string.js";
import { SpikeDetector } from "./SpikeDetector.js";
import { SignalSimplifier } from "./SignalSimplifier.js";

// const largeCsv =
//   "../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

const largeCsv = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

const outputCsv =
  "../../data/important-samples.csv";

const outputCsvNoIndex =
  "../../data/important-samples-no-index.csv";


const detector = new SpikeDetector({
  backgroundAlpha: 0.001,
  threshold: 100,
  minSpikeSamples: 10,
});

const simplifier = new SignalSimplifier({
  tolerance: 2,
});


const input = fs.createReadStream(largeCsv, {
  encoding: "utf8",
  highWaterMark: 1024 * 1024,
});

const rl = readline.createInterface({
  input,
  crlfDelay: Infinity,
});

const output = fs.createWriteStream(outputCsv, {
  encoding: "utf8",
});

// const outputNoIndex = fs.createWriteStream(outputCsvNoIndex, {
//   encoding: "utf8",
// });


output.write("index,ch1,ch2\n");


let sampleCount = 0;
let deltaSampleCount = 0;

const startTime = Date.now();


async function writeSample(sample) {
  const [index, ch1, ch2] = sample;

  const line = `${index},${ch1},${ch2}\n`;
  const lineNoIndex = `${ch1},${ch2}\n`;

  const ok1 = output.write(line);
  //const ok2 = outputNoIndex.write(lineNoIndex);

  if (!ok1) {
    await Promise.all([
      ok1 ? Promise.resolve() : once(output, "drain"),
    ]);
  }

  deltaSampleCount++;
}


for await (const line of rl) {

  if (line.length === 0) {
    continue;
  }

  const sample = parseSample(line);

  if (sample === null) {
    continue;
  }

  const [ch1, ch2] = sample;

  const important = detector.isImportant(ch1, ch2);

  if (important) {

    const simplified = simplifier.addPoint(
      sampleCount,
      ch1,
      ch2,
    );

    if (simplified !== null) {
      await writeSample(simplified);
    }
  }

  sampleCount++;

  if (sampleCount % 1_000_000 === 0) {

    const elapsed =
      (Date.now() - startTime) / 1000;

    console.log(
      `Processed ${(sampleCount / 1_000_000).toFixed(1)}M ` +
      `| output ${(deltaSampleCount / 1_000_000).toFixed(3)}M ` +
      `| ${elapsed.toFixed(1)}s`
    );
  }
}


// Flush the last points.

const remaining = simplifier.flush();

for (const sample of remaining) {
  await writeSample(sample);
}


await Promise.all([
  new Promise((resolve, reject) => {
    output.end((error) => {
      if (error) reject(error);
      else resolve();
    });
  }),
]);


const elapsed =
  (Date.now() - startTime) / 1000;


console.log("");
console.log("DONE");
console.log("------------------------------");
console.log(`Original samples: ${sampleCount.toLocaleString()}`);
console.log(`Output samples:   ${deltaSampleCount.toLocaleString()}`);

if (sampleCount > 0) {
  console.log(
    `Reduction:        ${(
      100 -
      (deltaSampleCount / sampleCount) * 100
    ).toFixed(2)}%`
  );
}

console.log(`Time:             ${elapsed.toFixed(2)}s`);
console.log(`Output:           ${outputCsv}`);





// import fs from "node:fs";
// import readline from "node:readline";
// import { parseSample, processLines } from "./string.js";
// import { SignalSimplifier } from "./SignalSimplifier.js";

// // const INPUT = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
// // const largeCsv="../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";
// const INPUT="../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";
// const OUTPUT = "../../data/important-samples.csv";

// class SpikeDetector {
//   constructor({
//     backgroundAlpha = 0.001,
//     threshold = 100,
//     minSpikeSamples = 10,
//   } = {}) {
//     this.backgroundAlpha = backgroundAlpha;
//     this.threshold = threshold;
//     this.minSpikeSamples = minSpikeSamples;

//     this.backgroundCh1 = null;
//     this.backgroundCh2 = null;

//     this.consecutiveSpikeSamples = 0;
//     this.inSpike = false;
//   }

//   isImportant(ch1, ch2) {
//     if (this.backgroundCh1 === null) {
//       this.backgroundCh1 = ch1;
//       this.backgroundCh2 = ch2;
//       return true;
//     }

//     const deviationCh1 = Math.abs(ch1 - this.backgroundCh1);
//     const deviationCh2 = Math.abs(ch2 - this.backgroundCh2);

//     const aboveThreshold =
//       deviationCh1 > this.threshold ||
//       deviationCh2 > this.threshold;

//     if (aboveThreshold) {
//       this.consecutiveSpikeSamples++;

//       if (this.consecutiveSpikeSamples >= this.minSpikeSamples) {
//         this.inSpike = true;
//       }
//     } else {
//       this.consecutiveSpikeSamples = 0;
//       this.inSpike = false;

//       const alpha = this.backgroundAlpha;

//       this.backgroundCh1 =
//         this.backgroundCh1 * (1 - alpha) + ch1 * alpha;

//       this.backgroundCh2 =
//         this.backgroundCh2 * (1 - alpha) + ch2 * alpha;
//     }

//     return this.inSpike;
//   }
// }

// const detector = new SpikeDetector({
//   backgroundAlpha: 0.001,
//   threshold: 50,
//   minSpikeSamples: 5,
// });

// const simplifier = new SignalSimplifier({
//     tolerance: 2,
// });

// const input = fs.createReadStream(INPUT, {
//   encoding: "utf8",
//   highWaterMark: 1024 * 1024, // 1 MB chunks
// });

// const output = fs.createWriteStream(OUTPUT, {
//   encoding: "utf8",
// });

// const rl = readline.createInterface({
//   input,
//   crlfDelay: Infinity,
// });

// let index = 0;
// let validSamples = 0;
// let importantSamples = 0;

// const startTime = Date.now();

// //output.write("index,ch1,ch2\n");

// for await (const line of rl) {
//   if (line.length === 0) {
//     continue;
//   }

//   const sample = parseSample(line);

//   if (sample === null) {
//     continue;
//   }

//   const [ch1, ch2] = sample;

//   validSamples++;

//   const important = detector.isImportant(ch1, ch2);

//   if (important) {
//     const simplified = simplifier.addPoint(index, ch1, ch2);

//     if (simplified !== null) {
//         //importantSamples.push(simplified);
//         output.write(`${index},${ch1},${ch2}\n`);
//         importantSamples++;
//     }
//   }

//   index++;

//   // Progress every million samples.
//   if (index % 1_000_000 === 0) {
//     const elapsed = (Date.now() - startTime) / 1000;

//     console.log(
//       `Processed ${(index / 1_000_000).toFixed(1)}M samples | ` +
//       `kept ${(importantSamples / 1_000_000).toFixed(3)}M | ` +
//       `${elapsed.toFixed(1)}s`,
//     );
//   }
// }

// await new Promise((resolve, reject) => {
//   output.end((error) => {
//     if (error) {
//       reject(error);
//     } else {
//       resolve();
//     }
//   });
// });

// const elapsed = (Date.now() - startTime) / 1000;

// console.log("");
// console.log("Done");
// console.log(`Samples:          ${validSamples.toLocaleString()}`);
// console.log(`Important:        ${importantSamples.toLocaleString()}`);
// console.log(
//   `Reduction:        ${(100 - (importantSamples / validSamples) * 100).toFixed(2)}%`,
// );
// console.log(`Time:             ${elapsed.toFixed(2)}s`);
// console.log(`Output:           ${OUTPUT}`);