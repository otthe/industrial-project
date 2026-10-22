import { atom } from "jotai";
import type { Annotation } from "./types";

export const creatingTimestampAtom = atom<boolean>(false);
export const firstTimestampAtom = atom<number | null>(null);
export const secondTimestampAtom = atom<number | null>(null);
export const annotationsAtom = atom<Annotation[]>([]);

export const resetSensorSelectionAtom = atom(null, (_get, set) => {
    set(firstTimestampAtom, null);
    set(secondTimestampAtom, null);
    set(annotationsAtom, []);
    set(creatingTimestampAtom, false);
});
