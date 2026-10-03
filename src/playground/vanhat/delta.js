import fs from "node:fs";
import { parseSample, processLines } from "../string.js";
import { SpikeDetector } from "./SpikeDetector.js";
import { SignalSimplifier } from "./SignalSimplifier.js";

const text = "23423,3453\n345,34534\n567,34534\n345,-543";
let sampleCount = 0; // sample size of the original file
let deltaSampleCount = 0; // sample size of the delta indexed file
const importantSamples = [];

// const startTime = performance.now();
// const endTime = performance.now()
//console.log(`Call to doSomething took ${endTime - startTime} milliseconds`);

const detector = new SpikeDetector({
    backgroundAlpha: 0.001,
    threshold: 100,
    minSpikeSamples: 10,
});

const simplifier = new SignalSimplifier({
    tolerance: 2,
});

function processSample(line, index) {
    const sample = parseSample(line);
    if (sample === null) {
        return;
    }

    const [ch1, ch2] = sample;

    // Decide whether this point is important
    const important = detector.isImportant(ch1, ch2);

    // if (important) {
    //     importantSamples.push([index, ch1, ch2]);
    // }

    if (important) {
        const simplified = simplifier.addPoint(
            index,
            ch1,
            ch2
        );

        if (simplified !== null) {
            importantSamples.push(simplified);
        }
    }
}

const smallCsv="../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const largeCsv="../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

const file = fs.readFileSync(
    largeCsv,
    "utf8"
  );
  
processLines(file, "", (line) => {
    //parseSample(line);
    if (line.trim().length > 0) {
        processSample(line, sampleCount);
        sampleCount++;
    }
})

importantSamples.push(...simplifier.flush());

console.log("SAMPLE COUNT: " + sampleCount);
console.log("IMPORTANT: " + importantSamples.length);

const output = importantSamples
    .map(([index, ch1, ch2]) => `${index},${ch1},${ch2}`)
    .join("\n");

fs.writeFileSync(
    "../../data/important-samples.csv",
    output,
    "utf8"
);

const output2 = importantSamples
    .map(([index, ch1, ch2]) => `${ch1},${ch2}`)
    .join("\n");

fs.writeFileSync(
    "../../data/important-samples-no-index.csv",
    output2,
    "utf8"
);


//console.log("SAMPLE COUNT: " + sampleCount);
//console.log(file);