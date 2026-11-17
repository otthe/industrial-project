import StatisticBox from "./StatisticBox"
import type { Stats } from "../types"
import { Box, Grid, Typography } from "@mui/material"
import { useAtomValue } from "jotai"
import {
  firstTimestampAtom,
  peakCountsAtom,
  secondTimestampAtom,
  totalStatsAtom,
} from "../atoms"
import { formatSampleTime } from "../scripts/sampleTime"

interface StatisticsProps {
  data?: Stats
}

export default function Statistics({ data }: StatisticsProps) {
  const firstTimestamp = useAtomValue(firstTimestampAtom)
  const secondTimestamp = useAtomValue(secondTimestampAtom)
  const peakCounts = useAtomValue(peakCountsAtom)
  const startTime = formatSampleTime(firstTimestamp?.index ?? 0)
  const endTime = formatSampleTime(secondTimestamp?.index ?? 0)
  const totalStats = useAtomValue(totalStatsAtom)

  const length =
    firstTimestamp === null || secondTimestamp === null
      ? 0
      : formatSampleTime(secondTimestamp.index - firstTimestamp.index)
  if (data) {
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
            <StatisticBox title="Peaks ch1" value={data.peaks.ch1} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Peaks ch2" value={data.peaks.ch2} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Operation length" value={data.time} />
          </Grid>
          <Grid size={6}>
            <p>Classification results</p>
            <StatisticBox
              title="Small ch1"
              value={totalStats.classifierResults.ch1.small}
            />
            <StatisticBox
              title="Small ch2"
              value={totalStats.classifierResults.ch2.small}
            />
          </Grid>
          <Grid size={6}>
            <StatisticBox
              title="Medium ch1"
              value={totalStats.classifierResults.ch1.medium}
            />
            <StatisticBox
              title="Medium ch2"
              value={totalStats.classifierResults.ch2.medium}
            />
          </Grid>
          <Grid size={6}>
            <StatisticBox
              title="Large ch1"
              value={totalStats.classifierResults.ch1.large}
            />
            <StatisticBox
              title="Large ch2"
              value={totalStats.classifierResults.ch2.large}
            />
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
            <StatisticBox title="Starts" value={`${startTime} `} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Ends" value={`${endTime}`} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Length" value={length} />
          </Grid>
          <Grid size={6}>
            <StatisticBox title="CH1 peaks" value={peakCounts.peaks.ch1} />
          </Grid>
          <Grid size={6}>
            <StatisticBox title="CH2 peaks" value={peakCounts.peaks.ch2} />
          </Grid>
          <Grid size={6}>
            <p>Classification results</p>
            <StatisticBox
              title="Small ch1"
              value={peakCounts.classifierResults.ch1.small}
            />
            <StatisticBox
              title="Small ch2"
              value={peakCounts.classifierResults.ch2.small}
            />
          </Grid>
          <Grid size={6}>
            <StatisticBox
              title="Medium ch1"
              value={peakCounts.classifierResults.ch1.medium}
            />
            <StatisticBox
              title="Medium ch2"
              value={peakCounts.classifierResults.ch2.medium}
            />
          </Grid>
          <Grid size={6}>
            <StatisticBox
              title="Large ch1"
              value={peakCounts.classifierResults.ch1.large}
            />
            <StatisticBox
              title="Large ch2"
              value={peakCounts.classifierResults.ch2.large}
            />
          </Grid>
        </Grid>
      </Box>
    )
  }
}
