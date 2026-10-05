module app;

import std.stdio;
// import std.datetime.stopwatch : StopWatch;
import core.stdc.time : clock, CLOCKS_PER_SEC;
import std.algorithm : max;
import std.array : array;
import std.range : iota;

import file;
import parser;

enum RANGE_SIZE = 40;
enum NUM_RANGES = 250;
enum PRE_PEAK_SAMPLES = 500;
enum FALLING_SAMPLES_REQUIRED = 5;

struct RangeInfo
{
    int range;
    int min;
    int max;
    long count;
}

RangeInfo getMostCommonRange(long[] ranges)
{
    int bestRange = 0;
    long bestCount = 0;

    foreach (i, count; ranges)
    {
        if (count > bestCount)
        {
            bestCount = count;
            bestRange = cast(int)i;
        }
    }

    return RangeInfo(
        bestRange,
        bestRange * RANGE_SIZE,
        (bestRange + 1) * RANGE_SIZE - 1,
        bestCount
    );
}

bool isBackground(int value, RangeInfo background)
{
    return value <= background.max;
}


// ============================================================
// FIRST PASS
// ============================================================

struct FirstPassResult
{
    long sampleCount;
    long[] ch1Ranges;
    long[] ch2Ranges;
}

FirstPassResult firstPass(string csvFile)
{
    auto ch1Ranges = new long[NUM_RANGES];
    auto ch2Ranges = new long[NUM_RANGES];

    long sampleIndex = 0;

    auto reader = createReader(csvFile);

    foreach (line; reader)
    {
        if (line.length == 0)
            continue;

        auto sample = parseSample(line);

        if (sample[0] < 0 || sample[1] < 0)
        {
            sampleIndex++;
            continue;
        }

        auto ch1 = sample[0];
        auto ch2 = sample[1];

        auto ch1Range = max(0, ch1 / RANGE_SIZE);
        auto ch2Range = max(0, ch2 / RANGE_SIZE);

        // Prevent array overflow.
        if (ch1Range < ch1Ranges.length)
            ch1Ranges[ch1Range]++;

        if (ch2Range < ch2Ranges.length)
            ch2Ranges[ch2Range]++;

        sampleIndex++;
    }

    return FirstPassResult(
        sampleIndex,
        ch1Ranges,
        ch2Ranges
    );
}


// ============================================================
// SECOND PASS
// ============================================================

void secondPass(
    string csvFile,
    long sampleCount,
    long[] ch1Ranges,
    long[] ch2Ranges,
    string outputCsv
)
{
    auto ch1Background = getMostCommonRange(ch1Ranges);
    auto ch2Background = getMostCommonRange(ch2Ranges);

    writeln(
        "CH1 background: ",
        ch1Background.min,
        " - ",
        ch1Background.max,
        " (",
        ch1Background.count,
        " samples)"
    );

    writeln(
        "CH2 background: ",
        ch2Background.min,
        " - ",
        ch2Background.max,
        " (",
        ch2Background.count,
        " samples)"
    );

    // --------------------------------------------------------
    // Baseline statistics
    // --------------------------------------------------------

    long ch1BaselineSum = 0;
    long ch1BaselineCount = 0;

    long ch2BaselineSum = 0;
    long ch2BaselineCount = 0;

    // --------------------------------------------------------
    // General statistics
    // --------------------------------------------------------

    long sampleIndex = 0;
    long samplesWritten = 0;

    // --------------------------------------------------------
    // Ring buffer
    // --------------------------------------------------------

    int[3][] buffer = new int[3][PRE_PEAK_SAMPLES];

    size_t bufferStart = 0;
    size_t bufferSize = 0;

    void addToBuffer(int[3] sample)
    {
        auto position =
            (bufferStart + bufferSize) % PRE_PEAK_SAMPLES;

        buffer[position] = sample;

        if (bufferSize < PRE_PEAK_SAMPLES)
        {
            bufferSize++;
        }
        else
        {
            bufferStart =
                (bufferStart + 1) % PRE_PEAK_SAMPLES;
        }
    }

    // --------------------------------------------------------
    // Peak detection
    // --------------------------------------------------------

    bool inEvent = false;

    int peakCh1 = int.min;
    int peakCh2 = int.min;

    long peakIndex = -1;

    int previousCh1 = -1;
    int previousCh2 = -1;

    int fallingCount = 0;

    // --------------------------------------------------------
    // Files
    // --------------------------------------------------------

    auto reader = createReader(csvFile);
    auto output = File(outputCsv, "w");

    // --------------------------------------------------------
    // Main second pass
    // --------------------------------------------------------

    foreach (line; reader)
    {
        if (line.length == 0)
            continue;

        auto sample = parseSample(line);

        if (sample[0] < 0 || sample[1] < 0)
        {
            sampleIndex++;
            continue;
        }

        auto ch1 = sample[0];
        auto ch2 = sample[1];

        bool ch1Interesting =
            !isBackground(ch1, ch1Background);

        bool ch2Interesting =
            !isBackground(ch2, ch2Background);

        bool important =
            ch1Interesting || ch2Interesting;


        if (important)
        {
            // ------------------------------------------------
            // Event has just started
            // ------------------------------------------------

            if (!inEvent)
            {
                inEvent = true;

                peakCh1 = ch1;
                peakCh2 = ch2;

                peakIndex = sampleIndex;

                fallingCount = 0;
            }


            // ------------------------------------------------
            // Track highest value seen during event
            // ------------------------------------------------

            if (ch1 > peakCh1 || ch2 > peakCh2)
            {
                if (ch1 > peakCh1)
                    peakCh1 = ch1;

                if (ch2 > peakCh2)
                    peakCh2 = ch2;

                peakIndex = sampleIndex;

                fallingCount = 0;
            }


            // ------------------------------------------------
            // Add sample to rolling buffer
            // ------------------------------------------------

            int[3] bufferedSample = [
                cast(int)sampleIndex,
                ch1,
                ch2
            ];

            addToBuffer(bufferedSample);


            // ------------------------------------------------
            // Detect downward movement
            // ------------------------------------------------

            bool ch1Falling =
                previousCh1 >= 0 &&
                ch1 < previousCh1;

            bool ch2Falling =
                previousCh2 >= 0 &&
                ch2 < previousCh2;

            if (ch1Falling || ch2Falling)
            {
                fallingCount++;
            }
            else
            {
                fallingCount = 0;
            }


            // ------------------------------------------------
            // Peak confirmed
            // ------------------------------------------------

            if (fallingCount >= FALLING_SAMPLES_REQUIRED)
            {
                /*
                    Peak around index:
                    peakIndex

                    CH1:
                    peakCh1

                    CH2:
                    peakCh2
                */

                for (size_t i = 0; i < bufferSize; i++)
                {
                    auto position =
                        (bufferStart + i) %
                        PRE_PEAK_SAMPLES;

                    writeSample(
                        output,
                        buffer[position]
                    );

                    samplesWritten++;
                }

                bufferStart = 0;
                bufferSize = 0;

                // Continue watching until signal
                // returns to baseline.
                fallingCount = 0;
            }
        }
        else
        {
            // ------------------------------------------------
            // Signal returned to baseline
            // ------------------------------------------------

            if (inEvent)
            {
                inEvent = false;

                peakCh1 = int.min;
                peakCh2 = int.min;

                peakIndex = -1;

                fallingCount = 0;

                bufferStart = 0;
                bufferSize = 0;
            }


            // ------------------------------------------------
            // Baseline calculation
            // ------------------------------------------------

            ch1BaselineSum += ch1;
            ch1BaselineCount++;

            ch2BaselineSum += ch2;
            ch2BaselineCount++;
        }

        previousCh1 = ch1;
        previousCh2 = ch2;

        sampleIndex++;
    }

    // --------------------------------------------------------
    // Statistics
    // --------------------------------------------------------

    double reduction =
        100.0 * (1.0 - cast(double)samplesWritten /
                  cast(double)sampleIndex);

    writeln("Samples total:   ", sampleIndex);
    writeln("Samples written: ", samplesWritten);
    writefln("Reduction:       %.2f%%", reduction);

    auto ch1Baseline =
        ch1BaselineCount > 0
        ? cast(int)(ch1BaselineSum / ch1BaselineCount)
        : 0;

    auto ch2Baseline =
        ch2BaselineCount > 0
        ? cast(int)(ch2BaselineSum / ch2BaselineCount)
        : 0;

    writeln("CH1 baseline: ", ch1Baseline);
    writeln("CH2 baseline: ", ch2Baseline);
}


// ============================================================
// MAIN
// ============================================================

void main()
{
    // Change these paths to match your machine.

    // string csvFile =
    //     "../../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";

    string csvFile = "../../../data/1. LONG_suction_HIGH_CONC_4ml_(and_3_times_resuction).csv";

    string outputCsv =
        "../../../data/important-samples.csv";


    auto totalStart = clock();

    auto firstStart = clock();

    auto result = firstPass(csvFile);

    auto firstEnd = clock();

    auto secondStart = clock();

    secondPass(
        csvFile,
        result.sampleCount,
        result.ch1Ranges,
        result.ch2Ranges,
        outputCsv
    );

    auto secondEnd = clock();

    auto totalEnd = clock();

    double elapsedFirstPass =
        cast(double)(firstEnd - firstStart) / CLOCKS_PER_SEC;

    double elapsedSecondPass =
        cast(double)(secondEnd - secondStart) / CLOCKS_PER_SEC;

    double elapsedTotal =
        cast(double)(totalEnd - totalStart) / CLOCKS_PER_SEC;


    writeln(
        "Analyzing took: ",
        elapsedFirstPass,
        " s"
    );

    writeln(
        "Compressing took: ",
        elapsedSecondPass,
        " s"
    );

    writeln(
        "Total time: ",
        elapsedTotal,
        " s"
    );
}