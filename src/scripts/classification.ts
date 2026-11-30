import type { ChannelPeakMaps } from "./peakDetection"

export const DEFAULT_CLASSIFICATION_RES = {
  ch1: { small: 0, medium: 0, large: 0 },
  ch2: { small: 0, medium: 0, large: 0 },
}

export interface ChannelClassificationOptions {
  mediumThreshold: number
  largeThreshold: number
}

export interface ClassificationOptions {
  ch1: ChannelClassificationOptions
  ch2: ChannelClassificationOptions
}

export const DEFAULT_CLASSIFICATION_OPTIONS: ClassificationOptions = {
  ch1: { mediumThreshold: 88, largeThreshold: 225 },
  ch2: { mediumThreshold: 230, largeThreshold: 800 },
}

export interface PeakClassificationCounts {
  small: number
  medium: number
  large: number
}

export interface PeakClassificationResults {
  ch1: PeakClassificationCounts
  ch2: PeakClassificationCounts
}

/**
 * Classifies peaks based on their height and the provided classification options.
 * @param peaks - The peaks to classify, organized by channel.
 * @param options - The classification options for each channel.
 * @returns A tuple containing the classification results and the maximum peak height found.
 */
export function classifyPeaks(
  peaks: ChannelPeakMaps,
  options: ClassificationOptions = DEFAULT_CLASSIFICATION_OPTIONS,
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
    if (peak.height < options.ch1.mediumThreshold) {
      counts.ch1.small++
    } else if (peak.height <= options.ch1.largeThreshold) {
      counts.ch1.medium++
    } else {
      counts.ch1.large++
    }
  }

  for (const [_, peak] of peaks.ch2) {
    if (maxHeight < peak.height) {
      maxHeight = peak.height
    }
    if (peak.height < options.ch2.mediumThreshold) {
      counts.ch2.small++
    } else if (peak.height <= options.ch2.largeThreshold) {
      counts.ch2.medium++
    } else {
      counts.ch2.large++
    }
  }

  return [counts, maxHeight]
}
