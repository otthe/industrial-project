import { createRoot } from "react-dom/client"
import { createElement } from "react"
import type { Annotation, SensorSampleChunk, Stats } from "../../types"
import {
  classifyPeaks,
  type ClassificationOptions,
} from "../../scripts/classification"
import { detectPeaks } from "../../scripts/peakDetection"
import { formatSampleTime } from "../../scripts/sampleTime"
import ReportPage from "./ReportPage"

export interface ReportData {
  annotations: Annotation[]
  chunks: SensorSampleChunk[]
  reportTitle: string
  peakDetectionOptions: Parameters<typeof detectPeaks>[3]
  classificationOptions: ClassificationOptions
  totalStats: Stats
}

export const openReport = ({
  annotations,
  chunks,
  reportTitle,
  peakDetectionOptions,
  classificationOptions,
  totalStats,
}: ReportData) => {
  const reportWindow = window.open("", "_blank")
  if (!reportWindow) {
    window.alert("The report window was blocked. Allow pop-ups and try again.")
    return
  }

  const annotationStats = annotations.map((annotation) => {
    const fromIndex = Math.min(
      annotation.startTime.index,
      annotation.endTime.index,
    )
    const toIndex = Math.max(
      annotation.startTime.index,
      annotation.endTime.index,
    )
    const peaks = detectPeaks(chunks, fromIndex, toIndex, peakDetectionOptions)
    const [classifierResults] = classifyPeaks(peaks, classificationOptions)

    return {
      peaks: { ch1: peaks.ch1.size, ch2: peaks.ch2.size },
      time: formatSampleTime(toIndex - fromIndex),
      classifierResults,
    }
  })

  reportWindow.document.title = reportTitle
  reportWindow.document.body.style.margin = "0"
  const rootElement = reportWindow.document.createElement("div")
  reportWindow.document.body.replaceChildren(rootElement)
  createRoot(rootElement).render(
    createElement(ReportPage, {
      annotations,
      chunks,
      reportTitle,
      annotationStats,
      totalStats,
      onPrint: () => reportWindow.print(),
    }),
  )
}
