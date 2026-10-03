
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

//     isImportant(ch1, ch2) {
//         // First sample establishes the background.
//         if (this.backgroundCh1 === null) {
//             this.backgroundCh1 = ch1;
//             this.backgroundCh2 = ch2;

//             return {
//                 important: true,
//                 spikeStarted: false,
//                 spikeEnded: false,
//             };
//         }

//         const deviationCh1 =
//             Math.abs(ch1 - this.backgroundCh1);

//         const deviationCh2 =
//             Math.abs(ch2 - this.backgroundCh2);

//         const aboveThreshold =
//             deviationCh1 > this.threshold ||
//             deviationCh2 > this.threshold;

//         let spikeStarted = false;
//         let spikeEnded = false;

//         if (aboveThreshold) {
//             // This is the FIRST sample above the threshold.
//             if (this.consecutiveSpikeSamples === 0) {
//                 spikeStarted = true;
//             }

//             this.consecutiveSpikeSamples++;

//             if (
//                 this.consecutiveSpikeSamples >=
//                 this.minSpikeSamples
//             ) {
//                 this.inSpike = true;
//             }
//         } else {
//             // If we were previously in a confirmed spike,
//             // this sample is the first sample after the spike.
//             if (this.inSpike) {
//                 spikeEnded = true;
//             }

//             this.consecutiveSpikeSamples = 0;
//             this.inSpike = false;

//             // Update background only with normal samples.
//             const alpha = this.backgroundAlpha;

//             this.backgroundCh1 =
//                 this.backgroundCh1 * (1 - alpha) +
//                 ch1 * alpha;

//             this.backgroundCh2 =
//                 this.backgroundCh2 * (1 - alpha) +
//                 ch2 * alpha;
//         }

//         return {
//             important: this.inSpike,
//             spikeStarted,
//             spikeEnded,
//         };
//     }
// }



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
