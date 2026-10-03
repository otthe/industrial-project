export class SpikeDetector {
    constructor({
        sampleRate = 50_000,

        // Fast smoothing.
        fastTimeMs = 0.5,

        // Slow background tracking.
        baselineTimeMs = 200,

        // Start/end hysteresis.
        startThreshold = 3,
        endThreshold = 1.5,

        // Persistence.
        minSpikeDurationMs = 0.5,
        minNormalDurationMs = 0.5,

        warmupMs = 10,
    } = {}) {
        this.sampleRate = sampleRate;

        const dt = 1 / sampleRate;

        this.fastAlpha =
            1 - Math.exp(-dt / (fastTimeMs / 1000));

        this.baselineAlpha =
            1 - Math.exp(-dt / (baselineTimeMs / 1000));

        this.minSpikeSamples = Math.max(
            1,
            Math.ceil(sampleRate * minSpikeDurationMs / 1000)
        );

        this.minNormalSamples = Math.max(
            1,
            Math.ceil(sampleRate * minNormalDurationMs / 1000)
        );

        this.warmupSamples = Math.max(
            1,
            Math.ceil(sampleRate * warmupMs / 1000)
        );

        this.startThreshold = startThreshold;
        this.endThreshold = endThreshold;

        this.state = "normal";

        this.sampleIndex = 0;

        this.fast1 = 0;
        this.fast2 = 0;

        this.baseline1 = 0;
        this.baseline2 = 0;

        this.initialized = false;

        this.candidateCount = 0;
        this.normalCount = 0;
        this.spikeCount = 0;

        this.lastDeviation1 = 0;
        this.lastDeviation2 = 0;
        this.lastScore = 0;
    }

    process(ch1, ch2) {
        this.sampleIndex++;

        // First sample.
        if (!this.initialized) {
            this.fast1 = ch1;
            this.fast2 = ch2;

            this.baseline1 = ch1;
            this.baseline2 = ch2;

            this.initialized = true;

            return "normal";
        }

        // ----------------------------------------------------------
        // Fast smoothing
        // ----------------------------------------------------------

        this.fast1 +=
            this.fastAlpha * (ch1 - this.fast1);

        this.fast2 +=
            this.fastAlpha * (ch2 - this.fast2);

        // ----------------------------------------------------------
        // Deviation from background
        // ----------------------------------------------------------

        const deviation1 =
            Math.abs(this.fast1 - this.baseline1);

        const deviation2 =
            Math.abs(this.fast2 - this.baseline2);

        // Either channel can trigger the event.
        const score = Math.max(
            deviation1,
            deviation2
        );

        this.lastDeviation1 = deviation1;
        this.lastDeviation2 = deviation2;
        this.lastScore = score;

        // ----------------------------------------------------------
        // Warmup
        // ----------------------------------------------------------

        if (this.sampleIndex <= this.warmupSamples) {
            this.baseline1 = this.fast1;
            this.baseline2 = this.fast2;

            return "normal";
        }

        // ----------------------------------------------------------
        // NORMAL
        // ----------------------------------------------------------

        if (this.state === "normal") {

            // Slowly follow the background.
            this.baseline1 +=
                this.baselineAlpha *
                (this.fast1 - this.baseline1);

            this.baseline2 +=
                this.baselineAlpha *
                (this.fast2 - this.baseline2);

            if (score >= this.startThreshold) {
                this.state = "candidate";
                this.candidateCount = 1;

                return "candidate";
            }

            return "normal";
        }

        // ----------------------------------------------------------
        // CANDIDATE
        // ----------------------------------------------------------

        if (this.state === "candidate") {

            if (score >= this.startThreshold) {
                this.candidateCount++;

                if (
                    this.candidateCount >=
                    this.minSpikeSamples
                ) {
                    this.state = "spike";
                    this.spikeCount = 1;

                    return "spike-start";
                }

                return "candidate";
            }

            // Failed to maintain the threshold.
            this.state = "normal";
            this.candidateCount = 0;

            return "normal";
        }

        // ----------------------------------------------------------
        // SPIKE
        // ----------------------------------------------------------

        if (this.state === "spike") {

            if (score <= this.endThreshold) {
                this.state = "ending";
                this.normalCount = 1;

                return "spike";
            }

            this.spikeCount++;

            return "spike";
        }

        // ----------------------------------------------------------
        // ENDING
        // ----------------------------------------------------------

        if (this.state === "ending") {

            if (score <= this.endThreshold) {
                this.normalCount++;

                if (
                    this.normalCount >=
                    this.minNormalSamples
                ) {
                    this.state = "normal";

                    this.baseline1 = this.fast1;
                    this.baseline2 = this.fast2;

                    return "spike-end";
                }

                return "spike";
            }

            // Signal went back above threshold.
            this.state = "spike";
            this.normalCount = 0;
            this.spikeCount++;

            return "spike";
        }

        return "normal";
    }

    getState() {
        return {
            state: this.state,
            sampleIndex: this.sampleIndex,

            fast1: this.fast1,
            fast2: this.fast2,

            baseline1: this.baseline1,
            baseline2: this.baseline2,

            deviation1: this.lastDeviation1,
            deviation2: this.lastDeviation2,

            score: this.lastScore,

            candidateCount: this.candidateCount,
            normalCount: this.normalCount,
            spikeCount: this.spikeCount,
        };
    }
}