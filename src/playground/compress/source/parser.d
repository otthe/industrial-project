module parser;

import std.string : indexOf;

int parseNumber(const(char)[] text)
{
    if (text.length == 0)
        return -1;

    int value = 0;

    foreach (char c; text)
    {
        if (c < '0' || c > '9')
            return -1;

        value = value * 10 + (c - '0');
    }

    return value;
}

int[2] parseSample(const(char)[] line)
{
    // Remove trailing CR from Windows CRLF line endings.
    if (line.length > 0 && line[$ - 1] == '\r')
        line = line[0 .. $ - 1];

    auto comma = line.indexOf(',');

    if (comma <= 0 || comma == line.length - 1)
        return [-1, -1];

    auto ch1 = parseNumber(line[0 .. comma]);
    auto ch2 = parseNumber(line[comma + 1 .. $]);

    if (ch1 < 0 || ch2 < 0)
        return [-1, -1];

    return [ch1, ch2];
}