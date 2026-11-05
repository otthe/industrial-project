import ReactECharts from "echarts-for-react"
import { Box } from "@mui/material"
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react"
import { formatSampleTime } from "../scripts/sampleTime"
import type { SampleTimestamp, SensorSampleChunk } from "../types"
import { useStore } from "jotai"
import {
  firstTimestampAtom,
  peakCountsAtom,
  secondTimestampAtom,
} from "../atoms"
import {
  detectPeaks,
  type ChannelPeakMaps,
  type PeakDetectionOptions,
} from "../scripts/peakDetection"

export interface SensorChartHandle {
  appendChunks(chunks: SensorSampleChunk[]): void
  clear(): void
  setViewRange(startIndex: number, endIndex: number): void
  setChannelVisible(channel: "CH1" | "CH2", visible: boolean): void
  detectPeaks(
    fromIndex: number,
    toIndex: number,
    options?: Partial<PeakDetectionOptions>,
  ): ChannelPeakMaps
}

interface DataZoomEvent {
  start?: number
  end?: number
  startValue?: number
  endValue?: number
  batch?: DataZoomEvent[]
}

type Point = [number, number]

function lowerBound(arr: Float64Array, value: number) {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (arr[mid] < value) lo = mid + 1
    else hi = mid
  }
  return lo
}

function createPeakMarkerData(peaks: ChannelPeakMaps["ch1"]) {
  return Array.from(peaks).flatMap(([startIndex, peak]) => [
    { xAxis: startIndex, label: { show: false } },
    { xAxis: peak.endIndex, label: { show: false } },
    [
      {
        xAxis: startIndex,
        yAxis: peak.maxValue,
        name: `${peak.length} samples`,
        label: {
          show: true,
          position: "middle",
          formatter: `${peak.length} samples`,
          backgroundColor: "rgba(255, 255, 255, 0.8)",
          padding: [2, 4],
        },
      },
      {
        xAxis: peak.endIndex,
        yAxis: peak.maxValue,
        symbol: "arrow",
        label: { show: false },
      },
    ],
  ])
}

// Min/max decimation across a sorted list of chunks.
function decimate(
  chunks: SensorSampleChunk[],
  channel: "ch1" | "ch2",
  from: number,
  to: number,
  pixels: number,
): Point[] {
  const out: Point[] = []
  if (chunks.length === 0 || to <= from) return out

  // first chunk whose last index >= from
  let lo = 0
  let hi = chunks.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    const idx = chunks[mid].indices
    if (idx[idx.length - 1] < from) lo = mid + 1
    else hi = mid
  }
  let ci = lo
  if (ci >= chunks.length) return out
  let i = lowerBound(chunks[ci].indices, from)

  const bucketWidth = (to - from) / pixels
  for (let p = 0; p < pixels; p++) {
    const edge = from + (p + 1) * bucketWidth
    let min = Infinity
    let max = -Infinity
    let minX = 0
    let maxX = 0
    let any = false

    while (ci < chunks.length) {
      const idx = chunks[ci].indices
      const vals = chunks[ci][channel]
      while (i < idx.length && idx[i] < edge) {
        const v = vals[i]
        if (v < min) {
          min = v
          minX = idx[i]
        }
        if (v > max) {
          max = v
          maxX = idx[i]
        }
        any = true
        i++
      }
      if (i < idx.length) break
      ci++
      i = 0
    }

    if (any) {
      if (minX === maxX) out.push([minX, min])
      else if (minX < maxX) out.push([minX, min], [maxX, max])
      else out.push([maxX, max], [minX, min])
    }
    if (ci >= chunks.length) break
  }
  return out
}

const SensorChart = forwardRef<SensorChartHandle>(
  function SensorChart(_props, ref) {
    const chartRef = useRef<ReactECharts>(null)
    const chunksRef = useRef<SensorSampleChunk[]>([])
    const peakMapsRef = useRef<ChannelPeakMaps>({
      ch1: new Map(),
      ch2: new Map(),
    })
    const dataExtentRef = useRef<[number, number] | null>(null)
    const viewedRangeRef = useRef<[number, number] | null>(null)
    const redrawTimerRef = useRef<number | null>(null)
    const store = useStore()

    function createSampleTimestamp(index: number): SampleTimestamp {
      return { time: formatSampleTime(index), index }
    }

    const runPeakDetection = (
      startIndex: number,
      endIndex: number,
      options?: Partial<PeakDetectionOptions>,
    ) => {
      const peaks = detectPeaks(
        chunksRef.current,
        startIndex,
        endIndex,
        options,
      )
      peakMapsRef.current = peaks
      store.set(peakCountsAtom, {
        ch1: peaks.ch1.size,
        ch2: peaks.ch2.size,
      })
      chartRef.current?.getEchartsInstance().setOption({
        series: [
          {
            name: "CH1",
            markLine: {
              silent: true,
              symbol: "none",
              label: { show: true, color: "#5470c6" },
              lineStyle: { color: "#5470c6", type: "solid" },
              data: createPeakMarkerData(peaks.ch1),
            },
          },
          {
            name: "CH2",
            markLine: {
              silent: true,
              symbol: "none",
              label: { show: true, color: "#cc7575" },
              lineStyle: { color: "#cc7575", type: "solid" },
              data: createPeakMarkerData(peaks.ch2),
            },
          },
        ],
      })
      return peaks
    }

    const updateViewedArea = () => {
      const range = viewedRangeRef.current
      if (range === null) return
      const startIndex = Math.min(range[0], range[1])
      const endIndex = Math.max(range[0], range[1])
      store.set(firstTimestampAtom, createSampleTimestamp(startIndex))
      store.set(secondTimestampAtom, createSampleTimestamp(endIndex))
      runPeakDetection(startIndex, endIndex)
    }

    const redraw = () => {
      redrawTimerRef.current = null
      const chart = chartRef.current?.getEchartsInstance()
      const extent = dataExtentRef.current
      if (!chart || !extent) return

      const [from, to] = viewedRangeRef.current ?? extent
      const pad = (to - from) * 0.02
      const pixels = Math.max(200, chart.getWidth())
      const chunks = chunksRef.current

      chart.setOption({
        xAxis: { min: extent[0], max: extent[1] },
        series: [
          {
            name: "CH1",
            data: decimate(chunks, "ch1", from - pad, to + pad, pixels),
          },
          {
            name: "CH2",
            data: decimate(chunks, "ch2", from - pad, to + pad, pixels),
          },
        ],
      })
    }

    const scheduleRedraw = (delay: number) => {
      if (redrawTimerRef.current !== null) return
      redrawTimerRef.current = window.setTimeout(redraw, delay)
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
            chunksRef.current.push(chunk)
            const first = chunk.indices[0]
            const last = chunk.indices[chunk.indices.length - 1]
            if (dataExtentRef.current === null) {
              dataExtentRef.current = [first, last]
            } else {
              dataExtentRef.current[0] = Math.min(
                dataExtentRef.current[0],
                first,
              )
              dataExtentRef.current[1] = Math.max(
                dataExtentRef.current[1],
                last,
              )
            }
          }

          if (wasShowingFullExtent || viewedRangeRef.current === null) {
            viewedRangeRef.current = dataExtentRef.current
              ? [...dataExtentRef.current]
              : null
          }
          scheduleRedraw(250) // throttled: at most ~4 redraws/second while loading
        },
        clear() {
          chunksRef.current = []
          peakMapsRef.current = { ch1: new Map(), ch2: new Map() }
          store.set(peakCountsAtom, null)
          dataExtentRef.current = null
          viewedRangeRef.current = null
          if (redrawTimerRef.current !== null) {
            window.clearTimeout(redrawTimerRef.current)
            redrawTimerRef.current = null
          }
          chartRef.current?.getEchartsInstance().setOption({
            series: [
              { name: "CH1", data: [], markLine: { data: [] } },
              { name: "CH2", data: [], markLine: { data: [] } },
            ],
          })
        },
        setViewRange(startIndex, endIndex) {
          const start = Math.min(startIndex, endIndex)
          const end = Math.max(startIndex, endIndex)
          viewedRangeRef.current = [start, end]
          chartRef.current?.getEchartsInstance().dispatchAction({
            type: "dataZoom",
            startValue: start,
            endValue: end,
          })
        },
        setChannelVisible(channel, visible) {
          chartRef.current?.getEchartsInstance().dispatchAction({
            type: visible ? "legendSelect" : "legendUnSelect",
            name: channel,
          })
        },
        detectPeaks(fromIndex, toIndex, options) {
          return runPeakDetection(fromIndex, toIndex, options)
        },
      }),
      [],
    )

    // Static option: data is pushed imperatively, never through React props.
    const option = useMemo(
      () => ({
        animation: false,
        tooltip: { trigger: "axis" },
        legend: { data: ["CH1", "CH2"] },
        xAxis: {
          type: "value",
          name: "Time (hh:mm:ss.mm)",
          axisLabel: {
            formatter: (sampleIndex: number) => formatSampleTime(sampleIndex),
          },
        },
        yAxis: { type: "value", name: "Value", min: 200, max: 1600 },
        dataZoom: [
          { type: "inside", filterMode: "none" },
          {
            type: "slider",
            height: 40,
            bottom: 10,
            filterMode: "none",
            showDataShadow: false, // shadow would be built from the decimated view only
            labelFormatter: (sampleIndex: number) =>
              formatSampleTime(sampleIndex),
          },
        ],
        series: [
          { name: "CH1", type: "line", showSymbol: false, data: [] },
          { name: "CH2", type: "line", showSymbol: false, data: [] },
        ],
      }),
      [],
    )

    const onEvents = {
      datazoom: (event: DataZoomEvent) => {
        const zoom = event.batch?.[0] ?? event
        const extent = dataExtentRef.current

        if (
          typeof zoom.startValue === "number" &&
          typeof zoom.endValue === "number"
        ) {
          viewedRangeRef.current = [zoom.startValue, zoom.endValue]
        } else if (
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
        updateViewedArea()
        scheduleRedraw(40)
      },
    }

    return (
      <Box sx={{ position: "relative", width: "100%", height: 600 }}>
        <ReactECharts
          ref={chartRef}
          option={option}
          onEvents={onEvents}
          style={{ width: "100%", height: "100%" }}
        />
      </Box>
    )
  },
)

export default SensorChart

// import ReactECharts from "echarts-for-react"
// import { Box } from "@mui/material"
// import {
//   forwardRef,
//   useImperativeHandle,
//   useMemo,
//   useRef,
//   useState,
// } from "react"
// import { formatSampleTime } from "../scripts/sampleTime"
// import type { SampleTimestamp, SensorSampleChunk } from "../types"
// import { useStore } from "jotai"
// import { firstTimestampAtom, secondTimestampAtom } from "../atoms"

// export interface SensorChartHandle {
//   appendChunks(chunks: SensorSampleChunk[]): void
//   clear(): void
//   setViewRange(startIndex: number, endIndex: number): void
// }

// interface DataZoomEvent {
//   start?: number
//   end?: number
//   startValue?: number
//   endValue?: number
//   batch?: DataZoomEvent[]
// }

// const SensorChart = forwardRef<SensorChartHandle>(
//   function SensorChart(_props, ref) {
//     const chartRef = useRef<ReactECharts>(null)
//     const [chunks, setChunks] = useState<SensorSampleChunk[]>([])
//     const dataExtentRef = useRef<[number, number] | null>(null)
//     const viewedRangeRef = useRef<[number, number] | null>(null)
//     const store = useStore()

//     function createSampleTimestamp(index: number): SampleTimestamp {
//       return { time: formatSampleTime(index), index }
//     }

//     const useViewedArea = () => {
//       const range = viewedRangeRef.current
//       if (range === null) return

//       const startIndex = Math.min(range[0], range[1])
//       const endIndex = Math.max(range[0], range[1])
//       store.set(firstTimestampAtom, createSampleTimestamp(startIndex))
//       store.set(secondTimestampAtom, createSampleTimestamp(endIndex))
//     }

//     useImperativeHandle(
//       ref,
//       () => ({
//         appendChunks(newChunks) {
//           const previousExtent = dataExtentRef.current
//           const wasShowingFullExtent =
//             previousExtent !== null &&
//             viewedRangeRef.current !== null &&
//             viewedRangeRef.current[0] === previousExtent[0] &&
//             viewedRangeRef.current[1] === previousExtent[1]

//           for (const chunk of newChunks) {
//             if (chunk.indices.length === 0) continue
//             const firstIndex = chunk.indices[0]
//             const lastIndex = chunk.indices[chunk.indices.length - 1]
//             if (dataExtentRef.current === null) {
//               dataExtentRef.current = [firstIndex, lastIndex]
//             } else {
//               dataExtentRef.current[0] = Math.min(
//                 dataExtentRef.current[0],
//                 firstIndex,
//               )
//               dataExtentRef.current[1] = Math.max(
//                 dataExtentRef.current[1],
//                 lastIndex,
//               )
//             }
//           }

//           if (wasShowingFullExtent || viewedRangeRef.current === null) {
//             viewedRangeRef.current = dataExtentRef.current
//               ? [...dataExtentRef.current]
//               : null
//           }
//           setChunks((current) => [...current, ...newChunks])
//         },
//         clear() {
//           setChunks([])
//           dataExtentRef.current = null
//           viewedRangeRef.current = null
//         },
//         setViewRange(startIndex, endIndex) {
//           const start = Math.min(startIndex, endIndex)
//           const end = Math.max(startIndex, endIndex)
//           chartRef.current?.getEchartsInstance().dispatchAction({
//             type: "dataZoom",
//             startValue: start,
//             endValue: end,
//           })
//           viewedRangeRef.current = [start, end]
//         },
//       }),
//       [],
//     )

//     const { ch1Data, ch2Data } = useMemo(() => {
//       const ch1: Array<[number, number]> = []
//       const ch2: Array<[number, number]> = []
//       for (const chunk of chunks) {
//         for (let i = 0; i < chunk.indices.length; i++) {
//           ch1.push([chunk.indices[i], chunk.ch1[i]])
//           ch2.push([chunk.indices[i], chunk.ch2[i]])
//         }
//       }
//       return { ch1Data: ch1, ch2Data: ch2 }
//     }, [chunks])

//     const option = {
//       animation: false,

//       tooltip: {
//         trigger: "axis",
//       },

//       legend: {
//         data: ["CH1", "CH2"],
//       },

//       xAxis: {
//         type: "value",
//         name: "Time (hh:mm:ss.mm)",
//         axisLabel: {
//           formatter: (sampleIndex: number) => formatSampleTime(sampleIndex),
//         },
//       },

//       yAxis: {
//         type: "value",
//         name: "Value",
//         min: 200,
//         max: 1600,
//       },

//       dataZoom: [
//         {
//           type: "inside",
//           filterMode: "filter",
//         },
//         {
//           type: "slider",
//           showDataShadow: true,
//           height: 40,
//           bottom: 10,
//           filterMode: "filter",
//           sampling: "minmax",
//           labelFormatter: (sampleIndex: number) =>
//             formatSampleTime(sampleIndex),
//           dataBackground: {
//             lineStyle: { color: "#607d8b", width: 1 },
//             areaStyle: { color: "rgba(96, 125, 139, 0.18)" },
//           },
//           selectedDataBackground: {
//             lineStyle: { color: "#1976d2", width: 1 },
//             areaStyle: { color: "rgba(25, 118, 210, 0.28)" },
//           },
//         },
//       ],

//       series: [
//         {
//           name: "CH1",
//           type: "line",
//           showSymbol: false,
//           sampling: "minmax",
//           data: ch1Data,
//         },
//         {
//           name: "CH2",
//           type: "line",
//           showSymbol: false,
//           sampling: "minmax",
//           data: ch2Data,
//         },
//       ],
//     }

//     const onEvents = {
//       datazoom: (event: DataZoomEvent) => {
//         useViewedArea()
//         const zoom = event.batch?.[0] ?? event
//         if (
//           typeof zoom.startValue === "number" &&
//           typeof zoom.endValue === "number"
//         ) {
//           viewedRangeRef.current = [zoom.startValue, zoom.endValue]
//           return
//         }

//         const extent = dataExtentRef.current
//         if (
//           extent !== null &&
//           typeof zoom.start === "number" &&
//           typeof zoom.end === "number"
//         ) {
//           const span = extent[1] - extent[0]
//           viewedRangeRef.current = [
//             extent[0] + (span * zoom.start) / 100,
//             extent[0] + (span * zoom.end) / 100,
//           ]
//         }
//       },
//     }

//     return (
//       <Box sx={{ position: "relative", width: "100%", height: 600 }}>
//         <ReactECharts
//           ref={chartRef}
//           option={option}
//           onEvents={onEvents}
//           style={{
//             width: "100%",
//             height: "100%",
//           }}
//         />
//       </Box>
//     )
//   },
// )

// export default SensorChart
