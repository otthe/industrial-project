import fs from "node:fs";
import path from "node:path";
import { ChartJSNodeCanvas } from "chartjs-node-canvas";

const inputFile = "../../data/important-samples.csv";
const outputDir = "./visualizations";

const SAMPLE_RATE = 50000;

// Usage:
// node visualize.js 416000 417000

const startIndex = Number(process.argv[2]);
const endIndex = Number(process.argv[3]);

if (!Number.isFinite(startIndex) || !Number.isFinite(endIndex)) {
    console.error("Usage: node visualize.js <startIndex> <endIndex>");
    process.exit(1);
}

if (startIndex >= endIndex) {
    console.error("startIndex must be smaller than endIndex");
    process.exit(1);
}

const WIDTH = 1600;
const HEIGHT = 800;

const chartCanvas = new ChartJSNodeCanvas({
    width: WIDTH,
    height: HEIGHT,
    backgroundColour: "white",
});

async function loadSamples() {
    const samples = [];

    const stream = fs.createReadStream(inputFile, {
        encoding: "utf8",
    });

    let leftover = "";

    for await (const chunk of stream) {
        leftover += chunk;

        const lines = leftover.split("\n");

        leftover = lines.pop();

        for (const line of lines) {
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
                return samples;
            }

            samples.push({
                index,
                time: index / SAMPLE_RATE,
                ch1: Number(ch1String),
                ch2: Number(ch2String),
            });
        }
    }

    return samples;
}

async function main() {
    console.log(`Reading samples ${startIndex} → ${endIndex}...`);

    const samples = await loadSamples();

    console.log(`Found ${samples.length} samples`);

    if (samples.length === 0) {
        console.error("No samples found in requested range.");
        process.exit(1);
    }

    fs.mkdirSync(outputDir, { recursive: true });

    const configuration = {
        type: "line",

        data: {
            datasets: [
                {
                    label: "Channel 1",
                    data: samples.map(sample => ({
                        x: sample.index,
                        y: sample.ch1,
                    })),
                    borderWidth: 1,
                    pointRadius: 0,
                    tension: 0,
                },

                {
                    label: "Channel 2",
                    data: samples.map(sample => ({
                        x: sample.index,
                        y: sample.ch2,
                    })),
                    borderWidth: 1,
                    pointRadius: 0,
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
                        `Signal ${startIndex}–${endIndex}` +
                        ` (${((endIndex - startIndex) / SAMPLE_RATE).toFixed(4)} s)`,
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
                        text: "Sample index",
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

    const image = await chartCanvas.renderToBuffer(configuration);

    const outputFile = path.join(
        outputDir,
        `signal-${startIndex}-${endIndex}.png`
    );

    fs.writeFileSync(outputFile, image);

    console.log(`Chart written to: ${outputFile}`);
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});