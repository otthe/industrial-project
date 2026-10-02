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

    isImportant(ch1, ch2) {
        if (this.backgroundCh1 === null) {
            this.backgroundCh1 = ch1;
            this.backgroundCh2 = ch2;
            return true;
        }

        const deviationCh1 =
            Math.abs(ch1 - this.backgroundCh1);

        const deviationCh2 =
            Math.abs(ch2 - this.backgroundCh2);

        const aboveThreshold =
            deviationCh1 > this.threshold ||
            deviationCh2 > this.threshold;

        if (aboveThreshold) {
            this.consecutiveSpikeSamples++;

            if (this.consecutiveSpikeSamples >= this.minSpikeSamples) {
                this.inSpike = true;
            }
        } else {
            this.consecutiveSpikeSamples = 0;
            this.inSpike = false;

            // Update background only with normal samples
            const alpha = this.backgroundAlpha;

            this.backgroundCh1 =
                this.backgroundCh1 * (1 - alpha) +
                ch1 * alpha;

            this.backgroundCh2 =
                this.backgroundCh2 * (1 - alpha) +
                ch2 * alpha;
        }

        return this.inSpike;
    }
}


// export class SpikeDetector {
//     constructor({
//         windowSize = 50,
//         threshold = 20,
//         minSpikeSamples = 3,
//     } = {}) {
//         this.windowSize = windowSize;
//         this.threshold = threshold;
//         this.minSpikeSamples = minSpikeSamples;

//         this.backgroundCh1 = [];
//         this.backgroundCh2 = [];

//         this.consecutiveSpikeSamples = 0;
//         this.inSpike = false;
//     }

//     isImportant(ch1, ch2) {
//         // We don't have enough background information yet.
//         if (this.backgroundCh1.length < this.windowSize) {
//             this.addBackground(ch1, ch2);
//             return true;
//         }

//         const backgroundCh1 = this.median(this.backgroundCh1);
//         const backgroundCh2 = this.median(this.backgroundCh2);

//         const deviationCh1 = Math.abs(ch1 - backgroundCh1);
//         const deviationCh2 = Math.abs(ch2 - backgroundCh2);

//         const isAboveThreshold =
//             deviationCh1 > this.threshold ||
//             deviationCh2 > this.threshold;

//         if (isAboveThreshold) {
//             this.consecutiveSpikeSamples++;

//             if (this.consecutiveSpikeSamples >= this.minSpikeSamples) {
//                 this.inSpike = true;
//             }
//         } else {
//             this.consecutiveSpikeSamples = 0;
//             this.inSpike = false;

//             // Only update background with normal samples.
//             this.addBackground(ch1, ch2);
//         }

//         return this.inSpike;
//     }

//     addBackground(ch1, ch2) {
//         this.backgroundCh1.push(ch1);
//         this.backgroundCh2.push(ch2);

//         if (this.backgroundCh1.length > this.windowSize) {
//             this.backgroundCh1.shift();
//             this.backgroundCh2.shift();
//         }
//     }

//     median(values) {
//         const sorted = [...values].sort((a, b) => a - b);

//         const middle = Math.floor(sorted.length / 2);

//         if (sorted.length % 2 === 0) {
//             return (sorted[middle - 1] + sorted[middle]) / 2;
//         }

//         return sorted[middle];
//     }
// }