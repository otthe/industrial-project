import ReactECharts from "echarts-for-react"
import { Box } from "@mui/material"
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react"
import { formatSampleTime } from "../../scripts/sampleTime"
import type { SampleTimestamp, SensorSampleChunk } from "../../types"
import { useAtomValue, useStore } from "jotai"
import {
  classificationSettingsAtom,
  chartHeightAtom,
  firstTimestampAtom,
  peakCountsAtom,
  peakDetectionSettingsAtom,
  secondTimestampAtom,
} from "../../atoms"
import {
  detectPeaks,
  type ChannelPeakMaps,
  type PeakDetectionOptions,
} from "../../scripts/peakDetection"
import {
  classifyPeaks,
  DEFAULT_CLASSIFICATION_RES,
} from "../../scripts/classification"

export interface SensorChartHandle {
  appendChunks(chunks: SensorSampleChunk[]): void
  clear(): void
  setViewRange(startIndex: number, endIndex: number): void
  setChannelVisible(channel: "CH1" | "CH2", visible: boolean): void
  setMarkerLinesVisible(channel: "CH1" | "CH2", visible: boolean): void
  detectPeaks(
    fromIndex: number,
    toIndex: number,
    options: { ch1: PeakDetectionOptions; ch2: PeakDetectionOptions },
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
type IndexRange = [number, number]

const PEAK_CONTEXT_INDICES = 4000
const PEAK_DETECTION_DEBOUNCE_MS = 1000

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
        name: `${peak.length} ms`,
        label: {
          show: true,
          position: "middle",
          formatter: `${peak.length} ms`,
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

function createPeakMarkerSeries(
  channel: "CH1" | "CH2",
  peaks: ChannelPeakMaps["ch1"],
  visible: boolean,
) {
  const color = channel === "CH1" ? "#5470c6" : "#cc7575"
  return {
    name: channel,
    markLine: {
      silent: true,
      symbol: "none",
      label: { show: true, color },
      lineStyle: { color, type: "solid" },
      data: visible ? createPeakMarkerData(peaks) : [],
    },
  }
}

// Min/max decimation across a sorted list of chunks.
function decimate(
  chunks: SensorSampleChunk[],
  channel: "ch1" | "ch2",
  from: number,
  to: number,
  pixels: number,
  peaks: ChannelPeakMaps["ch1"],
): Point[] {
  if (chunks.length === 0 || to <= from || pixels <= 0) {
    return []
  }

  const bucketWidth = (to - from) / pixels
  const out: Point[] = []
  const peakRanges: IndexRange[] = []
  for (const [startIndex, peak] of peaks) {
    const range: IndexRange = [
      Math.max(from, startIndex - PEAK_CONTEXT_INDICES),
      Math.min(to, peak.endIndex + PEAK_CONTEXT_INDICES),
    ]
    if (range[0] <= range[1]) peakRanges.push(range)
  }
  peakRanges.sort((first, second) => first[0] - second[0])

  const mergedPeakRanges: IndexRange[] = []
  for (const range of peakRanges) {
    const previousRange = mergedPeakRanges[mergedPeakRanges.length - 1]
    if (previousRange && range[0] <= previousRange[1]) {
      previousRange[1] = Math.max(previousRange[1], range[1])
    } else {
      mergedPeakRanges.push(range)
    }
  }

  let ci = 0
  let i = 0

  while (ci < chunks.length && chunks[ci].indices.length === 0) {
    ci++
  }

  if (ci >= chunks.length) return []

  i = lowerBound(chunks[ci].indices, from)

  let firstPoint: Point | null = null
  let lastPoint: Point | null = null

  for (let p = 0; p < pixels; p++) {
    const edge = p === pixels - 1 ? to : from + (p + 1) * bucketWidth

    let min: Point | null = null
    let max: Point | null = null

    while (ci < chunks.length) {
      const chunk = chunks[ci]
      const indices = chunk.indices
      const values = chunk[channel]

      while (i < indices.length) {
        const x = indices[i]

        if (p === pixels - 1 ? x > edge : x >= edge) {
          break
        }

        const point: Point = [x, values[i]]

        if (firstPoint === null) {
          firstPoint = point
        }
        lastPoint = point

        if (min === null || point[1] < min[1]) min = point
        if (max === null || point[1] > max[1]) max = point

        i++
      }

      if (i < indices.length) break

      ci++

      while (ci < chunks.length && chunks[ci].indices.length === 0) {
        ci++
      }

      if (ci >= chunks.length) break

      i = lowerBound(chunks[ci].indices, from + p * bucketWidth)
    }

    if (min !== null && max !== null) {
      if (min[0] <= max[0]) {
        out.push(min)
        if (max[0] !== min[0]) out.push(max)
      } else {
        out.push(max, min)
      }
    }
  }

  if (firstPoint === null || lastPoint === null) {
    return []
  }

  let peakRangeIndex = 0
  for (const chunk of chunks) {
    const indices = chunk.indices
    if (indices.length === 0) continue

    let sampleIndex = 0
    while (
      sampleIndex < indices.length &&
      peakRangeIndex < mergedPeakRanges.length
    ) {
      const [rangeStart, rangeEnd] = mergedPeakRanges[peakRangeIndex]
      if (indices[sampleIndex] < rangeStart) {
        sampleIndex = lowerBound(indices, rangeStart)
        continue
      }
      if (indices[sampleIndex] > rangeEnd) {
        peakRangeIndex++
        continue
      }

      while (sampleIndex < indices.length && indices[sampleIndex] <= rangeEnd) {
        if (indices[sampleIndex] >= rangeStart) {
          out.push([indices[sampleIndex], chunk[channel][sampleIndex]])
        }
        sampleIndex++
      }
      if (
        sampleIndex === indices.length &&
        indices[indices.length - 1] < rangeEnd
      ) {
        break
      }
      peakRangeIndex++
    }
  }

  // Varmistetaan, että ensimmäinen ja viimeinen todellinen näyte säilyvät.
  out.push(firstPoint, lastPoint)

  out.sort((a, b) => a[0] - b[0])

  // Poistetaan saman x-koordinaatin duplikaatit.
  const result: Point[] = []

  for (const point of out) {
    if (result.length === 0 || result[result.length - 1][0] !== point[0]) {
      result.push(point)
    }
  }

  // Jatketaan käyrää näkyvän alueen vasempaan ja oikeaan reunaan.
  if (firstPoint[0] > from) {
    result.unshift([from, firstPoint[1]])
  }

  if (lastPoint[0] < to) {
    result.push([to, lastPoint[1]])
  }

  return result
}

const SensorChart = forwardRef<SensorChartHandle>(
  function SensorChart(_props, ref) {
    const peakOptions = useAtomValue(peakDetectionSettingsAtom)
    const classificationOptions = useAtomValue(classificationSettingsAtom)
    const chartRef = useRef<ReactECharts>(null)
    const chunksRef = useRef<SensorSampleChunk[]>([])
    const peakMapsRef = useRef<ChannelPeakMaps>({
      ch1: new Map(),
      ch2: new Map(),
    })
    const peakDetectionDirtyRef = useRef(false)
    const markerLinesVisibleRef = useRef({ CH1: false, CH2: false })
    const dataExtentRef = useRef<[number, number] | null>(null)
    const viewedRangeRef = useRef<[number, number] | null>(null)
    const redrawTimerRef = useRef<number | null>(null)
    const peakDetectionTimerRef = useRef<number | null>(null)
    const store = useStore()
    const chartHeight = useAtomValue(chartHeightAtom)

    function createSampleTimestamp(index: number): SampleTimestamp {
      return { time: formatSampleTime(index), index }
    }

    // Replace the visible area's counts and markers with a fresh scan.
    const runPeakDetection = useCallback(
      (
        startIndex: number,
        endIndex: number,
        options: { ch1: PeakDetectionOptions; ch2: PeakDetectionOptions },
      ) => {
        const peaks = detectPeaks(
          chunksRef.current,
          startIndex,
          endIndex,
          options,
        )
        peakMapsRef.current = peaks
        peakDetectionDirtyRef.current = false
        const areaClassifierResults = classifyPeaks(
          peaks,
          classificationOptions,
        )
        store.set(peakCountsAtom, {
          peaks: { ch1: peaks.ch1.size, ch2: peaks.ch2.size },
          time: "",
          classifierResults: areaClassifierResults[0],
        })
        chartRef.current?.getEchartsInstance().setOption({
          series: [
            createPeakMarkerSeries(
              "CH1",
              peaks.ch1,
              markerLinesVisibleRef.current.CH1,
            ),
            createPeakMarkerSeries(
              "CH2",
              peaks.ch2,
              markerLinesVisibleRef.current.CH2,
            ),
          ],
        })
        return peaks
      },
      [classificationOptions, store],
    )

    // Update the visible time labels immediately; defer the expensive scan.
    const updateViewedArea = () => {
      const range = viewedRangeRef.current
      if (range === null) return
      const startIndex = Math.min(range[0], range[1])
      const endIndex = Math.max(range[0], range[1])
      store.set(firstTimestampAtom, createSampleTimestamp(startIndex))
      store.set(secondTimestampAtom, createSampleTimestamp(endIndex))
    }

    // Zoom events fire continuously while dragging; scan only after they settle.
    const schedulePeakDetection = useCallback(() => {
      if (peakDetectionTimerRef.current !== null) {
        window.clearTimeout(peakDetectionTimerRef.current)
      }

      peakDetectionTimerRef.current = window.setTimeout(() => {
        peakDetectionTimerRef.current = null
        const range = viewedRangeRef.current
        if (range === null) return
        runPeakDetection(
          Math.min(range[0], range[1]),
          Math.max(range[0], range[1]),
          peakOptions,
        )
      }, PEAK_DETECTION_DEBOUNCE_MS)
    }, [peakOptions, runPeakDetection])

    useEffect(
      () => () => {
        if (peakDetectionTimerRef.current !== null) {
          window.clearTimeout(peakDetectionTimerRef.current)
        }
      },
      [],
    )

    const redraw = useCallback(() => {
      redrawTimerRef.current = null
      const chart = chartRef.current?.getEchartsInstance()
      const extent = dataExtentRef.current
      if (!chart || !extent) return

      const [from, to] = viewedRangeRef.current ?? extent
      // If zooming is in progress, its debounced scan will include newly appended data.
      if (
        peakDetectionDirtyRef.current &&
        peakDetectionTimerRef.current === null
      ) {
        runPeakDetection(Math.min(from, to), Math.max(from, to), peakOptions)
      }
      const pixels = Math.max(200, chart.getWidth())

      chart.setOption({
        xAxis: { min: extent[0], max: extent[1] },
        series: [
          {
            name: "CH1",
            data: decimate(
              chunksRef.current,
              "ch1",
              from,
              to,
              pixels,
              peakMapsRef.current.ch1,
            ),
          },
          {
            name: "CH2",
            data: decimate(
              chunksRef.current,
              "ch2",
              from,
              to,
              pixels,
              peakMapsRef.current.ch2,
            ),
          },
        ],
      })
    }, [peakOptions, runPeakDetection])

    const scheduleRedraw = useCallback(
      (delay: number) => {
        if (redrawTimerRef.current !== null) return
        redrawTimerRef.current = window.setTimeout(redraw, delay)
      },
      [redraw],
    )

    useEffect(() => {
      if (peakDetectionTimerRef.current !== null) {
        window.clearTimeout(peakDetectionTimerRef.current)
        peakDetectionTimerRef.current = null
      }
      const range = viewedRangeRef.current
      if (range !== null) {
        runPeakDetection(
          Math.min(range[0], range[1]),
          Math.max(range[0], range[1]),
          peakOptions,
        )
        scheduleRedraw(40)
      }
    }, [peakOptions, runPeakDetection, scheduleRedraw])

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
            peakDetectionDirtyRef.current = true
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
          peakDetectionDirtyRef.current = false
          store.set(peakCountsAtom, {
            peaks: { ch1: 0, ch2: 0 },
            time: "00:00:00.00",
            classifierResults: DEFAULT_CLASSIFICATION_RES,
          })
          dataExtentRef.current = null
          viewedRangeRef.current = null
          if (redrawTimerRef.current !== null) {
            window.clearTimeout(redrawTimerRef.current)
            redrawTimerRef.current = null
          }
          if (peakDetectionTimerRef.current !== null) {
            window.clearTimeout(peakDetectionTimerRef.current)
            peakDetectionTimerRef.current = null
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
        setMarkerLinesVisible(channel, visible) {
          markerLinesVisibleRef.current[channel] = visible
          chartRef.current?.getEchartsInstance().setOption({
            series: [
              createPeakMarkerSeries(
                channel,
                channel === "CH1"
                  ? peakMapsRef.current.ch1
                  : peakMapsRef.current.ch2,
                visible,
              ),
            ],
          })
        },
        detectPeaks(fromIndex, toIndex, options) {
          return runPeakDetection(fromIndex, toIndex, options)
        },
      }),
      [chartHeight, peakOptions, runPeakDetection, scheduleRedraw],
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
        yAxis: {
          type: "value",
          name: "Value",
          min: 200,
          max: Math.round((chartHeight + 400) / 100) * 100,
        },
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
      [chartHeight],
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
        schedulePeakDetection()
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
