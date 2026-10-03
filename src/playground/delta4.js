import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

import { parseSample } from "./string.js";
import { SpikeDetector } from "./SpikeDetector3.js";
import { SignalSimplifier } from "./SignalSimplifier.js";

const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const outputCsv = "../../data/important-samples.csv";

//v1
// const detector = new SpikeDetector({
//     backgroundAlpha: 0.001,
//     threshold: 100,
//     minSpikeSamples: 10,
// });

//v2
// const detector = new SpikeDetector({
//     baselineAlpha: 0.002,
//     noiseAlpha: 0.01,

//     startZ: 5,
//     endZ: 2.5,

//     minDeviation: 10,

//     minSpikeSamples: 3,
//     minNormalSamples: 3,

//     maxCandidateSamples: 20,

//     spikeBaselineAlpha: 0.0001,

//     mode: "weighted",

//     sensor1Weight: 1,
//     sensor2Weight: 1,
// });

//v3
const detector = new SpikeDetector({
    sampleRate: 50_000,

    fastTimeMs: 0.5,
    baselineTimeMs: 200,

    startThreshold: 3,
    endThreshold: 1.5,

    minSpikeDurationMs: 0.5,
    minNormalDurationMs: 0.5,

    warmupMs: 10,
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
const startTime = Date.now();

let sampleIndex = 0;

let normalCount = 0;
let candidateCount = 0;
let spikeStartCount = 0;
let spikeCount = 0;
let spikeEndCount = 0;

for await (const line of rl) {
    //if (line.length === 0) continue;

    const sample = parseSample(line);

    if (sample === null) {
        console.log(sample);
        sampleIndex++;
        continue;
    }

    // if (sample === null) continue;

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
                ch2,
                detector.getState()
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

const remaining = simplifier.flush();