import StatisticBox from "./StatisticBox"
import type { CdatReadSummary } from "../types"
import { Box, Grid, Typography } from "@mui/material"
import { useAtomValue } from "jotai"
import {
  firstTimestampAtom,
  peakCountsAtom,
  secondTimestampAtom,
} from "../atoms"

interface StatisticsProps {
  data: CdatReadSummary
  type: "all" | "area"
}

export default function Statistics({ data, type }: StatisticsProps) {
  const firstTimestamp = useAtomValue(firstTimestampAtom)
  const secondTimestamp = useAtomValue(secondTimestampAtom)
  const peakCounts = useAtomValue(peakCountsAtom)
  const selectedRange =
    firstTimestamp === null || secondTimestamp === null
      ? "Select a range"
      : `${Math.min(firstTimestamp.index, secondTimestamp.index)}–${Math.max(firstTimestamp.index, secondTimestamp.index)}`
  if (type == "all") {
    return (
      <Box
        sx={{
          width: "100%",
          padding: 3,
        }}
      >
        <Typography
          variant="h5"
          sx={{
            color: "black",
            textAlign: "left",
            marginBottom: 2,
            fontWeight: "bold",
          }}
        >
          Statistics
        </Typography>
        <Grid container spacing={1}>
          <Grid size={4}>
            <StatisticBox title="Stat 1" value={data.written} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Sample index range" value="Sample indices" />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Stat3" value="Sample indices" />
          </Grid>
        </Grid>
      </Box>
    )
  } else {
    return (
      <Box
        sx={{
          width: "100%",
          padding: 3,
        }}
      >
        <Typography
          variant="h5"
          sx={{
            color: "black",
            textAlign: "left",
            marginBottom: 2,
            fontWeight: "bold",
          }}
        >
          Selected Area Statistics
        </Typography>
        <Grid container spacing={2}>
          <Grid size={4}>
            <StatisticBox title="Stat 1" value="Sample indices" />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Sample index range" value={selectedRange} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Stat3" value="Sample indices" />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Stat3" value="Sample indices" />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Stat3" value="Sample indices" />
          </Grid>
          <Grid size={6}>
            <StatisticBox title="CH1 peaks" value={peakCounts?.ch1 ?? "—"} />
          </Grid>
          <Grid size={6}>
            <StatisticBox title="CH2 peaks" value={peakCounts?.ch2 ?? "—"} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Stat3" value="Sample indices" />
          </Grid>
        </Grid>
      </Box>
    )
  }
}
