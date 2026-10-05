module file;

import std.stdio : File;

auto createReader(string csvFile)
{
    return File(csvFile, "r").byLine();
}

void writeSample(File output, int[3] sample)
{
    output.writefln("%d,%d,%d", sample[0], sample[1], sample[2]);
}