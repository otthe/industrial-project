const SAMPLE_RATE_HZ = 50_000

/**
 * Formats a sample index into a time string in the format "HH:MM:SS.ss", where HH is hours, MM is minutes, SS is seconds, and ss is hundredths of a second.
 * @param sampleIndex - The sample index to be formatted into a time string.
 * @returns A string representing the formatted time corresponding to the given sample index.
 */
export function formatSampleTime(sampleIndex: number) {
  const totalSeconds = sampleIndex / SAMPLE_RATE_HZ
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = (totalSeconds % 60).toFixed(2).padStart(5, "0")

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${seconds}`
}
