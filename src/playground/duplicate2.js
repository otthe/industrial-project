import { BinaryReader } from "./BinaryReader.js";

async function testDuplicateIndexes() {
  const reader = new BinaryReader("small_test.cdat");

  await reader.open();

  const indexes = new Set();
  let count = 0;
  let duplicates = 0;

  const start = performance.now();

  try {
    for await (const [index, ch1, ch2] of reader.records()) {
      count++;

      if (indexes.has(index)) {
        duplicates++;

        console.log(`Duplicate index found: ${index}`);
      } else {
        indexes.add(index);
      }
    }
  } finally {
    await reader.close();
  }

  const elapsed = performance.now() - start;

  console.log(`Records: ${count}`);
  console.log(`Unique indexes: ${indexes.size}`);
  console.log(`Duplicates: ${duplicates}`);
  console.log(`Time: ${(elapsed / 1000).toFixed(3)} seconds`);

  return duplicates === 0;
}

const noDuplicates = await testDuplicateIndexes();

console.log(
  noDuplicates
    ? "✓ No duplicate indexes found."
    : "✗ Duplicate indexes found!"
);