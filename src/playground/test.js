import fs from "node:fs";

const file = fs.readFileSync(
  "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv",
  "utf8"
);

function getLine(lineNumber) {
  const lines = file.split("\n");
  return lines[lineNumber];
}

const index = 2838415;
const before = 15;
const after = 15;

console.log("------------- BEFORE ------------");
for (let i = index - before; i < index; i++) {
    console.log(`INDEX (${i}) -> ${getLine(i)}`);
}

console.log("------------- CURRENT ------------");
console.log(`INDEX (${index}) -> ${getLine(index)}`);

console.log("------------- AFTER ------------");
for (let i = index; i < index + after; i++) {
    console.log(`INDEX (${i}) -> ${getLine(i)}`);
}

//console.log(getLine(2983298));

