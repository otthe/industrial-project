export class SpikeDetector {
    constructor({
        backgroundAlpha = 0.001,
        threshold = 50,
        minSpikeSamples = 5,
    } = {}) {
        this.backgroundAlpha = backgroundAlpha;
        this.threshold = threshold;
        this.minSpikeSamples = minSpikeSamples;

        this.backgroundCh1 = null;
        this.backgroundCh2 = null;

        this.consecutiveSpikeSamples = 0;
        this.inSpike = false;
    }

    getState() {
        return {
            backgroundCh1: this.backgroundCh1,
            backgroundCh2: this.backgroundCh2,
            consecutiveSpikeSamples: this.consecutiveSpikeSamples,
            inSpike: this.inSpike,
        };
    }

    process(ch1, ch2) {
        // First sample establishes the background.
        if (this.backgroundCh1 === null) {
            this.backgroundCh1 = ch1;
            this.backgroundCh2 = ch2;

            return "normal";
        }

        const deviationCh1 =
            Math.abs(ch1 - this.backgroundCh1);

        const deviationCh2 =
            Math.abs(ch2 - this.backgroundCh2);

        const aboveThreshold =
            deviationCh1 > this.threshold ||
            deviationCh2 > this.threshold;

        // ----------------------------------------
        // We are currently inside a confirmed spike
        // ----------------------------------------

        if (this.inSpike) {
            if (aboveThreshold) {
                // Spike is continuing.
                return "spike";
            }

            // First normal sample after the spike.
            this.inSpike = false;
            this.consecutiveSpikeSamples = 0;

            this.updateBackground(ch1, ch2);

            return "spike-end";
        }

        // ----------------------------------------
        // We are not currently in a spike
        // ----------------------------------------

        if (aboveThreshold) {
            this.consecutiveSpikeSamples++;

            if (
                this.consecutiveSpikeSamples >=
                this.minSpikeSamples
            ) {
                this.inSpike = true;

                return "spike-start";
            }

            // Not enough consecutive samples yet.
            return "candidate";
        }

        // Normal sample.
        this.consecutiveSpikeSamples = 0;

        this.updateBackground(ch1, ch2);

        return "normal";
    }

    updateBackground(ch1, ch2) {
        const alpha = this.backgroundAlpha;

        this.backgroundCh1 =
            this.backgroundCh1 * (1 - alpha) +
            ch1 * alpha;

        this.backgroundCh2 =
            this.backgroundCh2 * (1 - alpha) +
            ch2 * alpha;
    }

    reset() {
        this.backgroundCh1 = null;
        this.backgroundCh2 = null;
        this.consecutiveSpikeSamples = 0;
        this.inSpike = false;
    }
}