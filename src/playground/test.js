import fs from "node:fs";

const file = fs.readFileSync(
  "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv",
  "utf8"
);

function getLine(lineNumber) {
  const lines = file.split("\n");
  return lines[lineNumber];
}

console.log(getLine(3267580
));

