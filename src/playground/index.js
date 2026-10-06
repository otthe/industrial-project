import fs from "node:fs";
import { parseSample } from "./string.js";
import { createReader, writeSample } from "./csv.js";
import { BinaryWriter } from "./BinaryWriter.js";

const csvFile = "/home/null/Desktop/industrial-project/data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";
// const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";

// const csvFile = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";
//const csvFile = "/home/null/Desktop/industrial-project/data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
const outputCsv = "../../data/important-samples.csv";
const outputBinary = "large_test.cdat";

// you can think of this as precision
const RANGE_SIZE = 100; //40

// NUM_RANGES * RANGE_SIZE should be larger than max sensor value!
const NUM_RANGES = 100; //250

// how many samples should the buffer hold?
const PRE_PEAK_SAMPLES = 500; //1000

// is the peak over?
const FALLING_SAMPLES_REQUIRED = 5; //5

async function firstPass() {
    const ch1Ranges = Array(NUM_RANGES).fill(0);
    const ch2Ranges = Array(NUM_RANGES).fill(0);

    let ch1Min = Infinity;
    let ch1Max = -Infinity;

    let ch2Min = Infinity;
    let ch2Max = -Infinity;

    function updateBoundaries(ch1, ch2) {
        if (ch1 < ch1Min) {
            ch1Min = ch1;
        }

        if (ch1 > ch1Max) {
            ch1Max = ch1;
        }

        if (ch2 < ch2Min) {
            ch2Min = ch2;
        }

        if (ch2 > ch2Max) {
            ch2Max = ch2;
        }
    }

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

        // prevent array overflow
        if (ch1Range < ch1Ranges.length) {
            ch1Ranges[ch1Range]++;
        }

        if (ch2Range < ch2Ranges.length) {
            ch2Ranges[ch2Range]++;
        }

        updateBoundaries(ch1, ch2);

        sampleIndex++;
    }

    const boundaries = {
        ch1Min: ch1Min,
        ch1Max: ch1Max,
        ch2Min: ch2Min,
        ch2Max: ch2Max
    }

    return [sampleIndex, ch1Ranges, ch2Ranges, boundaries];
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

    // calculate avg baseline
    let ch1BaselineSum = 0;
    let ch1BaselineCount = 0;
    
    let ch2BaselineSum = 0;
    let ch2BaselineCount = 0;

    // stats
    let sampleIndex = 0;
    let samplesWritten = 0;

    // ring buffer
    const buffer = new Array(PRE_PEAK_SAMPLES);
    let bufferStart = 0;
    let bufferSize = 0;

    function addToBuffer(sample) {
        const position = (bufferStart + bufferSize) % PRE_PEAK_SAMPLES;
    
        buffer[position] = sample;
    
        if (bufferSize < PRE_PEAK_SAMPLES) {
            bufferSize++;
        } else {
            bufferStart = (bufferStart + 1) % PRE_PEAK_SAMPLES;
        }
    }
    // peak detection
    let inEvent = false;
    
    let peakCh1 = -Infinity;
    let peakCh2 = -Infinity;
    let peakIndex = -1;

    let previousCh1 = null;
    let previousCh2 = null;

    let fallingCount = 0;

    // file management
    const rl = createReader(csvFile);
    //const output = fs.createWriteStream(outputCsv, {encoding: "utf8"});
    const writer = new BinaryWriter(outputBinary);

    // iterate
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
            // event has just started
            if (!inEvent) {
                inEvent = true;
        
                peakCh1 = ch1;
                peakCh2 = ch2;
                peakIndex = sampleIndex;
        
                fallingCount = 0;
            }
        
            // track the highest value seen during the event
            if (ch1 > peakCh1 || ch2 > peakCh2) {
                if (ch1 > peakCh1) {
                    peakCh1 = ch1;
                }
        
                if (ch2 > peakCh2) {
                    peakCh2 = ch2;
                }
        
                peakIndex = sampleIndex;
        
                fallingCount = 0;
            }
        
            // add the sample to the rolling buffer
            addToBuffer([sampleIndex, ch1, ch2]);
        
            // detect whether both channels are moving downward
            const ch1Falling = previousCh1 !== null && ch1 < previousCh1;
            const ch2Falling = previousCh2 !== null && ch2 < previousCh2;
        
            if (ch1Falling || ch2Falling) {
                fallingCount++;
            } else {
                fallingCount = 0;
            }
        
            //peak is considered confirmed after several falling samples
            if (fallingCount >= FALLING_SAMPLES_REQUIRED) {
                //console.log(`Peak around index ${peakIndex}: CH1=${peakCh1}, CH2=${peakCh2}`);
        
                for (let i = 0; i < bufferSize; i++) {
                    // const bufferedSample = buffer[(bufferStart + i) % PRE_PEAK_SAMPLES];
                    // const [index, ch1, ch2] = bufferedSample;

                    const [index, ch1, ch2] = buffer[(bufferStart + i) % PRE_PEAK_SAMPLES];
                    await writer.write(index, ch1, ch2);

                    // await writeSample(bufferedSample, output);
                    samplesWritten++;
                }
        
                bufferStart = 0;
                bufferSize = 0;
        
                // we don't necessarily end the event here.
                // we continue watching until it returns to baseline.
                fallingCount = 0;
            }
        } else {
            //signal is back at baseline
            if (inEvent) {
                inEvent = false;
        
                peakCh1 = -Infinity;
                peakCh2 = -Infinity;
                peakIndex = -1;
                fallingCount = 0;
        
                bufferStart = 0;
                bufferSize = 0;
            }

            //baseline calculation step
            ch1BaselineSum += ch1;
            ch1BaselineCount++;
        
            ch2BaselineSum += ch2;
            ch2BaselineCount++;
        }

        previousCh1 = ch1;
        previousCh2 = ch2;
        sampleIndex++;
    }

    const reduction = 100 * (1 - samplesWritten / sampleIndex);
    console.log(`Samples total: ${sampleIndex}`);
    console.log(`Samples written: ${samplesWritten}`);
    console.log(`Reduction: ${reduction.toFixed(2)}%`);

    const ch1Baseline = ch1BaselineCount > 0 ? Math.round(ch1BaselineSum / ch1BaselineCount) : null;
    const ch2Baseline = ch2BaselineCount > 0 ? Math.round(ch2BaselineSum / ch2BaselineCount) : null;

    console.log("CH1 baseline:", ch1Baseline);
    console.log("CH2 baseline:", ch2Baseline);

    await writer.close();

    return {
        ch1Baseline: ch1Baseline,
        ch2Baseline: ch2Baseline,
        sampleCount: sampleIndex,
        samplesWritten: samplesWritten
    }
}

function time(start) {
    return (Date.now() - start) / 1000;
}

const startTotal = Date.now();
const startFirstPass = Date.now();

const [sampleCount, ch1Ranges, ch2Ranges, boundaries] = await firstPass();

console.log(boundaries);

const elapsedFirstPass = time(startFirstPass);
const startSecondPass = Date.now();

await secondPass(sampleCount, ch1Ranges, ch2Ranges);

const elapsedSecondPass = time(startSecondPass);
const elapsedTotal = time(startTotal);
// console.log("ch1 ranges.........");
// console.table(ch1Ranges);
// console.log("ch2 ranges.........");
// console.table(ch2Ranges);

console.log("Analyzing took: " + elapsedFirstPass + " s");
console.log("Compressing took: " + elapsedSecondPass + " s");
console.log("Total time: " + elapsedTotal + " s");