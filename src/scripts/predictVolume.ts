type Concentration = "m" | "h"

interface predictVolumeProps {
  small: number
  medium: number
  large: number
}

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
