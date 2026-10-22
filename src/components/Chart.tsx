import ReactECharts from "echarts-for-react"
import { Box } from "@mui/material"
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import { formatSampleTime } from "../scripts/sampleTime"
import type { SampleTimestamp, SensorSampleChunk } from "../types"
import { useStore } from "jotai"
import { firstTimestampAtom, secondTimestampAtom } from "../atoms"

export interface SensorChartHandle {
  appendChunks(chunks: SensorSampleChunk[]): void
  clear(): void
  setViewRange(startIndex: number, endIndex: number): void
}

interface DataZoomEvent {
  start?: number
  end?: number
  startValue?: number
  endValue?: number
  batch?: DataZoomEvent[]
}

const SensorChart = forwardRef<SensorChartHandle>(
  function SensorChart(_props, ref) {
    const chartRef = useRef<ReactECharts>(null)
    const [chunks, setChunks] = useState<SensorSampleChunk[]>([])
    const dataExtentRef = useRef<[number, number] | null>(null)
    const viewedRangeRef = useRef<[number, number] | null>(null)
    const store = useStore()

    function createSampleTimestamp(index: number): SampleTimestamp {
      return { time: formatSampleTime(index), index }
    }

    const useViewedArea = () => {
      const range = viewedRangeRef.current
      if (range === null) return

      const startIndex = Math.min(range[0], range[1])
      const endIndex = Math.max(range[0], range[1])
      store.set(firstTimestampAtom, createSampleTimestamp(startIndex))
      store.set(secondTimestampAtom, createSampleTimestamp(endIndex))
    }

    useImperativeHandle(
      ref,
      () => ({
        appendChunks(newChunks) {
          const previousExtent = dataExtentRef.current
          const wasShowingFullExtent =
            previousExtent !== null &&
            viewedRangeRef.current !== null &&
            viewedRangeRef.current[0] === previousExtent[0] &&
            viewedRangeRef.current[1] === previousExtent[1]

          for (const chunk of newChunks) {
            if (chunk.indices.length === 0) continue
            const firstIndex = chunk.indices[0]
            const lastIndex = chunk.indices[chunk.indices.length - 1]
            if (dataExtentRef.current === null) {
              dataExtentRef.current = [firstIndex, lastIndex]
            } else {
              dataExtentRef.current[0] = Math.min(
                dataExtentRef.current[0],
                firstIndex,
              )
              dataExtentRef.current[1] = Math.max(
                dataExtentRef.current[1],
                lastIndex,
              )
            }
          }

          if (wasShowingFullExtent || viewedRangeRef.current === null) {
            viewedRangeRef.current = dataExtentRef.current
              ? [...dataExtentRef.current]
              : null
          }
          setChunks((current) => [...current, ...newChunks])
        },
        clear() {
          setChunks([])
          dataExtentRef.current = null
          viewedRangeRef.current = null
        },
        setViewRange(startIndex, endIndex) {
          const start = Math.min(startIndex, endIndex)
          const end = Math.max(startIndex, endIndex)
          chartRef.current?.getEchartsInstance().dispatchAction({
            type: "dataZoom",
            startValue: start,
            endValue: end,
          })
          viewedRangeRef.current = [start, end]
        },
      }),
      [],
    )

    const { ch1Data, ch2Data } = useMemo(() => {
      const ch1: Array<[number, number]> = []
      const ch2: Array<[number, number]> = []
      for (const chunk of chunks) {
        for (let i = 0; i < chunk.indices.length; i++) {
          ch1.push([chunk.indices[i], chunk.ch1[i]])
          ch2.push([chunk.indices[i], chunk.ch2[i]])
        }
      }
      return { ch1Data: ch1, ch2Data: ch2 }
    }, [chunks])

    const option = {
      animation: false,

      tooltip: {
        trigger: "axis",
      },

      legend: {
        data: ["CH1", "CH2"],
      },

      xAxis: {
        type: "value",
        name: "Time (hh:mm:ss.mm)",
        axisLabel: {
          formatter: (sampleIndex: number) => formatSampleTime(sampleIndex),
        },
      },

      yAxis: {
        type: "value",
        name: "Value",
        min: 200,
        max: 1600,
      },

      dataZoom: [
        {
          type: "inside",
          filterMode: "filter",
        },
        {
          type: "slider",
          showDataShadow: true,
          height: 40,
          bottom: 10,
          filterMode: "filter",
          sampling: "minmax",
          labelFormatter: (sampleIndex: number) =>
            formatSampleTime(sampleIndex),
          dataBackground: {
            lineStyle: { color: "#607d8b", width: 1 },
            areaStyle: { color: "rgba(96, 125, 139, 0.18)" },
          },
          selectedDataBackground: {
            lineStyle: { color: "#1976d2", width: 1 },
            areaStyle: { color: "rgba(25, 118, 210, 0.28)" },
          },
        },
      ],

      series: [
        {
          name: "CH1",
          type: "line",
          showSymbol: false,
          sampling: "minmax",
          data: ch1Data,
        },
        {
          name: "CH2",
          type: "line",
          showSymbol: false,
          sampling: "minmax",
          data: ch2Data,
        },
      ],
    }

    const onEvents = {
      datazoom: (event: DataZoomEvent) => {
        useViewedArea()
        const zoom = event.batch?.[0] ?? event
        if (
          typeof zoom.startValue === "number" &&
          typeof zoom.endValue === "number"
        ) {
          viewedRangeRef.current = [zoom.startValue, zoom.endValue]
          return
        }

        const extent = dataExtentRef.current
        if (
          extent !== null &&
          typeof zoom.start === "number" &&
          typeof zoom.end === "number"
        ) {
          const span = extent[1] - extent[0]
          viewedRangeRef.current = [
            extent[0] + (span * zoom.start) / 100,
            extent[0] + (span * zoom.end) / 100,
          ]
        }
      },
    }

    return (
      <Box sx={{ position: "relative", width: "100%", height: 600 }}>
        <ReactECharts
          ref={chartRef}
          option={option}
          onEvents={onEvents}
          style={{
            width: "100%",
            height: "100%",
          }}
        />
      </Box>
    )
  },
)

export default SensorChart
