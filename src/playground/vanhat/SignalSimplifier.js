export class SignalSimplifier {
    constructor({ tolerance = 2 } = {}) {
        this.tolerance = tolerance;

        this.previous = null;
        this.candidate = null;
    }

    addPoint(index, ch1, ch2) {
        const current = [index, ch1, ch2];

        // First point
        if (this.previous === null) {
            this.previous = current;
            return null;
        }

        // Second point
        if (this.candidate === null) {
            this.candidate = current;
            return null;
        }

        const shouldKeepCandidate = this.shouldKeep(
            this.previous,
            this.candidate,
            current
        );

        if (shouldKeepCandidate) {
            const result = this.candidate;

            this.previous = this.candidate;
            this.candidate = current;

            return result;
        }

        // Candidate wasn't necessary.
        // Replace it with the newer point.
        this.candidate = current;

        return null;
    }

    flush() {
        const result = [];

        if (this.previous !== null) {
            result.push(this.previous);
        }

        if (
            this.candidate !== null &&
            this.candidate !== this.previous
        ) {
            result.push(this.candidate);
        }

        this.previous = null;
        this.candidate = null;

        return result;
    }

    shouldKeep(previous, current, next) {
        const [x1, ch1a, ch2a] = previous;
        const [x2, ch1b, ch2b] = current;
        const [x3, ch1c, ch2c] = next;

        const expectedCh1 =
            ch1a +
            ((ch1c - ch1a) * (x2 - x1)) /
            (x3 - x1);

        const expectedCh2 =
            ch2a +
            ((ch2c - ch2a) * (x2 - x1)) /
            (x3 - x1);

        const errorCh1 = Math.abs(ch1b - expectedCh1);
        const errorCh2 = Math.abs(ch2b - expectedCh2);

        return (
            errorCh1 > this.tolerance ||
            errorCh2 > this.tolerance
        );
    }
}