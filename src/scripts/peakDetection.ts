import type { SensorSampleChunk } from "../types"

export interface PeakDetectionOptions {
  triggerDeviation: number
  onsetDeviation: number
  returnDeviation: number
  lookbackSamples: number
  baselineLearningRate: number
  endConfirmationSamples: number
  stuckPeakDurationIndices: number
}

export interface DetectedPeak {
  endIndex: number
  length: number
  maxValue: number
  height: number
}

export interface ChannelPeakMaps {
  ch1: Map<number, DetectedPeak>
  ch2: Map<number, DetectedPeak>
}

interface Sample {
  index: number
  value: number
}

interface ActivePeak {
  startIndex: number
  lastAboveIndex: number
  maxValue: number
  baselineValue: number
  pendingBelow: Sample[]
}

/**
 * Finds the index of the first sample in a sorted array of indices that is greater than or equal to a specified value.
 * @param indices - A sorted array of sample indices.
 * @param value - The value to compare against the sample indices.
 * @returns The index of the first sample in the array that is greater than or equal to the specified value, or the length of the array if no such sample exists.
 */
function lowerBound(indices: Float64Array, value: number) {
  // Find the first sample whose index is at least the requested range start.
  let low = 0
  let high = indices.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (indices[middle] < value) low = middle + 1
    else high = middle
  }
  return low
}

/**
 * Scans a single channel of sensor data for peaks within a specified index range, using the provided peak detection options.
 * @param chunks - An array of sensor sample chunks containing the data to be scanned.
 * @param channel - The channel to scan, either "ch1" or "ch2".
 * @param startIndex - The starting index of the range to scan for peaks.
 * @param endIndex - The ending index of the range to scan for peaks.
 * @param options - The peak detection options that define the criteria for detecting peaks.
 * @returns A map of detected peaks, where the key is the start index of the peak and the value is the corresponding DetectedPeak object.
 */
function scanChannel(
  chunks: SensorSampleChunk[],
  channel: "ch1" | "ch2",
  startIndex: number,
  endIndex: number,
  options: PeakDetectionOptions,
) {
  // Detector state is continuous across chunks, but starts fresh for each scan range.
  const peaks = new Map<number, DetectedPeak>()
  // Recent non-active samples are kept to estimate where a detected peak began.
  const history: Sample[] = new Array(options.lookbackSamples)
  let historyCount = 0
  let historyCursor = 0
  let baseline: number | null = null
  let activePeak: ActivePeak | null = null

  /**
   * Stores a sample in the history buffer, overwriting the oldest sample if the buffer is full.
   * @param sample - The sample to be stored in the history buffer.
   */
  const remember = (sample: Sample) => {
    // Overwrite the oldest sample once the fixed-size lookback ring is full.
    history[historyCursor] = sample
    historyCursor = (historyCursor + 1) % history.length
    historyCount = Math.min(historyCount + 1, history.length)
  }

  /**
   * Records a detected peak in the peaks map, using the start index as the key and the DetectedPeak object as the value.
   * @param peak - The active peak to be recorded in the peaks map.
   */
  const recordPeak = (peak: ActivePeak) => {
    // Use the onset index as the stable key for marker display and counting.
    peaks.set(peak.startIndex, {
      endIndex: peak.lastAboveIndex,
      length: peak.lastAboveIndex - peak.startIndex,
      maxValue: peak.maxValue,
      height: peak.maxValue - peak.baselineValue,
    })
  }

  let chunkIndex = 0
  while (chunkIndex < chunks.length) {
    const indices = chunks[chunkIndex].indices
    // Skip complete chunks before the requested range.
    if (indices.length !== 0 && indices[indices.length - 1] >= startIndex) {
      break
    }
    chunkIndex++
  }

  for (; chunkIndex < chunks.length; chunkIndex++) {
    const chunk = chunks[chunkIndex]
    if (chunk.indices.length === 0) continue
    if (chunk.indices[0] > endIndex) break
    const values = chunk[channel]
    // Chunks are sorted, so binary search avoids rescanning samples before the range.
    let sampleIndex = lowerBound(chunk.indices, startIndex)

    for (; sampleIndex < chunk.indices.length; sampleIndex++) {
      const index = chunk.indices[sampleIndex]
      if (index > endIndex) break
      const value = values[sampleIndex]

      if (baseline === null) {
        // A scan begins by assuming its first in-range sample is the baseline.
        baseline = value
      }

      if (activePeak !== null) {
        if (value <= baseline + options.returnDeviation) {
          // Wait for the configured number of return samples before ending the peak.
          activePeak.pendingBelow.push({ index, value })
          if (
            activePeak.pendingBelow.length >= options.endConfirmationSamples
          ) {
            recordPeak(activePeak)
            // Only confirmed return samples are allowed to move the baseline.
            for (const pending of activePeak.pendingBelow) {
              baseline +=
                (pending.value - baseline) * options.baselineLearningRate
              remember(pending)
            }
            activePeak = null
          }
        } else {
          // A rebound means the earlier below-threshold samples were part of the peak.
          activePeak.pendingBelow = []
          activePeak.lastAboveIndex = index
          activePeak.maxValue = Math.max(activePeak.maxValue, value)
          if (
            index - activePeak.startIndex >=
            options.stuckPeakDurationIndices
          ) {
            // Cap an unusually long peak, then re-anchor the detector at this sample.
            recordPeak(activePeak)
            baseline = value
            activePeak = null
            historyCount = 0
            historyCursor = 0
            remember({ index, value })
          }
        }
        continue
      }

      if (value - baseline >= options.triggerDeviation) {
        // A sufficiently large positive deviation starts a peak.
        let peakStartIndex = index
        for (let offset = 1; offset <= historyCount; offset++) {
          const historyPosition =
            (historyCursor - offset + history.length) % history.length
          const previous = history[historyPosition]
          // Extend onset backward through recent samples above the onset threshold.
          if (previous.value <= baseline + options.onsetDeviation) break
          peakStartIndex = previous.index
        }
        activePeak = {
          startIndex: peakStartIndex,
          lastAboveIndex: index,
          maxValue: value,
          baselineValue: baseline,
          pendingBelow: [],
        }
        continue
      }

      // Learn ordinary values slowly. Downward values always adjust the baseline,
      // while positive values only do so when they are below the peak trigger.
      if (value - baseline < options.triggerDeviation) {
        baseline += (value - baseline) * options.baselineLearningRate
      }
      remember({ index, value })
    }
  }

  // A peak still active at the range end is recorded rather than discarded.
  if (activePeak !== null) {
    recordPeak(activePeak)
  }

  return peaks
}

/**
 * Detects peaks in sensor data across two channels within a specified index range, using the provided peak detection options for each channel.
 * @param chunks - An array of sensor sample chunks containing the data to be scanned.
 * @param fromIndex - The starting index of the range to scan for peaks.
 * @param toIndex - The ending index of the range to scan for peaks.
 * @param options - An object containing the peak detection options for each channel.
 * @returns A ChannelPeakMaps object containing the detected peaks for each channel, where the key is the start index of the peak and the value is the corresponding DetectedPeak object.
 */
export function detectPeaks(
  chunks: SensorSampleChunk[],
  fromIndex: number,
  toIndex: number,
  options: { ch1: PeakDetectionOptions; ch2: PeakDetectionOptions },
): ChannelPeakMaps {
  // Reject invalid ranges before they reach binary search and channel scanning.
  if (!Number.isFinite(fromIndex) || !Number.isFinite(toIndex)) {
    throw new RangeError("Peak detection indices must be finite numbers")
  }

  const detectionOptions = options.ch2
  const ch1DetectionOptions = options.ch1

  const startIndex = Math.min(fromIndex, toIndex)
  const endIndex = Math.max(fromIndex, toIndex)

  // Scan each sensor independently because each channel has its own thresholds.
  return {
    ch1: scanChannel(chunks, "ch1", startIndex, endIndex, ch1DetectionOptions),
    ch2: scanChannel(chunks, "ch2", startIndex, endIndex, detectionOptions),
  }
}
