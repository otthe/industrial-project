import { stat } from "node:fs/promises";
import path from "node:path";
import { traverse } from "./detect-algorithm.js";

function printUsage() {
    console.error("Usage: npm run convert -- <input.csv> [output.cdat]");
}

async function main() {
    const args = process.argv.slice(2);
    if (args.length < 1 || args.length > 2) {
        printUsage();
        process.exitCode = 1;
        return;
    }

    const inputPath = path.resolve(args[0]);
    if (path.extname(inputPath).toLowerCase() !== ".csv") {
        throw new Error("Input file must have a .csv extension");
    }

    const inputInfo = await stat(inputPath);
    if (!inputInfo.isFile()) {
        throw new Error(`Input is not a file: ${inputPath}`);
    }

    const outputPath = args[1]
        ? path.resolve(args[1])
        : path.join(
            path.dirname(inputPath),
            `${path.basename(inputPath, path.extname(inputPath))}.cdat`,
        );

    if (inputPath === outputPath) {
        throw new Error("Input and output paths must be different");
    }

    console.log(`Converting ${inputPath}`);
    console.log(`Writing ${outputPath}`);

    const stats = await traverse(inputPath, outputPath);

    console.log(
        `Done: ${stats.sampleIndex} input samples, ` +
        `${stats.written} encoded points, ${stats.eventCount} events`,
    );
}

main().catch((error) => {
    console.error(`Conversion failed: ${error.message}`);
    process.exitCode = 1;
});
