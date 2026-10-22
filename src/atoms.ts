import { atom } from "jotai";
import type { Annotation, SampleTimestamp } from "./types";

export const creatingTimestampAtom = atom<boolean>(false);
export const firstTimestampAtom = atom<SampleTimestamp | null>(null);
export const secondTimestampAtom = atom<SampleTimestamp | null>(null);
export const annotationsAtom = atom<Annotation[]>([]);

export const resetSensorSelectionAtom = atom(null, (_get, set) => {
    set(firstTimestampAtom, null);
    set(secondTimestampAtom, null);
    set(annotationsAtom, []);
    set(creatingTimestampAtom, false);
});
