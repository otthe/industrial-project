import ReactECharts from "echarts-for-react"
import type { Annotation, SensorOverview } from "../types"
import { store } from "../store"
import { annotationsAtom, creatingTimestampAtom, firstTimestampAtom, secondTimestampAtom } from "../atoms"
import { useSetAtom } from "jotai"

interface SensorChartProps {
  data: SensorOverview
}

export default function SensorChart({ data }: SensorChartProps) {
  const setAnnotations = useSetAtom(annotationsAtom);
  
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
      if(store.get(creatingTimestampAtom)) {
        if(!store.get(firstTimestampAtom)) {
          store.set(firstTimestampAtom, params.value[0]) // set first timestamp value
          console.log("select a second timestamp")
        } else {
          store.set(secondTimestampAtom, params.value[0]) // set second timestamp value
          //TODO: create new annotation with timestamps
          const newAnnotation: Annotation = {
            title: "testTitle",
            startTime: store.get(firstTimestampAtom)!,
            endTime: store.get(secondTimestampAtom)!,
            comment: "testComment",
          }
          setAnnotations((prev) => [...prev, newAnnotation])
          console.log("created a new timestamp")

          // reset creation tool & timestamps
          store.set(creatingTimestampAtom, false) 
          store.set(firstTimestampAtom, null)
          store.set(secondTimestampAtom, null)
        }
      }
      console.log("clicked: ", params.name, params.value)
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
