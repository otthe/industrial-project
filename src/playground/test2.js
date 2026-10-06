import { BinaryReader } from "./BinaryReader.js";

const reader = new BinaryReader(
    "/home/null/Desktop/industrial-project/src/playground/test.cdat"
);

await reader.open();

const count = await reader.getBlockCount();

console.log("Blocks:", count);

const blockInfo = await reader.getBlockInfo(77);

console.log(blockInfo);

const records = await reader.readBlock(77);

console.log(records);

await reader.close();