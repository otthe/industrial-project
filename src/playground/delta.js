import fs from "node:fs";
import { parseSample, processLines } from "./string.js";
import { SpikeDetector } from "./SpikeDetector.js";

const text = "23423,3453\n345,34534\n567,34534\n345,-543";
let sampleCount = 0; // sample size of the original file
let deltaSampleCount = 0; // sample size of the delta indexed file
const importantSamples = [];

// const startTime = performance.now();
// const endTime = performance.now()
//console.log(`Call to doSomething took ${endTime - startTime} milliseconds`);

const detector = new SpikeDetector({
    windowSize: 50,
    threshold: 20,
    minSpikeSamples: 3,
});


function processSample(line, index) {
    const sample = parseSample(line);
    if (sample === null) {
        return;
    }

    const [ch1, ch2] = sample;

    // Decide whether this point is important
    const important = detector.isImportant(ch1, ch2);

    if (important) {
        importantSamples.push([index, ch1, ch2]);
    }
}

const file = fs.readFileSync(
    "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv",
    "utf8"
  );
  
processLines(file, "", (line) => {
    //parseSample(line);
    if (line.trim().length > 0) {
        processSample(line, sampleCount);
        sampleCount++;
    }
})

//console.log("SAMPLE COUNT: " + sampleCount);
//console.log(file);