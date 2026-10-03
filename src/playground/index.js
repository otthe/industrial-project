import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";
import { parseSample } from "./string.js";
import { createReader, writeSample } from "./file.js";
import { diff, isImportant } from "./math.js";

// const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";

// const csvFile = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";
const csvFile = "/home/null/Desktop/industrial-project/data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const outputCsv = "../../data/important-samples.csv";

const output = fs.createWriteStream(outputCsv, {
    encoding: "utf8",
});

function process(threshold1, threshold2, ch1, ch2, ch1Last, ch2Last) {
    const i1 = isImportant(ch1, ch1Last, threshold1);
    const i2 = isImportant(ch2, ch2Last, threshold2);

    if ( i1 || i2 ) {
        return "SAVE";
    }

    return "SKIP";
}

// const startTime = Date.now();
// let sampleIndex = 0;
// let saveIndex = 0;
// let skipIndex = 0;

// let ch1Last=null;
// let ch2Last=null;

// const CH1_THRESHOLD = 8;
// const CH2_THRESHOLD = 8;

const RANGE_SIZE = 100;
const NUM_RANGES = 100;

// const CH1_RANGES = Array(NUM_RANGES).fill(0);
// const CH2_RANGES = Array(NUM_RANGES).fill(0);

async function firstPass() {
    const ch1Ranges = Array(NUM_RANGES).fill(0);
    const ch2Ranges = Array(NUM_RANGES).fill(0);

    let sampleIndex = 0;
    const rl = createReader(csvFile);

    for await (const line of rl) {
        if (line.length === 0) {
            continue;
        }

        const sample = parseSample(line);

        if (sample === null) {
            sampleIndex++;
            continue;
        }
        const [ch1, ch2] = sample;
        const ch1Range = Math.max(
            0,
            Math.floor(ch1 / RANGE_SIZE)
        );

        const ch2Range = Math.max(0,Math.floor(ch2 / RANGE_SIZE));

        // Don't go outside our arrays
        if (ch1Range < ch1Ranges.length) {
            ch1Ranges[ch1Range]++;
        }

        if (ch2Range < ch2Ranges.length) {
            ch2Ranges[ch2Range]++;
        }

        sampleIndex++;
    }

    return [sampleIndex, ch1Ranges, ch2Ranges];
}

async function secondPass(sampleCount, ch1Ranges, ch2Ranges) {

}

const [sampleCount, ch1Ranges, ch2Ranges] = await firstPass();

await secondPass(sampleCount, ch1Ranges, ch2Ranges);


// const elapsed = (Date.now() - startTime) / 1000;

// console.log("time: " + elapsed);
// console.log("sample count: " + sampleIndex);
// console.log("save: " + saveIndex);
// console.log("skip: " + skipIndex);

// console.log("--------------- CH1 RANGES: ---------------");
// console.table(CH1_RANGES);
// console.log("--------------- CH2 RANGES: ---------------");
// console.table(CH2_RANGES);
  

// console.log("\nDetector statistics:");
// console.log("normal:", normalCount);
// console.log("candidate:", candidateCount);
// console.log("spike-start:", spikeStartCount);
// console.log("spike:", spikeCount);
// console.log("spike-end:", spikeEndCount);

//const remaining = simplifier.flush();