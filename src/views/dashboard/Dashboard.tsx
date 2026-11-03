import CdatUploader from "../../components/CdatUploader"
import SensorChart from "../../components/Chart"
import type { CdatReadSummary } from "../../types"
import Notes from "../../components/Notes"
import Statistics from "../../components/Statistics"
import { AppBar, Box, Stack, Toolbar, Typography } from "@mui/material"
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
      minHeight: "100dvh",
      width: "100%",
      bgcolor: "#F1F5F9",
    }}>
      <AppBar position="static" sx={{ bgcolor: "white"}}>
        <Toolbar sx={{ 
          justifyContent: "space-between",
        }}>
          <Typography variant="h4" sx={{color: "black"}}>
            ICT 2026
          </Typography>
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
        </Toolbar>
      </AppBar>

      <Box sx={{
        display: "flex",
        flexDirection: "row"
      }}>
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          width: "30%",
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
          alignItems: "center",
          width: "70%",
          boxSizing: "border-box",
          gap: 2,
          padding: 2
        }}>
          <Box sx={{
            bgcolor: "white",
            borderRadius: 5,
            width: "100%"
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
          </Box>
          
          <Stack direction="row" spacing={2} sx={{
            justifyContent: "space-between",
            width: "100%",
            height: "100vh",
            flex: 1
          }}>
            <Box sx={{
              display: "flex",
              flexDirection: "row",
              height: "100%",
              width: "100%",
              bgcolor: "white",
              borderRadius: 5
            }}>
              {summary && <Statistics data={summary} type="all"/>}
            </Box>
            <Box sx={{
              display: "flex",
              flexDirection: "row",
              height: "100%",
              width: "100%",
              bgcolor: "white",
              borderRadius: 5
            }}>
              {summary && <Statistics data={summary} type="area"/>}
            </Box>
          </Stack>

          
        </Box>
      </Box>
    </Box>
  )
}
