import ReactECharts from "echarts-for-react"
import type { SensorOverview } from "../types"

interface SensorChartProps {
  data: SensorOverview
}

export default function SensorChart({ data }: SensorChartProps) {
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

  return (
    <ReactECharts
      option={option}
      notMerge
      style={{
        width: "100%",
        height: "600px",
      }}
    />
  )
}
