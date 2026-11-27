import style from "./dashboard.module.css"
import CdatUploader from "../../components/CdatUploader"
import SensorChart from "../../components/Chart/Chart"
import Notes from "../../components/Notes"
import Statistics from "../../components/Statistics"
import { AppBar, Box, Stack, Toolbar, Typography } from "@mui/material"
import { useCallback, useEffect, useRef, useState } from "react"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import type { SensorChartHandle } from "../../components/Chart/Chart"
import type { SensorSampleChunk } from "../../types"
import {
  classificationSettingsAtom,
  chartHeightAtom,
  peakDetectionSettingsAtom,
  resetSensorSelectionAtom,
  totalStatsAtom,
} from "../../atoms"
import ChannelControls, {
  type ChannelVisibility,
  type Channel,
} from "../../components/ChannelControls"
import CreateReportButton from "../../components/Report/CreateReportButton"
import ReportDialog from "../../components/Report/ReportDialog"
import { detectPeaks } from "../../scripts/peakDetection"
import { formatSampleTime } from "../../scripts/sampleTime"
import {
  classifyPeaks,
  DEFAULT_CLASSIFICATION_RES,
} from "../../scripts/classification"
import SettingsButton from "../../components/Settings/SettingsButton"
import { Settings } from "../../components/Settings/Settings"

export default function Dashboard() {
  const peakOptions = useAtomValue(peakDetectionSettingsAtom)
  const classificationOptions = useAtomValue(classificationSettingsAtom)
  const [hasStartedProcessing, setHasStartedProcessing] = useState(false)
  const [totalStats, setTotalStats] = useAtom(totalStatsAtom)
  const setChartHeight = useSetAtom(chartHeightAtom)
  const [chunks, setChunks] = useState<SensorSampleChunk[]>([])
  const chunksRef = useRef<SensorSampleChunk[]>([])
  const chartRef = useRef<SensorChartHandle>(null)
  const resetSensorSelection = useSetAtom(resetSensorSelectionAtom)

  const [visible, setVisible] = useState<ChannelVisibility>({
    CH1: true,
    CH2: true,
  })
  const [markerLinesVisible, setMarkerLinesVisible] =
    useState<ChannelVisibility>({
      CH1: false,
      CH2: false,
    })

  function handleVisibilityChange(channel: Channel, checked: boolean) {
    setVisible((current) => ({
      ...current,
      [channel]: checked,
    }))

    chartRef.current?.setChannelVisible(channel, checked)
  }

  function handleMarkerLinesChange(channel: Channel, checked: boolean) {
    setMarkerLinesVisible((current) => ({
      ...current,
      [channel]: checked,
    }))

    chartRef.current?.setMarkerLinesVisible(channel, checked)
  }

  const countTotalStats = useCallback(() => {
    const dataChunks = chunksRef.current
    const nonEmptyChunks = dataChunks.filter(
      (chunk) => chunk.indices.length > 0,
    )
    if (nonEmptyChunks.length === 0) return

    const firstIndex = nonEmptyChunks[0].indices[0]
    const lastChunk = nonEmptyChunks[nonEmptyChunks.length - 1]
    const lastIndex = lastChunk.indices[lastChunk.indices.length - 1]
    const peaks = detectPeaks(dataChunks, firstIndex, lastIndex, peakOptions)
    const [classifierResults, maxHeight] = classifyPeaks(
      peaks,
      classificationOptions,
    )
    setChartHeight(maxHeight)
    setTotalStats({
      peaks: { ch1: peaks.ch1.size, ch2: peaks.ch2.size },
      time: formatSampleTime(lastIndex - firstIndex),
      classifierResults,
    })
  }, [classificationOptions, peakOptions, setChartHeight, setTotalStats])

  useEffect(() => {
    countTotalStats()
  }, [countTotalStats])

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100dvh",
        width: "100%",
        bgcolor: "#F1F5F9",
      }}
    >
      <ReportDialog chunks={chunks} />
      <Settings />
      <AppBar position="static" sx={{ bgcolor: "white" }}>
        <Toolbar
          sx={{
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h4" sx={{ color: "black" }}>
            ICT 2026
          </Typography>
          <div className={style.topbarButtons}>
            <CdatUploader
              onProcessingStarted={() => {
                setHasStartedProcessing(true)
                chunksRef.current = []
                setChunks([])
                setTotalStats({
                  peaks: { ch1: 0, ch2: 0 },
                  time: "00:00:00.00",
                  classifierResults: DEFAULT_CLASSIFICATION_RES,
                })
                chartRef.current?.clear()
                resetSensorSelection()
              }}
              onProcessingFailed={() => {
                chunksRef.current = []
                setChunks([])
                setTotalStats({
                  peaks: { ch1: 0, ch2: 0 },
                  time: "00:00:00.00",
                  classifierResults: DEFAULT_CLASSIFICATION_RES,
                })
                chartRef.current?.clear()
              }}
              onSamplesDecoded={(newChunks: SensorSampleChunk[]) => {
                const nextChunks = [...chunksRef.current, ...newChunks]
                chunksRef.current = nextChunks
                setChunks(nextChunks)
                chartRef.current?.appendChunks(newChunks)
              }}
              onProcessingComplete={countTotalStats}
            />
            <CreateReportButton />
            <SettingsButton />
          </div>
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            width: "30%",
            maxWidth: 400,
          }}
        >
          {hasStartedProcessing && (
            <Notes
              onLocateAnnotation={(startIndex, endIndex) =>
                chartRef.current?.setViewRange(startIndex, endIndex)
              }
            />
          )}
        </Box>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "70%",
            boxSizing: "border-box",
            gap: 2,
            padding: 2,
          }}
        >
          <Box
            sx={{
              bgcolor: "white",
              borderRadius: 5,
              width: "100%",
            }}
          >
            <SensorChart ref={chartRef} />
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
              }}
            >
              <ChannelControls
                visible={visible}
                onChange={handleVisibilityChange}
                markerLinesVisible={markerLinesVisible}
                onMarkerLinesChange={handleMarkerLinesChange}
              />
            </Box>
          </Box>

          <Stack
            direction="row"
            spacing={2}
            sx={{
              justifyContent: "space-between",
              width: "100%",
              height: "100vh",
              flex: 1,
            }}
          >
            <Box
              sx={{
                display: "flex",
                height: "100%",
                width: "100%",
                bgcolor: "white",
                borderRadius: 5,
              }}
            >
              {totalStats && <Statistics data={totalStats} />}
            </Box>
            <Box
              sx={{
                display: "flex",
                height: "100%",
                width: "100%",
                bgcolor: "white",
                borderRadius: 5,
              }}
            >
              <Statistics />
            </Box>
          </Stack>
        </Box>
      </Box>
    </Box>
  )
}
