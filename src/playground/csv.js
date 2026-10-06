import fs from "node:fs";
import { once } from "node:events";
import readline from "node:readline";

export function createReader(csvFile) {
    const input = fs.createReadStream(csvFile, {
        encoding: "utf8",
        highWaterMark: 1024 * 1024,
    });

    return readline.createInterface({
        input,
        crlfDelay: Infinity,
    });
}

export async function writeSample(sample, output) {
    const [index, ch1, ch2] = sample;
    const line = `${index},${ch1},${ch2}\n`;
    const ok1 = output.write(line);
  
    if (!ok1) {
      await Promise.all([
        ok1 ? Promise.resolve() : once(output, "drain"),
      ]);
    }
}
