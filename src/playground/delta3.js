import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

import { parseSample } from "./string.js";
import { SpikeDetector } from "./SpikeDetector2.js";
import { SignalSimplifier } from "./SignalSimplifier.js";

const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const outputCsv = "../../data/important-samples.csv";

const detector = new SpikeDetector({
    backgroundAlpha: 0.001,
    threshold: 100,
    minSpikeSamples: 10,
});

const simplifier = new SignalSimplifier({
    tolerance: 2
});

  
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

// total
let sampleCount = 0;
// packed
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

let sampleIndex = 0;

let normalCount = 0;
let candidateCount = 0;
let spikeStartCount = 0;
let spikeCount = 0;
let spikeEndCount = 0;

for await (const line of rl) {
    if (line.length === 0) continue;

    const sample = parseSample(line);

    if (sample === null) continue;

    const [ch1, ch2] = sample;

    const type = detector.process(ch1, ch2);

    switch (type) {
        case "normal":
            normalCount++;
            break;

        case "candidate":
            candidateCount++;
            break;

        case "spike-start":
            spikeStartCount++;

            console.log(
                `SPIKE START @ ${sampleIndex}`,
                ch1,
                ch2
            );
            break;

        case "spike":
            spikeCount++;
            break;

        case "spike-end":
            spikeEndCount++;

            console.log(
                `SPIKE END @ ${sampleIndex}`,
                ch1,
                ch2
            );
            break;
    }

    sampleIndex++;
}

console.log("\nDetector statistics:");
console.log("normal:", normalCount);
console.log("candidate:", candidateCount);
console.log("spike-start:", spikeStartCount);
console.log("spike:", spikeCount);
console.log("spike-end:", spikeEndCount);

// for await (const line of rl) {
//     if (line.length === 0) continue;

//     const sample = parseSample(line);

//     if (sample === null) continue;

//     const [ch1, ch2] = sample;

//     const important = detector.isImportant(ch1, ch2);

//     if (important) {
//         const simplified = simplifier.addPoint(
//             sampleCount,
//             ch1,
//             ch2,
//         );
    
//         if (simplified !== null) {
//             await writeSample(simplified);
//         }
//     }

//     sampleCount++;

//     if (sampleCount % 1_000_000 === 0) {
  
//       const elapsed =
//         (Date.now() - startTime) / 1000;
  
//       console.log(
//         `Processed ${(sampleCount / 1_000_000).toFixed(1)}M ` +
//         `| output ${(deltaSampleCount / 1_000_000).toFixed(3)}M ` +
//         `| ${elapsed.toFixed(1)}s`
//       );
//     }
// }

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
  
const elapsed = (Date.now() - startTime) / 1000;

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
