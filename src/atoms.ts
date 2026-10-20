import { atom } from "jotai";

export const creatingTimestampAtom = atom<boolean>(false);
export const firstTimestampAtom = atom<number | null>(null);
export const secondTimestampAtom = atom<number | null>(null);