import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

import { parseSample } from "./string.js";
import { SpikeDetector } from "./SpikeDetector.js";
import { SignalSimplifier } from "./SignalSimplifier.js";

// const largeCsv =
//   "../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

// const csvFile = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv"

const outputCsv =
  "../../data/important-samples.csv";

const detector = new SpikeDetector({
  backgroundAlpha: 0.001,
  threshold: 100,
  minSpikeSamples: 10,
});

const simplifier = new SignalSimplifier({
  tolerance: 2,
});

// keep n preceading samples in memory via rolling buffer
const preSpikeBuffer = [];
const PRE_SPIKE_BUFFER_SIZE =
  detector.minSpikeSamples + 1;

const input = fs.createReadStream(csvFile, {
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

let sampleCount = 0;
let deltaSampleCount = 0;

const startTime = Date.now();

async function writeSample(sample) {
  const [index, ch1, ch2] = sample;
  const line = `${index},${ch1},${ch2}\n`;
  const ok1 = output.write(line);

  if (!ok1) {
    await Promise.all([
      ok1 ? Promise.resolve() : once(output, "drain"),
    ]);
  }

  deltaSampleCount++;
}


for await (const line of rl) {
  if (line.length === 0) continue;

  const sample = parseSample(line);

  if (sample === null) continue;

  const [ch1, ch2] = sample;

  // todo: look for more efficient solutions
  const current = [sampleCount, ch1, ch2];
  // Retain recent samples, including normal ones.
  preSpikeBuffer.push(current);
  if (preSpikeBuffer.length > PRE_SPIKE_BUFFER_SIZE) {
    preSpikeBuffer.shift();
  }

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