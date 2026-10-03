import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

import { parseSample } from "./string.js";
import { SpikeDetector } from "./vanhat/SpikeDetector3.js";
import { SignalSimplifier } from "./vanhat/SignalSimplifier.js";

// const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";

// const csvFile = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";
const csvFile = "/home/null/Desktop/industrial-project/data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const outputCsv = "../../data/important-samples.csv";
  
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

async function writeSample(sample) {
    const [index, ch1, ch2] = sample;
    const line = `${index},${ch1},${ch2}\n`;
    const ok1 = output.write(line);
  
    if (!ok1) {
      await Promise.all([
        ok1 ? Promise.resolve() : once(output, "drain"),
      ]);
    }
}

function diff(a,b) {
    return Math.abs(a - b);
}

function isImportant(current, last, threshold) {
    if (last !== null) {
        const d = diff(current, last);

        if (d >= threshold) {
            return true;
        }

        return false;
    } else {
        return false; // true or false here?
    }
}

function process(threshold1, threshold2, ch1, ch2, ch1Last, ch2Last) {
    const i1 = isImportant(ch1, ch1Last, threshold1);
    const i2 = isImportant(ch2, ch2Last, threshold2);

    if ( i1 || i2 ) {
        return "SAVE";
    }

    return "SKIP";
}

const startTime = Date.now();
let sampleIndex = 0;
let saveIndex = 0;
let skipIndex = 0;

let ch1Last=null;
let ch2Last=null;

const CH1_THRESHOLD = 8;
const CH2_THRESHOLD = 8;

const CH1_RANGES = Array(30).fill(0);
const CH2_RANGES = Array(30).fill(0);

for await (const line of rl) {
    if (line.length === 0) continue;

    const sample = parseSample(line);

    if (sample === null) {
        sampleIndex++;
        continue;
    }

    const [ch1, ch2] = sample;

    const type = process(CH1_THRESHOLD, CH2_THRESHOLD, ch1, ch2, ch1Last, ch2Last);

    switch (type) {
        case "SAVE":
            saveIndex++;
            //await writeSample([sampleIndex, ch1, ch2]);
            break;
        case "SKIP":
            skipIndex++;
            break;
    }

    //todo limit to 0
    const ch1Range = Math.max(0, Math.floor(ch1/100)); 
    const ch2Range = Math.max(0, Math.floor(ch2/100));

    CH1_RANGES[ch1Range]++;
    CH2_RANGES[ch2Range]++;

    ch1Last = ch1;
    ch2Last = ch2;
    sampleIndex++;
}

const elapsed = (Date.now() - startTime) / 1000;

console.log("time: " + elapsed);
console.log("sample count: " + sampleIndex);
console.log("save: " + saveIndex);
console.log("skip: " + skipIndex);

console.log("--------------- CH1 RANGES: ---------------");
console.table(CH1_RANGES);
console.log("--------------- CH2 RANGES: ---------------");
console.table(CH2_RANGES);
  

// console.log("\nDetector statistics:");
// console.log("normal:", normalCount);
// console.log("candidate:", candidateCount);
// console.log("spike-start:", spikeStartCount);
// console.log("spike:", spikeCount);
// console.log("spike-end:", spikeEndCount);

//const remaining = simplifier.flush();