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

function lowerBound(indices: Float64Array, value: number) {
  let low = 0
  let high = indices.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (indices[middle] < value) low = middle + 1
    else high = middle
  }
  return low
}

function scanChannel(
  chunks: SensorSampleChunk[],
  channel: "ch1" | "ch2",
  startIndex: number,
  endIndex: number,
  options: PeakDetectionOptions,
) {
  const peaks = new Map<number, DetectedPeak>()
  const history: Sample[] = new Array(options.lookbackSamples)
  let historyCount = 0
  let historyCursor = 0
  let baseline: number | null = null
  let activePeak: ActivePeak | null = null

  const remember = (sample: Sample) => {
    history[historyCursor] = sample
    historyCursor = (historyCursor + 1) % history.length
    historyCount = Math.min(historyCount + 1, history.length)
  }

  const recordPeak = (peak: ActivePeak) => {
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
    let sampleIndex = lowerBound(chunk.indices, startIndex)

    for (; sampleIndex < chunk.indices.length; sampleIndex++) {
      const index = chunk.indices[sampleIndex]
      if (index > endIndex) break
      const value = values[sampleIndex]

      if (baseline === null) {
        baseline = value
      }

      if (activePeak !== null) {
        if (value <= baseline + options.returnDeviation) {
          activePeak.pendingBelow.push({ index, value })
          if (
            activePeak.pendingBelow.length >= options.endConfirmationSamples
          ) {
            recordPeak(activePeak)
            for (const pending of activePeak.pendingBelow) {
              baseline +=
                (pending.value - baseline) * options.baselineLearningRate
              remember(pending)
            }
            activePeak = null
          }
        } else {
          activePeak.pendingBelow = []
          activePeak.lastAboveIndex = index
          activePeak.maxValue = Math.max(activePeak.maxValue, value)
          if (
            index - activePeak.startIndex >=
            options.stuckPeakDurationIndices
          ) {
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
        let peakStartIndex = index
        for (let offset = 1; offset <= historyCount; offset++) {
          const historyPosition =
            (historyCursor - offset + history.length) % history.length
          const previous = history[historyPosition]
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

      if (Math.abs(value - baseline) < options.triggerDeviation) {
        baseline += (value - baseline) * options.baselineLearningRate
      }
      remember({ index, value })
    }
  }

  if (activePeak !== null) {
    recordPeak(activePeak)
  }

  return peaks
}

export function detectPeaks(
  chunks: SensorSampleChunk[],
  fromIndex: number,
  toIndex: number,
  options: { ch1: PeakDetectionOptions; ch2: PeakDetectionOptions },
): ChannelPeakMaps {
  if (!Number.isFinite(fromIndex) || !Number.isFinite(toIndex)) {
    throw new RangeError("Peak detection indices must be finite numbers")
  }

  const detectionOptions = options.ch2
  const ch1DetectionOptions = options.ch1

  const startIndex = Math.min(fromIndex, toIndex)
  const endIndex = Math.max(fromIndex, toIndex)

  return {
    ch1: scanChannel(chunks, "ch1", startIndex, endIndex, ch1DetectionOptions),
    ch2: scanChannel(chunks, "ch2", startIndex, endIndex, detectionOptions),
  }
}
