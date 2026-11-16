import ReactECharts from "echarts-for-react"
import { useMemo } from "react"
import { formatSampleTime } from "../../scripts/sampleTime"
import type { SensorSampleChunk } from "../../types"
import { useAtomValue } from "jotai"
import { chartHeightAtom } from "../../atoms"

// Voit vaihtoehtoisesti exportata nämä alkuperäisestä SensorChart-tiedostosta.
type Point = [number, number]

export type SensorChartChannel = "CH1" | "CH2"

export interface StaticSensorChartProps {
  chunks: SensorSampleChunk[]
  from: number
  to: number
  channels: SensorChartChannel[]
  height?: number
}

interface StaticSensorChartOptions {
  chunks: SensorSampleChunk[]
  from: number
  to: number
  channels: SensorChartChannel[]
  chartHeight: number
}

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

// Min/max decimation across sorted chunks.
function decimate(
  chunks: SensorSampleChunk[],
  channel: "ch1" | "ch2",
  from: number,
  to: number,
  pixels: number,
): Point[] {
  if (chunks.length === 0 || to <= from || pixels <= 0) {
    return []
  }

  const bucketWidth = (to - from) / pixels
  const out: Point[] = []

  let ci = 0

  while (ci < chunks.length && chunks[ci].indices.length === 0) {
    ci++
  }

  if (ci >= chunks.length) return []

  let i = lowerBound(chunks[ci].indices, from)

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

        if (firstPoint === null) firstPoint = point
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

  out.push(firstPoint, lastPoint)
  out.sort((a, b) => a[0] - b[0])

  const result: Point[] = []

  for (const point of out) {
    if (result.length === 0 || result[result.length - 1][0] !== point[0]) {
      result.push(point)
    }
  }

  if (firstPoint[0] > from) {
    result.unshift([from, firstPoint[1]])
  }

  if (lastPoint[0] < to) {
    result.push([to, lastPoint[1]])
  }

  return result
}

function createChartOption({
  chunks,
  from,
  to,
  channels,
  chartHeight,
}: StaticSensorChartOptions) {
  const pixels = 800

  const series = channels.map((channel) => {
    const key = channel.toLowerCase() as "ch1" | "ch2"

    return {
      name: channel,
      type: "line" as const,
      showSymbol: false,
      animation: false,
      data: decimate(chunks, key, from, to, pixels),
    }
  })

  return {
    animation: false,
    tooltip: { trigger: "axis" },
    legend: { data: channels },
    grid: { left: 55, right: 20, top: 35, bottom: 35 },
    xAxis: {
      type: "value",
      min: from,
      max: to,
      name: "Time (hh:mm:ss.mm)",
      axisLabel: {
        formatter: (sampleIndex: number) => formatSampleTime(sampleIndex),
      },
    },
    yAxis: {
      type: "value",
      name: "Value",
      min: 200,
      max: chartHeight,
    },
    series,
  }
}

export default function StaticSensorChart({
  chunks,
  from,
  to,
  channels,
  height = 300,
}: StaticSensorChartProps) {
  const chartHeight = useAtomValue(chartHeightAtom)
  const option = useMemo(
    () => createChartOption({ chunks, from, to, channels, chartHeight }),
    [chunks, from, to, channels, chartHeight],
  )

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      <ReactECharts
        option={option}
        notMerge
        lazyUpdate={false}
        style={{
          width: "100%",
          height: "100%",
        }}
      />
    </div>
  )
}
