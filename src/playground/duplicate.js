import { createReader } from "./file.js";

const outputCsv = "../../data/important-samples.csv";

async function checkDuplicates() {
    const seen = new Set();

    let lineNumber = 0;
    let duplicateCount = 0;

    const rl = createReader(outputCsv);

    for await (const line of rl) {
        lineNumber++;

        if (line.length === 0) continue;

        const [indexString] = line.trim().split(",");
        const index = Number(indexString);

        if (seen.has(index)) {
            duplicateCount++;

            console.log(
                `Duplicate index: ${index} (line ${lineNumber})`
            );
        } else {
            seen.add(index);
        }
    }

    console.log("");
    console.log(`Duplicate rows: ${duplicateCount}`);
    console.log(`Unique indexes: ${seen.size}`);
}

checkDuplicates().catch(console.error);