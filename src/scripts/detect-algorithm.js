import { parseSample } from "./string.js";
import { createReader } from "./csv.js";
import { BinaryWriter } from "./BinaryWriter.js";

const SAMPLE_RATE = 50000; // Hz
const ms = (t) => Math.max(1, Math.round((t * SAMPLE_RATE) / 1000));

const CFG = {
    NUM_RANGES: 100,
    RANGE_SIZE: 100,

    INIT_SAMPLES: ms(200), //200      // background warm-up
    BASELINE_ALPHA: 0.0004,     // ~50 ms time constant: slow, so spikes can't be absorbed
    NOISE_ALPHA: 0.001,

    SMOOTH_WINDOW: 5,           // moving average, used for slow/wide rises

    // Event start: raw sample OR smoothed signal above baseline
    RAW_START_MIN: 12,
    RAW_START_K: 6,             // * noise  -> catches 1-3 sample spikes
    START_MIN: 8,
    START_K: 2.5,               // * noise  -> catches slow, wide rises

    // Event stays open while smoothed signal is above this (hysteresis)
    END_MIN: 4,
    END_K: 1.5,

    PRE_SAMPLES: ms(4),         // lookback flushed at event start; also the learning delay
    POST_KEEP: ms(2),           // tail kept after signal goes quiet
    QUIET_SAMPLES: ms(4),       // quiet time needed to close the event

    // Delta compression inside an event
    DELTA_MIN: 4, //2
    DELTA_K: 3, //1.5
    MAX_GAP: ms(1) //0.4
};

/** Fixed-size ring buffer. */
class Ring {
    constructor(n) {
        this.n = n;
        this.buf = new Array(n);
        this.start = 0;
        this.len = 0;
    }
    get full() {
        return this.len === this.n;
    }
    oldest() {
        return this.buf[this.start];
    }
    push(x) {
        if (this.len < this.n) {
            this.buf[(this.start + this.len) % this.n] = x;
            this.len++;
        } else {
            this.buf[this.start] = x;
            this.start = (this.start + 1) % this.n;
        }
    }
    toArray() {
        const out = [];
        for (let k = 0; k < this.len; k++) out.push(this.buf[(this.start + k) % this.n]);
        return out;
    }
    clear() {
        this.start = 0;
        this.len = 0;
    }
}

class MovingAvg {
    constructor(n) {
        this.ring = new Ring(n);
        this.sum = 0;
    }
    push(x) {
        if (this.ring.full) this.sum -= this.ring.oldest();
        this.ring.push(x);
        this.sum += x;
        return this.sum / this.ring.len;
    }
}

export async function traverse(csvFile, outputBinary) {
    const rl = createReader(csvFile);

    // const writer = new BinaryWriter(outputBinary);
    // const writer = new BinaryWriter(outputBinary, {
    //     onBlock: async (buf, meta) => ws.send(buf)   // or SSE, IPC, etc.
    // });

    // todo: onBlock callback is called when data block is ready
    const writer = new BinaryWriter(outputBinary, {
        onBlock: async (buf, meta) => null
    });

    const ch1Ranges = Array(CFG.NUM_RANGES).fill(0);
    const ch2Ranges = Array(CFG.NUM_RANGES).fill(0);

    let ch1Min = Infinity, ch1Max = -Infinity;
    let ch2Min = Infinity, ch2Max = -Infinity;

    let base1 = 0, base2 = 0;
    let noise1 = 1, noise2 = 1;

    const avg1 = new MovingAvg(CFG.SMOOTH_WINDOW);
    const avg2 = new MovingAvg(CFG.SMOOTH_WINDOW);

    const preBuffer = new Ring(CFG.PRE_SAMPLES);
    let pending = [];

    let inEvent = false;
    let sinceActive = 0;
    let lastWritten = null;
    let sampleIndex = 0;
    let eventCount = 0;
    let written = 0;

    const rawStartThr = (n) => Math.max(CFG.RAW_START_MIN, n * CFG.RAW_START_K);
    const startThr = (n) => Math.max(CFG.START_MIN, n * CFG.START_K);
    const endThr = (n) => Math.max(CFG.END_MIN, n * CFG.END_K);

    // robust = true: outliers can't inflate the noise estimate
    function learnBackground(ch1, ch2, alpha, noiseAlpha, robust) {
        base1 += alpha * (ch1 - base1);
        base2 += alpha * (ch2 - base2);

        let dev1 = Math.abs(ch1 - base1);
        let dev2 = Math.abs(ch2 - base2);

        if (robust) {
            dev1 = Math.min(dev1, noise1 * 4 + 1);
            dev2 = Math.min(dev2, noise2 * 4 + 1);
        }

        noise1 += noiseAlpha * (dev1 - noise1);
        noise2 += noiseAlpha * (dev2 - noise2);
    }

    async function emit(s, force = false) {
        if (!force && lastWritten !== null) {
            const t1 = Math.max(CFG.DELTA_MIN, noise1 * CFG.DELTA_K);
            const t2 = Math.max(CFG.DELTA_MIN, noise2 * CFG.DELTA_K);

            const changed =
                Math.abs(s.ch1 - lastWritten.ch1) >= t1 ||
                Math.abs(s.ch2 - lastWritten.ch2) >= t2 ||
                s.i - lastWritten.i >= CFG.MAX_GAP;

            if (!changed) return;
        }

        await writer.write(s.i, s.ch1, s.ch2);
        lastWritten = s;
        written++;
    }

    for await (const line of rl) {
        if (line.length === 0) continue;

        const sample = parseSample(line);

        // if (sample === null) continue;
        // avoid off-by-one while indexing
        if (sample === null) {
            sampleIndex++;
            continue;
        }

        const [ch1, ch2] = sample;
        const s = { i: sampleIndex, ch1, ch2 };

        const r1 = Math.max(0, Math.floor(ch1 / CFG.RANGE_SIZE));
        const r2 = Math.max(0, Math.floor(ch2 / CFG.RANGE_SIZE));
        if (r1 < ch1Ranges.length) ch1Ranges[r1]++;
        if (r2 < ch2Ranges.length) ch2Ranges[r2]++;
        if (ch1 < ch1Min) ch1Min = ch1;
        if (ch1 > ch1Max) ch1Max = ch1;
        if (ch2 < ch2Min) ch2Min = ch2;
        if (ch2 > ch2Max) ch2Max = ch2;

        const sm1 = avg1.push(ch1);
        const sm2 = avg2.push(ch2);

        /* ---------- INIT ---------- */
        if (sampleIndex < CFG.INIT_SAMPLES) {
            if (sampleIndex === 0) {
                base1 = ch1;
                base2 = ch2;
                noise1 = 1;
                noise2 = 1;
            } else {
                const a = Math.max(1 / (sampleIndex + 1), CFG.BASELINE_ALPHA);
                learnBackground(ch1, ch2, a, a, false);
            }
            preBuffer.push(s);
            sampleIndex++;
            continue;
        }

        if (!inEvent) {
            const start =
                ch1 - base1 > rawStartThr(noise1) ||
                ch2 - base2 > rawStartThr(noise2) ||
                sm1 - base1 > startThr(noise1) ||
                sm2 - base2 > startThr(noise2);

            if (start) {
                inEvent = true;
                sinceActive = 0;
                lastWritten = null;
                eventCount++;

                // Flush lookback: recovers the beginning of the rise.
                preBuffer.push(s);
                const lookback = preBuffer.toArray();
                for (let k = 0; k < lookback.length; k++) {
                    await emit(lookback[k], k === 0);
                }
                preBuffer.clear();
            } else {
                // Learn only from samples older than the lookback window,
                // so a rise that is about to trigger is never absorbed.
                if (preBuffer.full) {
                    const old = preBuffer.oldest();
                    learnBackground(old.ch1, old.ch2, CFG.BASELINE_ALPHA, CFG.NOISE_ALPHA, true);
                }
                preBuffer.push(s);
            }
        } else {
            // Baseline/noise are frozen while an event is open.
            const active =
                sm1 - base1 > endThr(noise1) ||
                sm2 - base2 > endThr(noise2) ||
                ch1 - base1 > rawStartThr(noise1) ||
                ch2 - base2 > rawStartThr(noise2);

            if (active) {
                sinceActive = 0;
                for (const p of pending) await emit(p);
                pending = [];
                await emit(s);
            } else {
                sinceActive++;

                if (sinceActive <= CFG.POST_KEEP) {
                    await emit(s);
                } else {
                    pending.push(s);
                }

                if (sinceActive >= CFG.QUIET_SAMPLES) {
                    pending = [];
                    inEvent = false;
                    lastWritten = null;
                    preBuffer.clear();
                }
            }
        }

        sampleIndex++;
    }

    return {
        sampleIndex,
        written,
        eventCount,
        ch1Ranges,
        ch2Ranges,
        ch1Min,
        ch1Max,
        ch2Min,
        ch2Max,
        base1,
        base2,
        noise1,
        noise2
    };
}

// ---------------------------------------
// USAGE:
// ---------------------------------------

// const csvFile = "../../data/5. suction_HIGH_CONC_1ml_and_no_resuction.csv";
// // const csvFile = "../../data/2. suction_HIGH_CONC_4ml_(and_2_times_resuction).csv";
// const outputBinary = "new_algo.cdat";

// const stats = await traverse(csvFile, outputBinary);
// console.log(
//     `samples: ${stats.sampleIndex}, written: ${stats.written}, events: ${stats.eventCount}`,
//     `\nbaseline: ${stats.base1.toFixed(1)} ${stats.base2.toFixed(1)}`,
//     `noise: ${stats.noise1.toFixed(2)} ${stats.noise2.toFixed(2)}`
// );
