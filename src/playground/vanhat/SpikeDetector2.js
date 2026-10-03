export class SpikeDetector {
    constructor({
        baselineAlpha = 0.002,
        noiseAlpha = 0.01,

        // Number of noise standard deviations required.
        startZ = 5,
        endZ = 2.5,

        // Absolute minimum deviation. Useful when noise estimation
        // temporarily becomes too small.
        minDeviation = 10,

        // Persistence requirements.
        minSpikeSamples = 3,
        minNormalSamples = 3,

        // Maximum number of samples used while waiting for confirmation.
        maxCandidateSamples = 20,

        // How much the baseline is allowed to move while in a spike.
        // Smaller = less likely that a spike gets absorbed into baseline.
        spikeBaselineAlpha = 0.0001,

        // Sensor combination.
        //
        // "either"   -> either sensor can trigger
        // "both"     -> both sensors must trigger
        // "weighted" -> combined evidence from both sensors
        mode = "weighted",

        // Relative importance of sensor 1 / sensor 2.
        sensor1Weight = 1,
        sensor2Weight = 1,
    } = {}) {
        this.baselineAlpha = baselineAlpha;
        this.noiseAlpha = noiseAlpha;

        this.startZ = startZ;
        this.endZ = endZ;

        this.minDeviation = minDeviation;

        this.minSpikeSamples = minSpikeSamples;
        this.minNormalSamples = minNormalSamples;

        this.maxCandidateSamples = maxCandidateSamples;

        this.spikeBaselineAlpha = spikeBaselineAlpha;

        this.mode = mode;
        this.sensor1Weight = sensor1Weight;
        this.sensor2Weight = sensor2Weight;

        this.initialized = false;

        this.baseline1 = 0;
        this.baseline2 = 0;

        this.noise1 = 1;
        this.noise2 = 1;

        this.state = "normal";

        this.candidateCount = 0;
        this.normalCount = 0;
        this.spikeCount = 0;

        this.sampleIndex = 0;

        this.last = null;
    }

    process(ch1, ch2) {
        this.sampleIndex++;

        if (!Number.isFinite(ch1) || !Number.isFinite(ch2)) {
            return "normal";
        }

        // ------------------------------------------------------------
        // First sample initializes the background.
        // ------------------------------------------------------------
        if (!this.initialized) {
            this.baseline1 = ch1;
            this.baseline2 = ch2;

            this.noise1 = 1;
            this.noise2 = 1;

            this.initialized = true;

            this.last = {
                ch1,
                ch2,
                baseline1: this.baseline1,
                baseline2: this.baseline2,
                deviation1: 0,
                deviation2: 0,
                z1: 0,
                z2: 0,
                score: 0,
                state: this.state,
            };

            return "normal";
        }

        // ------------------------------------------------------------
        // Deviation from current background.
        // ------------------------------------------------------------
        const deviation1 = Math.abs(ch1 - this.baseline1);
        const deviation2 = Math.abs(ch2 - this.baseline2);

        // ------------------------------------------------------------
        // Update noise estimate.
        //
        // We estimate noise using absolute deviation from baseline.
        // EWMAs are used so that the detector adapts to changing noise.
        //
        // During a spike, don't let the spike inflate the noise estimate.
        // ------------------------------------------------------------
        if (this.state !== "spike") {
            this.noise1 =
                this.noise1 +
                this.noiseAlpha * (deviation1 - this.noise1);

            this.noise2 =
                this.noise2 +
                this.noiseAlpha * (deviation2 - this.noise2);
        }

        // Prevent division by a tiny noise estimate.
        const noise1 = Math.max(this.noise1, 1);
        const noise2 = Math.max(this.noise2, 1);

        const z1 = deviation1 / noise1;
        const z2 = deviation2 / noise2;

        // ------------------------------------------------------------
        // Determine whether the signal looks abnormal.
        // ------------------------------------------------------------
        const active1 =
            deviation1 >= this.minDeviation &&
            z1 >= this.startZ;

        const active2 =
            deviation2 >= this.minDeviation &&
            z2 >= this.startZ;

        const ending1 =
            deviation1 < this.minDeviation ||
            z1 < this.endZ;

        const ending2 =
            deviation2 < this.minDeviation ||
            z2 < this.endZ;

        // Combined score.
        const totalWeight =
            this.sensor1Weight + this.sensor2Weight;

        const score =
            (
                z1 * this.sensor1Weight +
                z2 * this.sensor2Weight
            ) / totalWeight;

        let active;

        switch (this.mode) {
            case "either":
                active = active1 || active2;
                break;

            case "both":
                active = active1 && active2;
                break;

            case "weighted":
            default:
                active =
                    score >= this.startZ &&
                    (
                        active1 ||
                        active2
                    );
                break;
        }

        const ending =
            ending1 &&
            ending2;

        // ------------------------------------------------------------
        // Update baseline.
        //
        // When normal, background follows slowly.
        //
        // During a spike, background barely moves so the spike
        // doesn't become the new background.
        // ------------------------------------------------------------
        const baselineAlpha =
            this.state === "spike"
                ? this.spikeBaselineAlpha
                : this.baselineAlpha;

        this.baseline1 +=
            baselineAlpha * (ch1 - this.baseline1);

        this.baseline2 +=
            baselineAlpha * (ch2 - this.baseline2);

        // ------------------------------------------------------------
        // STATE MACHINE
        // ------------------------------------------------------------

        if (this.state === "normal") {
            if (active) {
                this.state = "candidate";
                this.candidateCount = 1;
                this.normalCount = 0;

                this.updateLast(
                    ch1,
                    ch2,
                    deviation1,
                    deviation2,
                    z1,
                    z2,
                    score
                );

                return "candidate";
            }

            this.updateLast(
                ch1,
                ch2,
                deviation1,
                deviation2,
                z1,
                z2,
                score
            );

            return "normal";
        }

        // ------------------------------------------------------------
        // CANDIDATE
        // ------------------------------------------------------------
        if (this.state === "candidate") {
            if (active) {
                this.candidateCount++;

                // Enough consecutive abnormal samples:
                // confirmed spike.
                if (
                    this.candidateCount >=
                    this.minSpikeSamples
                ) {
                    this.state = "spike";
                    this.spikeCount = 0;
                    this.normalCount = 0;

                    this.updateLast(
                        ch1,
                        ch2,
                        deviation1,
                        deviation2,
                        z1,
                        z2,
                        score
                    );

                    return "spike-start";
                }

                this.updateLast(
                    ch1,
                    ch2,
                    deviation1,
                    deviation2,
                    z1,
                    z2,
                    score
                );

                return "candidate";
            }

            // Candidate disappeared before confirmation.
            this.candidateCount++;

            if (
                this.candidateCount >=
                this.maxCandidateSamples
            ) {
                this.state = "normal";
                this.candidateCount = 0;
            }

            this.updateLast(
                ch1,
                ch2,
                deviation1,
                deviation2,
                z1,
                z2,
                score
            );

            return "normal";
        }

        // ------------------------------------------------------------
        // SPIKE
        // ------------------------------------------------------------
        if (this.state === "spike") {
            this.spikeCount++;

            if (ending) {
                this.normalCount++;

                if (
                    this.normalCount >=
                    this.minNormalSamples
                ) {
                    this.state = "normal";

                    const oldSpikeCount =
                        this.spikeCount;

                    this.spikeCount = 0;
                    this.normalCount = 0;
                    this.candidateCount = 0;

                    this.updateLast(
                        ch1,
                        ch2,
                        deviation1,
                        deviation2,
                        z1,
                        z2,
                        score
                    );

                    return "spike-end";
                }
            } else {
                this.normalCount = 0;
            }

            this.updateLast(
                ch1,
                ch2,
                deviation1,
                deviation2,
                z1,
                z2,
                score
            );

            return "spike";
        }

        return "normal";
    }

    updateLast(
        ch1,
        ch2,
        deviation1,
        deviation2,
        z1,
        z2,
        score
    ) {
        this.last = {
            sampleIndex: this.sampleIndex,

            ch1,
            ch2,

            baseline1: this.baseline1,
            baseline2: this.baseline2,

            deviation1,
            deviation2,

            noise1: this.noise1,
            noise2: this.noise2,

            z1,
            z2,

            score,

            state: this.state,

            candidateCount: this.candidateCount,
            normalCount: this.normalCount,
            spikeCount: this.spikeCount,
        };
    }

    getState() {
        return {
            state: this.state,

            sampleIndex: this.sampleIndex,

            baseline1: this.baseline1,
            baseline2: this.baseline2,

            noise1: this.noise1,
            noise2: this.noise2,

            candidateCount: this.candidateCount,
            normalCount: this.normalCount,
            spikeCount: this.spikeCount,

            last: this.last,
        };
    }
}




// export class SpikeDetector {
//     constructor({
//         windowSize = 51,

//         startThreshold = 100,
//         endThreshold = 50,

//         minSpikeSamples = 10,
//         minNormalSamples = 5,
//     } = {}) {
//         this.windowSize = windowSize;

//         this.startThreshold = startThreshold;
//         this.endThreshold = endThreshold;

//         this.minSpikeSamples = minSpikeSamples;
//         this.minNormalSamples = minNormalSamples;

//         this.historyCh1 = [];
//         this.historyCh2 = [];

//         this.consecutiveSpikeSamples = 0;
//         this.consecutiveNormalSamples = 0;

//         this.inSpike = false;

//         this.backgroundCh1 = null;
//         this.backgroundCh2 = null;
//     }

//     process(ch1, ch2) {
//         // We need enough history to establish a local background.
//         if (this.historyCh1.length < this.windowSize) {
//             this.addToHistory(ch1, ch2);

//             this.updateBackground();

//             return "normal";
//         }

//         const deviationCh1 =
//             Math.abs(ch1 - this.backgroundCh1);

//         const deviationCh2 =
//             Math.abs(ch2 - this.backgroundCh2);

//         const deviation = Math.max(
//             deviationCh1,
//             deviationCh2
//         );

//         // ==================================================
//         // We are already inside a confirmed spike
//         // ==================================================

//         if (this.inSpike) {
//             if (deviation > this.endThreshold) {
//                 // Still part of the spike.
//                 this.consecutiveNormalSamples = 0;

//                 return "spike";
//             }

//             // This sample looks normal.
//             this.consecutiveNormalSamples++;

//             if (
//                 this.consecutiveNormalSamples >=
//                 this.minNormalSamples
//             ) {
//                 this.inSpike = false;
//                 this.consecutiveSpikeSamples = 0;
//                 this.consecutiveNormalSamples = 0;

//                 // Now that the spike has ended, start
//                 // incorporating normal samples again.
//                 this.addToHistory(ch1, ch2);
//                 this.updateBackground();

//                 return "spike-end";
//             }

//             // We haven't seen enough normal samples to
//             // confidently declare the spike finished.
//             return "spike";
//         }

//         // ==================================================
//         // We are not currently inside a spike
//         // ==================================================

//         if (deviation > this.startThreshold) {
//             this.consecutiveSpikeSamples++;

//             if (
//                 this.consecutiveSpikeSamples >=
//                 this.minSpikeSamples
//             ) {
//                 this.inSpike = true;
//                 this.consecutiveNormalSamples = 0;

//                 return "spike-start";
//             }

//             return "candidate";
//         }

//         // Normal sample.
//         this.consecutiveSpikeSamples = 0;

//         this.addToHistory(ch1, ch2);
//         this.updateBackground();

//         return "normal";
//     }

//     addToHistory(ch1, ch2) {
//         this.historyCh1.push(ch1);
//         this.historyCh2.push(ch2);

//         if (this.historyCh1.length > this.windowSize) {
//             this.historyCh1.shift();
//         }

//         if (this.historyCh2.length > this.windowSize) {
//             this.historyCh2.shift();
//         }
//     }

//     updateBackground() {
//         if (this.historyCh1.length === 0) {
//             return;
//         }

//         this.backgroundCh1 = this.median(this.historyCh1);
//         this.backgroundCh2 = this.median(this.historyCh2);
//     }

//     median(values) {
//         const sorted = [...values].sort((a, b) => a - b);

//         const middle = Math.floor(sorted.length / 2);

//         if (sorted.length % 2 === 0) {
//             return (
//                 sorted[middle - 1] +
//                 sorted[middle]
//             ) / 2;
//         }

//         return sorted[middle];
//     }

//     getState() {
//         return {
//             backgroundCh1: this.backgroundCh1,
//             backgroundCh2: this.backgroundCh2,

//             deviationThresholdStart: this.startThreshold,
//             deviationThresholdEnd: this.endThreshold,

//             consecutiveSpikeSamples:
//                 this.consecutiveSpikeSamples,

//             consecutiveNormalSamples:
//                 this.consecutiveNormalSamples,

//             inSpike: this.inSpike,

//             historySize: this.historyCh1.length,
//         };
//     }

//     reset() {
//         this.historyCh1 = [];
//         this.historyCh2 = [];

//         this.backgroundCh1 = null;
//         this.backgroundCh2 = null;

//         this.consecutiveSpikeSamples = 0;
//         this.consecutiveNormalSamples = 0;

//         this.inSpike = false;
//     }
// }



// export class SpikeDetector {
//     constructor({
//         backgroundAlpha = 0.001,
//         threshold = 50,
//         minSpikeSamples = 5,
//     } = {}) {
//         this.backgroundAlpha = backgroundAlpha;
//         this.threshold = threshold;
//         this.minSpikeSamples = minSpikeSamples;

//         this.backgroundCh1 = null;
//         this.backgroundCh2 = null;

//         this.consecutiveSpikeSamples = 0;
//         this.inSpike = false;
//     }

//     getState() {
//         return {
//             backgroundCh1: this.backgroundCh1,
//             backgroundCh2: this.backgroundCh2,
//             consecutiveSpikeSamples: this.consecutiveSpikeSamples,
//             inSpike: this.inSpike,
//         };
//     }

//     process(ch1, ch2) {
//         // First sample establishes the background.
//         if (this.backgroundCh1 === null) {
//             this.backgroundCh1 = ch1;
//             this.backgroundCh2 = ch2;

//             return "normal";
//         }

//         const deviationCh1 =
//             Math.abs(ch1 - this.backgroundCh1);

//         const deviationCh2 =
//             Math.abs(ch2 - this.backgroundCh2);

//         const aboveThreshold =
//             deviationCh1 > this.threshold ||
//             deviationCh2 > this.threshold;

//         // ----------------------------------------
//         // We are currently inside a confirmed spike
//         // ----------------------------------------

//         if (this.inSpike) {
//             if (aboveThreshold) {
//                 // Spike is continuing.
//                 return "spike";
//             }

//             // First normal sample after the spike.
//             this.inSpike = false;
//             this.consecutiveSpikeSamples = 0;

//             this.updateBackground(ch1, ch2);

//             return "spike-end";
//         }

//         // ----------------------------------------
//         // We are not currently in a spike
//         // ----------------------------------------

//         if (aboveThreshold) {
//             this.consecutiveSpikeSamples++;

//             if (
//                 this.consecutiveSpikeSamples >=
//                 this.minSpikeSamples
//             ) {
//                 this.inSpike = true;

//                 return "spike-start";
//             }

//             // Not enough consecutive samples yet.
//             return "candidate";
//         }

//         // Normal sample.
//         this.consecutiveSpikeSamples = 0;

//         this.updateBackground(ch1, ch2);

//         return "normal";
//     }

//     updateBackground(ch1, ch2) {
//         const alpha = this.backgroundAlpha;

//         this.backgroundCh1 =
//             this.backgroundCh1 * (1 - alpha) +
//             ch1 * alpha;

//         this.backgroundCh2 =
//             this.backgroundCh2 * (1 - alpha) +
//             ch2 * alpha;
//     }

//     reset() {
//         this.backgroundCh1 = null;
//         this.backgroundCh2 = null;
//         this.consecutiveSpikeSamples = 0;
//         this.inSpike = false;
//     }
// }