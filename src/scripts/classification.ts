import type { ChannelPeakMaps } from "./peakDetection"

export const DEFAULT_CLASSIFICATION_RES = {
  ch1: { small: 0, medium: 0, large: 0 },
  ch2: { small: 0, medium: 0, large: 0 },
}

const LARGE2 = 800
const MEDIUM2 = 230

const LARGE1 = 225
const MEDIUM1 = 88

export interface PeakClassificationCounts {
  small: number
  medium: number
  large: number
}

export interface PeakClassificationResults {
  ch1: PeakClassificationCounts
  ch2: PeakClassificationCounts
}

export function classifyPeaks(
  peaks: ChannelPeakMaps,
): [PeakClassificationResults, number] {
  let maxHeight = 1600
  const counts: PeakClassificationResults = {
    ch1: { small: 0, medium: 0, large: 0 },
    ch2: { small: 0, medium: 0, large: 0 },
  }
  for (const [_, peak] of peaks.ch1) {
    if (maxHeight < peak.height) {
      maxHeight = peak.height
    }
    if (peak.height < MEDIUM1) {
      counts.ch1.small++
    } else if (peak.height <= LARGE1) {
      counts.ch1.medium++
    } else {
      counts.ch1.large++
    }
  }

  for (const [_, peak] of peaks.ch2) {
    if (maxHeight < peak.height) {
      maxHeight = peak.height
    }
    if (peak.height < MEDIUM2) {
      counts.ch2.small++
    } else if (peak.height <= LARGE2) {
      counts.ch2.medium++
    } else {
      counts.ch2.large++
    }
  }

  return [counts, maxHeight]
}
