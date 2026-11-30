import { atom } from "jotai"
import type { Annotation, SampleTimestamp, Stats } from "./types"
import {
  DEFAULT_CLASSIFICATION_OPTIONS,
  DEFAULT_CLASSIFICATION_RES,
  type ClassificationOptions,
} from "./scripts/classification"
import type { PeakDetectionOptions } from "./scripts/peakDetection"

export const creatingTimestampAtom = atom<boolean>(false)
export const firstTimestampAtom = atom<SampleTimestamp | null>(null)
export const secondTimestampAtom = atom<SampleTimestamp | null>(null)
export const peakCountsAtom = atom<Stats>({
  peaks: { ch1: 0, ch2: 0 },
  time: "00:00:00.00",
  classifierResults: DEFAULT_CLASSIFICATION_RES,
})

export const annotationsAtom = atom<Annotation[]>([])

export const dialogAtom = atom<"report" | "none" | "settings">("none")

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

/**
 * Tune paremeters accordingly:
 * triggertDeviation: The minimum deviation from the baseline to consider a peak has started.
 * onsetDeviation: The maximum deviation from the baseline to consider a sample as part of the peak onset.
 * returnDeviation: The maximum deviation from the baseline to consider a sample as part of the peak return.
 * lookbackSamples: The number of previous samples to consider when determining the peak onset.
 * baselineLearningRate: The rate at which the baseline is updated based on new samples.
 * endConfirmationSamples: The number of consecutive samples below the return deviation required to confirm the end of a peak.
 * stuckPeakDurationIndices: The active peak duration after which a stuck peak is finalized.
 */
export const peakDetectionSettingsAtom = atom<{
  ch1: PeakDetectionOptions
  ch2: PeakDetectionOptions
}>({
  ch1: {
    triggerDeviation: 22,
    onsetDeviation: 3,
    returnDeviation: 3,
    lookbackSamples: 100,
    baselineLearningRate: 0.01,
    endConfirmationSamples: 1,
    stuckPeakDurationIndices: 7000,
  },
  ch2: {
    triggerDeviation: 60,
    onsetDeviation: 3,
    returnDeviation: 10,
    lookbackSamples: 8,
    baselineLearningRate: 0.01,
    endConfirmationSamples: 2,
    stuckPeakDurationIndices: 7000,
  },
})

export const classificationSettingsAtom = atom<ClassificationOptions>(
  DEFAULT_CLASSIFICATION_OPTIONS,
)
