import { BinaryReader } from "./BinaryReader.js";

// const reader = new BinaryReader("../../data/important-samples.cdat");

function time(start) {
    return (Date.now() - start) / 1000;
}

const startTime = Date.now();

const reader = new BinaryReader("large_test.cdat");

await reader.open();

for await (const [index, ch1, ch2] of reader.records()) {
    console.log(index, ch1, ch2);
}

await reader.close();

console.log("Iterating took " + time(startTime) + " seconds!");