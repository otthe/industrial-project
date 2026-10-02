function processLines(text, remainder, onLine) {
    let start = 0;

    if (remainder) {
        const newline = text.indexOf("\n");

        if (newline === -1) {
            return remainder + text;
        }

        onLine(remainder + text.slice(0, newline));
        start = newline + 1;
        remainder = "";
    }

    while(true) {
        const newline = text.indexOf("\n", start);
        if (newline === -1) {
            break;
        }

        onLine(text.slice(start, newline));
        start = newline + 1;
    }

    return text.slice(start);
}

function parseSample(line) {
    if (line.length === 0) {
        return null;
    }

    if (line.charCodeAt(0) === 13) {
        return null;
    }

    let end = line.length;

    if (line.charCodeAt(end - 1) === 13) {
        end--;
    }

    if (end === 0) {
        return null;
    }

    const comma = line.indexOf(",");
    if (comma === -1 || comma >= end) {
        return null;
    }

    const ch1 = Number(line.slice(0, comma));
    const ch2 = Number(line.slice(comma + 1, end));

    if (!Number.isInteger(ch1) || !Number.isInteger(ch2)) {
        return null;
    }

    return [ch1, ch2];
}

const text = "23423,3453\n345,34534\n567,34534\n\n";
let sampleCount = 0;

const startTime = performance.now();

const result = processLines(text, "", (line) => {
    if (line.trim().length > 0) {
        sampleCount++;
        console.log(line);
        console.log(line.length);
    }
});

const endTime = performance.now()

console.log(result);
console.log("SAMPLE COUNT: " + sampleCount);

console.log(`Call to doSomething took ${endTime - startTime} milliseconds`);
