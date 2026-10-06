import { BinaryReader } from "./BinaryReader.js";

const file = "large_test.cdat";

const reader = new BinaryReader(file);
await reader.open();

const blockCount = await reader.getBlockCount();
const lastBlockNumber = blockCount - 1;

const start = performance.now();

const lastBlock = await reader.readBlock(lastBlockNumber);

const elapsed = performance.now() - start;

console.log(`Last block: ${lastBlockNumber}`);
console.log(`Records: ${lastBlock.length}`);
console.log(`Time: ${elapsed.toFixed(3)} ms`);
console.log(`First index: ${lastBlock[0][0]}`);
console.log(`Last index: ${lastBlock.at(-1)[0]}`);

await reader.close();

// null@null-HP-Pavilion-Laptop-14-ce2xxx:~/Desktop/industrial-project/src/playground$ node last-block.js
// Last block: 1513
// Records: 3713
// Time: 2.564 ms
// First index: 765906619
// Last index: 766136170


