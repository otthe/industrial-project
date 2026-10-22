export type Annotation = {
    title: string;
    startTime: number;
    endTime: number;
    comment: string;
}

export interface SensorSampleChunk {
  indices: Float64Array
  ch1: Uint16Array
  ch2: Uint16Array
}

export interface CdatReadSummary {
  written: number
}