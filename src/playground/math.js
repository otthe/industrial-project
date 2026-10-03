export function diff(a,b) {
    return Math.abs(a - b);
}

export function isImportant(current, last, threshold) {
    if (last !== null) {
        const d = diff(current, last);

        if (d >= threshold) {
            return true;
        }

        return false;
    } else {
        return false; // true or false here?
    }
}