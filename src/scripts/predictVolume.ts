const B0 = 0.866
const B1 = 0.005999

export const countVolume = ({
  sm,
  md,
  lg,
}: {
  sm: number
  md: number
  lg: number
}): number => {
  return B0 + B1 * (sm + md + lg)
}
