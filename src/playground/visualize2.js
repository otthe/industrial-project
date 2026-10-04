import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { ChartJSNodeCanvas } from "chartjs-node-canvas";

// const rawFile =
//     "/home/null/Desktop/industrial-project/data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";

const rawFile = "/home/null/Desktop/industrial-project/data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

const reducedFile =
    "../../data/important-samples.csv";

const outputDir = "./visualizations";

const SAMPLE_RATE = 50000;

// Usage:
// node visualize.js 416000 417000

const startIndex = Number(process.argv[2]);
const endIndex = Number(process.argv[3]);

if (!Number.isFinite(startIndex) || !Number.isFinite(endIndex)) {
    console.error(
        "Usage: node visualize.js <startIndex> <endIndex>"
    );
    process.exit(1);
}

if (startIndex >= endIndex) {
    console.error("startIndex must be smaller than endIndex");
    process.exit(1);
}

const WIDTH = 20000; //1600
const HEIGHT = 300; //900

const chartCanvas = new ChartJSNodeCanvas({
    width: WIDTH,
    height: HEIGHT,
    backgroundColour: "white",
});


// ---------------------------------------------------------
// Read raw data
// ---------------------------------------------------------

async function loadRawSamples() {
    const samples = [];

    const stream = fs.createReadStream(rawFile, {
        encoding: "utf8",
    });

    const rl = readline.createInterface({
        input: stream,
        crlfDelay: Infinity,
    });

    let sampleIndex = 0;

    for await (const line of rl) {

        if (line.length === 0) {
            continue;
        }

        // We are before the requested range.
        if (sampleIndex < startIndex) {
            sampleIndex++;
            continue;
        }

        // We passed the requested range.
        if (sampleIndex > endIndex) {
            break;
        }

        const [ch1String, ch2String] = line.trim().split(",");

        const ch1 = Number(ch1String);
        const ch2 = Number(ch2String);

        samples.push({
            index: sampleIndex,
            ch1,
            ch2,
        });

        sampleIndex++;
    }

    return samples;
}


// ---------------------------------------------------------
// Read reduced data
// ---------------------------------------------------------

async function loadReducedSamples() {
    const samples = [];

    const stream = fs.createReadStream(reducedFile, {
        encoding: "utf8",
    });

    const rl = readline.createInterface({
        input: stream,
        crlfDelay: Infinity,
    });

    for await (const line of rl) {

        if (line.length === 0) {
            continue;
        }

        const [indexString, ch1String, ch2String] =
            line.trim().split(",");

        const index = Number(indexString);

        if (index < startIndex) {
            continue;
        }

        if (index > endIndex) {
            break;
        }

        samples.push({
            index,
            ch1: Number(ch1String),
            ch2: Number(ch2String),
        });
    }

    return samples;
}


// ---------------------------------------------------------
// Main
// ---------------------------------------------------------

async function main() {

    console.log(
        `Comparing samples ${startIndex} → ${endIndex}`
    );

    console.log("Reading raw data...");

    const rawSamples = await loadRawSamples();

    console.log(
        `Raw samples: ${rawSamples.length}`
    );

    console.log("Reading reduced data...");

    const reducedSamples = await loadReducedSamples();

    console.log(
        `Reduced samples: ${reducedSamples.length}`
    );

    if (rawSamples.length === 0) {
        console.error("No raw samples found.");
        process.exit(1);
    }

    if (reducedSamples.length === 0) {
        console.error("No reduced samples found.");
        process.exit(1);
    }


    // -----------------------------------------------------
    // Create lookup table for reduced samples
    // -----------------------------------------------------

    const reducedByIndex = new Map();

    for (const sample of reducedSamples) {
        reducedByIndex.set(sample.index, sample);
    }


    // -----------------------------------------------------
    // Build datasets
    // -----------------------------------------------------

    const rawCh1 = [];
    const rawCh2 = [];

    const reducedCh1 = [];
    const reducedCh2 = [];

    for (const sample of rawSamples) {

        rawCh1.push({
            x: sample.index,
            y: sample.ch1,
        });

        rawCh2.push({
            x: sample.index,
            y: sample.ch2,
        });

        const reduced = reducedByIndex.get(sample.index);

        if (reduced) {

            reducedCh1.push({
                x: reduced.index,
                y: reduced.ch1,
            });

            reducedCh2.push({
                x: reduced.index,
                y: reduced.ch2,
            });
        }
    }


    // -----------------------------------------------------
    // Chart
    // -----------------------------------------------------

    const duration =
        (endIndex - startIndex) / SAMPLE_RATE;

    const configuration = {

        type: "line",

        data: {

            datasets: [

                // RAW CH1
                {
                    label: "Raw CH1",

                    data: rawCh1,

                    borderWidth: 1,

                    pointRadius: 0,

                    tension: 0,
                },

                // REDUCED CH1
                {
                    label: "Reduced CH1",

                    data: reducedCh1,

                    borderWidth: 3,

                    pointRadius: 2,

                    showLine: true,

                    tension: 0,
                },

                // RAW CH2
                {
                    label: "Raw CH2",

                    data: rawCh2,

                    borderWidth: 1,

                    pointRadius: 0,

                    tension: 0,
                },

                // REDUCED CH2
                {
                    label: "Reduced CH2",

                    data: reducedCh2,

                    borderWidth: 3,

                    pointRadius: 2,

                    showLine: true,

                    tension: 0,
                },
            ],
        },

        options: {

            responsive: false,

            parsing: false,

            plugins: {

                title: {
                    display: true,

                    text:
                        `Raw vs reduced signal ` +
                        `${startIndex}–${endIndex}` +
                        ` (${duration.toFixed(4)} s)`,

                    font: {
                        size: 20,
                    },
                },

                legend: {
                    display: true,
                },
            },

            scales: {

                x: {

                    type: "linear",

                    title: {
                        display: true,
                        text: "Original sample index",
                    },
                },

                y: {

                    title: {
                        display: true,
                        text: "Signal value",
                    },
                },
            },
        },
    };


    // -----------------------------------------------------
    // Write PNG
    // -----------------------------------------------------

    fs.mkdirSync(outputDir, {
        recursive: true,
    });

    const image =
        await chartCanvas.renderToBuffer(configuration);

    const outputFile = path.join(
        outputDir,
        `comparison-${startIndex}-${endIndex}.png`
    );

    fs.writeFileSync(outputFile, image);

    console.log("");
    console.log("Chart created:");
    console.log(outputFile);

    console.log("");
    console.log(
        `Raw samples:     ${rawSamples.length}`
    );

    console.log(
        `Reduced samples: ${reducedSamples.length}`
    );

    const reduction =
        100 *
        (1 - reducedSamples.length / rawSamples.length);

    console.log(
        `Local reduction: ${reduction.toFixed(2)}%`
    );
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});