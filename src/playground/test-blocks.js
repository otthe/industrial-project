
import { BinaryReader } from "./BinaryReader.js";

const file = "large_test.cdat";

const reader = new BinaryReader(file);
await reader.open();

const blockCount = await reader.getBlockCount();

console.log(`Blocks: ${blockCount}`);


// --------------------------------------------------
// 1. Read one specific block
// --------------------------------------------------

const blockNumber = Math.floor(blockCount / 2);

let start = performance.now();

const block = await reader.readBlock(blockNumber);

let elapsed = performance.now() - start;

console.log("\nSingle block:");
console.log(`Block: ${blockNumber}`);
console.log(`Records: ${block.length}`);
console.log(`Time: ${elapsed.toFixed(3)} ms`);


// --------------------------------------------------
// 2. Read several blocks
// --------------------------------------------------

const numberOfBlocks = Math.min(10, blockCount);

start = performance.now();

for (let i = 0; i < numberOfBlocks; i++) {
    await reader.readBlock(i);
}

elapsed = performance.now() - start;

console.log("\nFirst blocks:");
console.log(`Blocks read: ${numberOfBlocks}`);
console.log(`Total time: ${elapsed.toFixed(3)} ms`);
console.log(
    `Average: ${(elapsed / numberOfBlocks).toFixed(3)} ms/block`
);


// --------------------------------------------------
// 3. Read random blocks
// --------------------------------------------------

const randomBlockCount = Math.min(20, blockCount);
const randomBlocks = [];

for (let i = 0; i < randomBlockCount; i++) {
    randomBlocks.push(
        Math.floor(Math.random() * blockCount)
    );
}

start = performance.now();

for (const blockNumber of randomBlocks) {
    await reader.readBlock(blockNumber);
}

elapsed = performance.now() - start;

console.log("\nRandom blocks:");
console.log(`Blocks read: ${randomBlockCount}`);
console.log(`Total time: ${elapsed.toFixed(3)} ms`);
console.log(
    `Average: ${(elapsed / randomBlockCount).toFixed(3)} ms/block`
);


// --------------------------------------------------
// 4. Test findBlock()
// --------------------------------------------------

const testIndex = 700000;

start = performance.now();

const foundBlock = await reader.findBlock(testIndex);

elapsed = performance.now() - start;

console.log("\nfindBlock():");
console.log(`Index: ${testIndex}`);
console.log(`Found block: ${foundBlock?.number}`);
console.log(`Time: ${elapsed.toFixed(3)} ms`);


await reader.close();


// null@null-HP-Pavilion-Laptop-14-ce2xxx:~/Desktop/industrial-project/src/playground$ node test-blocks.js
// Blocks: 1514

// Single block:
// Block: 757
// Records: 4096
// Time: 3.783 ms

// First blocks:
// Blocks read: 10
// Total time: 7.266 ms
// Average: 0.727 ms/block

// Random blocks:
// Blocks read: 20
// Total time: 5.845 ms
// Average: 0.292 ms/block

// findBlock():
// Index: 700000
// Found block: undefined
// Time: 0.214 ms
