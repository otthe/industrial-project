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
import { predictVolume } from "../scripts/predictVolume"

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
            <StatisticBox title="Peaks ch1" items={[data.peaks.ch1]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Peaks ch2" items={[data.peaks.ch2]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Operation length" items={[data.time]} />
          </Grid>

          <Grid size={12}>
            <p>Classification results (Peaks)</p>
          </Grid>
          <Grid size={4}>
            <StatisticBox
              title="Small ch2"
              items={[totalStats.classifierResults.ch2.small]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Medium ch2"
              items={[totalStats.classifierResults.ch2.medium]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Large ch2"
              items={[totalStats.classifierResults.ch2.large]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Small ch1"
              items={[totalStats.classifierResults.ch1.small]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Medium ch1"
              items={[totalStats.classifierResults.ch1.medium]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Large ch1"
              items={[totalStats.classifierResults.ch1.large]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>
          <Grid size={4}>
            <StatisticBox
              title="Total tumor volume"
              items={[
                predictVolume({
                  small: totalStats.classifierResults.ch2.small,
                  medium: totalStats.classifierResults.ch2.medium,
                  large: totalStats.classifierResults.ch2.large,
                }).toFixed(3),
              ]}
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
            <StatisticBox title="Starts" items={[`${startTime} `]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Ends" items={[`${endTime}`]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="Length" items={[length]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="CH1 peaks" items={[peakCounts.peaks.ch1]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox title="CH2 peaks" items={[peakCounts.peaks.ch2]} />
          </Grid>
          <Grid size={4}>
            <StatisticBox
              title="Tumor volume"
              items={[
                predictVolume({
                  small: peakCounts.classifierResults.ch2.small,
                  medium: peakCounts.classifierResults.ch2.medium,
                  large: peakCounts.classifierResults.ch2.large,
                }).toFixed(3),
              ]}
            />
          </Grid>
          <Grid size={12}>
            <p>Classification results (Peaks)</p>
          </Grid>
          <Grid size={4}>
            <StatisticBox
              title="Small ch2"
              items={[peakCounts.classifierResults.ch2.small]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Medium ch2"
              items={[peakCounts.classifierResults.ch2.medium]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Large ch2"
              items={[peakCounts.classifierResults.ch2.large]}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Small ch1"
              items={[peakCounts.classifierResults.ch1.small]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Medium ch1"
              items={[peakCounts.classifierResults.ch1.medium]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>

          <Grid size={4}>
            <StatisticBox
              title="Large ch1"
              items={[peakCounts.classifierResults.ch1.large]}
              textColor="gray"
              titleSize={16}
            />
          </Grid>
        </Grid>
      </Box>
    )
  }
}
