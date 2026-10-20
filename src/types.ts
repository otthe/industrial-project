export interface SensorOverview {
  ch1Max: Uint16Array
  ch2Max: Uint16Array
  bucketCount: number
  sampleCount: number
}

export type Annotation = {
    title: string;
    startTime: number;
    endTime: number;
    comment: string;
}