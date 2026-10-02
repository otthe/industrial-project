export function processLines(text, remainder, onLine) {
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

// todo: on the new format, this also has to support the indexing
export function parseSample(line) {
    // Remove trailing \r from Windows \r\n line endings
    if (line.charCodeAt(line.length - 1) === 13) {
        line = line.slice(0, -1);
    }

    const comma = line.indexOf(",");

    if (comma <= 0 || comma === line.length - 1) {
        return null;
    }

    let ch1 = 0;

    // CHARCODE -> CHAR
    // 48 = 0 
    // 57 = 9

    for (let i = 0; i < comma; i++) {
        const code = line.charCodeAt(i);

        if (code < 48 || code > 57) {
            return null;
        }

        ch1 = ch1 * 10 + (code - 48);
    }

    let ch2 = 0;

    for (let i = comma + 1; i < line.length; i++) {
        const code = line.charCodeAt(i);

        if (code < 48 || code > 57) {
            console.log("null line: " + line);
            return null;
        }

        ch2 = ch2 * 10 + (code - 48);
    }

    return [ch1, ch2];
}