type Concentration = "m" | "h"

interface predictVolumeProps {
  small: number
  medium: number
  large: number
}

/**
 * Predicts the volume of a sample based on the number of detected peaks in different size categories.
 * The function calculates a score based on the number of medium and large peaks relative to the total number of peaks.
 * It then determines the concentration level (medium or high) based on this score and uses predefined constants to estimate the volume.
 * @param param0 - An object containing the counts of small, medium, and large peaks.
 * @returns The estimated volume of the sample.
 */
export const predictVolume = ({
  small,
  medium,
  large,
}: predictVolumeProps): number => {
  const totalPeaks = small + medium + large

  if (totalPeaks === 0) {
    return 0
  }

  // Detect consentration from the peaks
  const score = (medium + 2 * large) / totalPeaks

  const concentration: Concentration = score >= 0.487 ? "h" : "m"
  const peaksPerMl = concentration === "m" ? 48.4759 : 129.1707

  // Count volume
  const volume = totalPeaks / peaksPerMl

  return volume
}
