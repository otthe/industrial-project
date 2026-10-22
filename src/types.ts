export type Annotation = {
    title: string;
    startTime: SampleTimestamp;
    endTime: SampleTimestamp;
    comment: string;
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