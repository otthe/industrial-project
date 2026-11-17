import { atom } from "jotai"
import type { Annotation, SampleTimestamp, Stats } from "./types"
import { DEFAULT_CLASSIFICATION_RES } from "./scripts/classification"

export const creatingTimestampAtom = atom<boolean>(false)
export const firstTimestampAtom = atom<SampleTimestamp | null>(null)
export const secondTimestampAtom = atom<SampleTimestamp | null>(null)
export const peakCountsAtom = atom<Stats>({
  peaks: { ch1: 0, ch2: 0 },
  time: "00:00:00.00",
  classifierResults: DEFAULT_CLASSIFICATION_RES,
})
export const annotationsAtom = atom<Annotation[]>([])

export const reportDialogAtom = atom<boolean>(false)

export const resetSensorSelectionAtom = atom(null, (_get, set) => {
  set(firstTimestampAtom, null)
  set(secondTimestampAtom, null)
  set(peakCountsAtom, {
    peaks: { ch1: 0, ch2: 0 },
    time: "00:00:00.00",
    classifierResults: DEFAULT_CLASSIFICATION_RES,
  })
  set(annotationsAtom, [])
  set(creatingTimestampAtom, false)
})

export const totalStatsAtom = atom<Stats>({
  peaks: { ch1: 0, ch2: 0 },
  time: "00:00:00.00",
  classifierResults: DEFAULT_CLASSIFICATION_RES,
})

export const chartHeightAtom = atom<number>(1600)
