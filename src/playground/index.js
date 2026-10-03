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

// you can think of this as precision
const RANGE_SIZE = 100;
// NUM_RANGES * RANGE_SIZE should be larger than max sensor value!
const NUM_RANGES = 100; 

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

        const ch1Range = Math.max(0,Math.floor(ch1 / RANGE_SIZE));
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

function getMostCommonRange(ranges) {
    let bestRange = 0;
    let bestCount = 0;

    for (let i = 0; i < ranges.length; i++) {
        if (ranges[i] > bestCount) {
            bestCount = ranges[i];
            bestRange = i;
        }
    }

    return {
        range: bestRange,
        min: bestRange * RANGE_SIZE,
        max: (bestRange + 1) * RANGE_SIZE - 1,
        count: bestCount,
    };
}

// function isBackground(value, background) {
//     return (
//         value >= background.min &&
//         value <= background.max
//     );
// }

function isBackground(value, background) {
    return value <= background.max;
}


async function secondPass(sampleCount, ch1Ranges, ch2Ranges) {
    const ch1Background = getMostCommonRange(ch1Ranges);
    const ch2Background = getMostCommonRange(ch2Ranges);

    let sampleIndex = 0;

    const rl = createReader(csvFile);
    const output = fs.createWriteStream(outputCsv, {encoding: "utf8"});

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

        const ch1Interesting = !isBackground(ch1, ch1Background);
        const ch2Interesting = !isBackground(ch2, ch2Background);

        const important = ch1Interesting || ch2Interesting;

        if (important) {
            await writeSample([sampleIndex, ch1, ch2], output);
        }

        sampleIndex++;
    }
}

const [sampleCount, ch1Ranges, ch2Ranges] = await firstPass();

await secondPass(sampleCount, ch1Ranges, ch2Ranges);

console.log("ch1 ranges.........");
console.table(ch1Ranges);
console.log("ch2 ranges.........");
console.table(ch2Ranges);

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