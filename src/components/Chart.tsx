import ReactECharts from "echarts-for-react"
import type { SensorOverview } from "../types"
import { creatingTimestampAtom, firstTimestampAtom, secondTimestampAtom } from "../atoms"
import { useAtomValue, useSetAtom } from "jotai"

interface SensorChartProps {
  data: SensorOverview
}

export default function SensorChart({ data }: SensorChartProps) {
  const setFirstTimestamp = useSetAtom(firstTimestampAtom);
  const firstTimestamp = useAtomValue(firstTimestampAtom)

  const setSecondTimestamp = useSetAtom(secondTimestampAtom);
  
  const creatingTimestamp = useAtomValue(creatingTimestampAtom);
  
  const ch1Data = Array.from(data.ch1Max, (value, index) => [index, value])

  const ch2Data = Array.from(data.ch2Max, (value, index) => [index, value])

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
      name: "Bucket",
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
      },
      {
        type: "slider",
      },
    ],

    series: [
      {
        name: "CH1",
        type: "line",
        showSymbol: false,
        data: ch1Data,
      },
      {
        name: "CH2",
        type: "line",
        showSymbol: false,
        data: ch2Data,
      },
    ],
  }

  const onEvents = {
    click: (params: any) => {
      console.log("clicked: ", params.name, params.value)
      if(creatingTimestamp) {
        if(!firstTimestamp) {
          setFirstTimestamp(params.value[0]) // set first timestamp
          console.log("select a second timestamp")
        } else {
          setSecondTimestamp(params.value[0]) // set second timestamp
        }
      }
    },
  }

  return (
    <ReactECharts
      option={option}
      onEvents={onEvents}
      notMerge
      style={{
        width: "100%",
        height: "600px",
      }}
    />
  )
}
