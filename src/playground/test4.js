import { BinaryReader } from "./BinaryReader.js";

const reader = new BinaryReader("large_test.cdat");

await reader.open();

let count = 0;

const start = performance.now();

for await (const [index, ch1, ch2] of reader.records()) {
    count++;
}

const elapsed = performance.now() - start;

console.log(`Records: ${count}`);
console.log(`Time: ${(elapsed / 1000).toFixed(3)} seconds`);

await reader.close();

// null@null-HP-Pavilion-Laptop-14-ce2xxx:~/Desktop/industrial-project/src/playground$ node test4.js
// Records: 6200961
// Time: 1.839 seconds
