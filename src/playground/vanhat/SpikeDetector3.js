export class SpikeDetector {
    constructor({
        startThreshold = 5,
        endThreshold = 2,

        minSpikeSamples = 10,
        minNormalSamples = 10,
    } = {}) {
        this.startThreshold = startThreshold;
        this.endThreshold = endThreshold;

        this.minSpikeSamples = minSpikeSamples;
        this.minNormalSamples = minNormalSamples;

        this.state = "normal";

        this.prev1 = 0;
        this.prev2 = 0;

        this.initialized = false;

        this.candidateCount = 0;
        this.normalCount = 0;
        this.spikeCount = 0;

        this.delta1 = 0;
        this.delta2 = 0;
        this.delta = 0;

        this.sampleIndex = 0;
    }

    process(ch1, ch2) {
        this.sampleIndex++;

        if (!this.initialized) {
            this.prev1 = ch1;
            this.prev2 = ch2;
            this.initialized = true;

            return "normal";
        }

        // Difference from immediately previous sample.
        this.delta1 = Math.abs(ch1 - this.prev1);
        this.delta2 = Math.abs(ch2 - this.prev2);

        // Use whichever channel changed more.
        this.delta = Math.max(
            this.delta1,
            this.delta2
        );

        this.prev1 = ch1;
        this.prev2 = ch2;

        // --------------------------------------------------
        // NORMAL
        // --------------------------------------------------

        if (this.state === "normal") {
            this.normalCount = 0;

            if (this.delta >= this.startThreshold) {
                this.state = "candidate";
                this.candidateCount = 1;

                return "candidate";
            }

            return "normal";
        }

        // --------------------------------------------------
        // CANDIDATE
        // --------------------------------------------------

        if (this.state === "candidate") {

            if (this.delta >= this.startThreshold) {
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

            // Didn't last long enough.
            this.state = "normal";
            this.candidateCount = 0;

            return "normal";
        }

        // --------------------------------------------------
        // SPIKE
        // --------------------------------------------------

        if (this.state === "spike") {

            if (this.delta <= this.endThreshold) {
                this.state = "ending";
                this.normalCount = 1;

                return "spike";
            }

            this.spikeCount++;

            return "spike";
        }

        // --------------------------------------------------
        // ENDING
        // --------------------------------------------------

        if (this.state === "ending") {

            if (this.delta <= this.endThreshold) {
                this.normalCount++;

                if (
                    this.normalCount >=
                    this.minNormalSamples
                ) {
                    this.state = "normal";

                    return "spike-end";
                }

                return "spike";
            }

            // Signal became active again.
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

            prev1: this.prev1,
            prev2: this.prev2,

            delta1: this.delta1,
            delta2: this.delta2,
            delta: this.delta,

            candidateCount: this.candidateCount,
            normalCount: this.normalCount,
            spikeCount: this.spikeCount,
        };
    }
}