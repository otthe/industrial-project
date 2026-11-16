import type { PeakClassificationResults } from "./scripts/classification"

export type Annotation = {
  title: string
  startTime: SampleTimestamp
  endTime: SampleTimestamp
  comment: string
  id: string
}

export interface SampleTimestamp {
  time: string
  index: number
}

export interface SensorSampleChunk {
  indices: Float64Array
  ch1: Uint16Array
  ch2: Uint16Array
}

export interface CdatReadSummary {
  written: number
}

export type Stats = {
  peaks: {
    ch1: number
    ch2: number
  }
  time: string
  classifierResults: PeakClassificationResults
}
