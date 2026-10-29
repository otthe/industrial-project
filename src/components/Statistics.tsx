import StatisticBox from "./StatisticBox"
import type { CdatReadSummary } from "../types"
import { Box, Grid, Typography } from "@mui/material"
import { useAtomValue } from "jotai"
import { firstTimestampAtom, peakCountsAtom, secondTimestampAtom } from "../atoms"

interface StatisticsProps {
  data: CdatReadSummary
}

export default function Statistics({ data }: StatisticsProps) {
  const firstTimestamp = useAtomValue(firstTimestampAtom)
  const secondTimestamp = useAtomValue(secondTimestampAtom)
  const peakCounts = useAtomValue(peakCountsAtom)
  const selectedRange = firstTimestamp === null || secondTimestamp === null
    ? "Select a range"
    : `${Math.min(firstTimestamp.index, secondTimestamp.index)}–${Math.max(firstTimestamp.index, secondTimestamp.index)}`
  return (
    <Box
      sx={{
        width: "50%",
        paddingLeft: 10,
      }}
    >
      <Grid container spacing={2}>
        <Grid size={6}>
          <Typography
            variant="h5"
            sx={{
              color: "black",
              textAlign: "left",
            }}
          >
            Statistics
          </Typography>
        </Grid>
        <Grid size={6}>
          <Typography
            variant="h5"
            sx={{
              color: "black",
              textAlign: "left",
            }}
          >
            Selected Area Statistics
          </Typography>
        </Grid>
        <Grid size={6}>
          <StatisticBox title="Stat 1" value={data.written} />
        </Grid>
        <Grid size={6}>
          <StatisticBox
            title="Sample index range"
            value={selectedRange}
          />
        </Grid>
        <Grid size={6}>
          <StatisticBox title="CH1 peaks" value={peakCounts?.ch1 ?? "—"} />
        </Grid>
        <Grid size={6}>
          <StatisticBox title="CH2 peaks" value={peakCounts?.ch2 ?? "—"} />
        </Grid>
        <Grid size={6}>
          <StatisticBox title="Stat3" value="Sample indices" />
        </Grid>
      </Grid>
    </Box>
  )
}
