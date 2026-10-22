import ReactECharts from "echarts-for-react"
import { forwardRef, useImperativeHandle, useMemo, useState } from "react"
import {
  creatingTimestampAtom,
  firstTimestampAtom,
  secondTimestampAtom,
} from "../atoms"
import { useAtomValue, useSetAtom } from "jotai"
import type { SensorSampleChunk } from "../types"

export interface SensorChartHandle {
  appendChunks(chunks: SensorSampleChunk[]): void
  clear(): void
}

const SensorChart = forwardRef<SensorChartHandle>(function SensorChart(_props, ref) {
  const setFirstTimestamp = useSetAtom(firstTimestampAtom);
  const firstTimestamp = useAtomValue(firstTimestampAtom)
  const setSecondTimestamp = useSetAtom(secondTimestampAtom);
  const creatingTimestamp = useAtomValue(creatingTimestampAtom);
  const [chunks, setChunks] = useState<SensorSampleChunk[]>([])

  useImperativeHandle(ref, () => ({
    appendChunks(newChunks) {
      setChunks((current) => [...current, ...newChunks])
    },
    clear() {
      setChunks([])
    },
  }), [])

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
      name: "Sample index",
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
        filterMode: "filter",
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
    click: (params: { value?: unknown }) => {
      if (!creatingTimestamp || !Array.isArray(params.value) || typeof params.value[0] !== "number") {
        return
      }

      if (firstTimestamp === null) {
        setFirstTimestamp(params.value[0])
        console.log("select a second timestamp")
      } else {
        setSecondTimestamp(params.value[0])
      }
    },
  }

  return (
    <ReactECharts
      option={option}
      onEvents={onEvents}
      style={{
        width: "100%",
        height: "600px",
      }}
    />
  )
})

export default SensorChart
