import { BinaryReader } from "./BinaryReader.js";

const reader = new BinaryReader("large_test.cdat");

await reader.open();

let count = 0;

const start = performance.now();

for await (const [index, ch1, ch2] of reader.records()) {
    count++;

    // if (index > 700000000) {
    //     console.log(index);
    // }
}

const elapsed = performance.now() - start;

console.log(`Records: ${count}`);
console.log(`Time: ${(elapsed / 1000).toFixed(3)} seconds`);

await reader.close();

// null@null-HP-Pavilion-Laptop-14-ce2xxx:~/Desktop/industrial-project/src/playground$ node test4.js
// Records: 6200961
// Time: 1.839 seconds


// Last indexes: (for csv comparison)
// 766136127n
// 766136128n
// 766136129n
// 766136130n
// 766136131n
// 766136132n
// 766136133n
// 766136134n
// 766136135n
// 766136136n
// 766136137n
// 766136138n
// 766136139n
// 766136140n
// 766136141n
// 766136142n
// 766136143n
// 766136144n
// 766136145n
// 766136146n
// 766136147n
// 766136148n
// 766136149n
// 766136150n
// 766136151n
// 766136152n
// 766136153n
// 766136154n
// 766136155n
// 766136156n
// 766136157n
// 766136158n
// 766136159n
// 766136160n
// 766136161n
// 766136162n
// 766136163n
// 766136164n
// 766136165n
// 766136166n
// 766136167n
// 766136168n
// 766136169n
// 766136170n
