const SAMPLE_RATE_HZ = 50_000

export function formatSampleTime(sampleIndex: number) {
  const totalSeconds = sampleIndex / SAMPLE_RATE_HZ
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = (totalSeconds % 60).toFixed(2).padStart(5, "0")

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${seconds}`
}
