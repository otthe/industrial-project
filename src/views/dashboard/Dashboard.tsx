import CdatUploader from "../../components/CdatUploader"
import SensorChart from "../../components/Chart"
import type { CdatReadSummary } from "../../types"
import Notes from "../../components/Notes"
import Statistics from "../../components/Statistics"
import { Box } from "@mui/material"
import { useRef, useState } from "react"
import { useSetAtom } from "jotai"
import type { SensorChartHandle } from "../../components/Chart"
import type { SensorSampleChunk } from "../../types"
import { resetSensorSelectionAtom } from "../../atoms"
import ChannelControls, {
  type ChannelVisibility, 
  type Channel
} from "../../components/ChannelControls"

export default function Dashboard() {
  const [hasStartedProcessing, setHasStartedProcessing] = useState(false)
  const [summary, setSummary] = useState<CdatReadSummary | null>(null)
  const chartRef = useRef<SensorChartHandle>(null)
  const resetSensorSelection = useSetAtom(resetSensorSelectionAtom)
  
  const [visible, setVisible] = useState<ChannelVisibility>({
    CH1: true,
    CH2: true,
  })

  function handleVisibilityChange(channel: Channel, checked: boolean) {
    setVisible((current) => ({
      ...current,
      [channel]: checked,
    }))

    chartRef.current?.setChannelVisible(channel, checked)
  }

  return (
    <Box sx={{
      display: "flex",
      flexDirection: "column",
      height: "100%",
      width: "100%"
    }}>
      <h1>ICT 2026</h1>
      <CdatUploader
        onProcessingStarted={() => {
          setHasStartedProcessing(true)
          setSummary(null)
          chartRef.current?.clear()
          resetSensorSelection()
        }}
        onProcessingFailed={() => chartRef.current?.clear()}
        onSamplesDecoded={(chunks: SensorSampleChunk[]) => chartRef.current?.appendChunks(chunks)}
        onProcessingComplete={setSummary}
      />

      <Box sx={{
        display: "flex",
        flexDirection: "row"
      }}>
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          width: "30vw",
          maxWidth: 400
        }}>
          {hasStartedProcessing && (
            <Notes
              onLocateAnnotation={(startIndex, endIndex) =>
                chartRef.current?.setViewRange(startIndex, endIndex)
              }
            />
          )}
        </Box>
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          width: "70vw"
        }}>
          <SensorChart ref={chartRef} />
          <Box sx={{
            display: "flex",
            justifyContent: "center"
          }}>
            <ChannelControls 
              visible={visible} 
              onChange={handleVisibilityChange}
            />
          </Box>
          <Box sx={{
            display: "flex",
            flexDirection: "row",
            height: "25vw",
          }}>
            {summary && <Statistics data={summary}/>}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
