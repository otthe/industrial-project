import { createRoot } from "react-dom/client"
import { createElement } from "react"
import type { Annotation, SensorSampleChunk } from "../../types"
import ReportPage from "./ReportPage"

export interface ReportData {
  annotations: Annotation[]
  chunks: SensorSampleChunk[]
}

export const openReport = ({ annotations, chunks }: ReportData) => {
  const reportWindow = window.open("", "_blank")
  if (!reportWindow) {
    window.alert("The report window was blocked. Allow pop-ups and try again.")
    return
  }

  reportWindow.document.title = "Sensor Event Report"
  reportWindow.document.body.style.margin = "0"
  const rootElement = reportWindow.document.createElement("div")
  reportWindow.document.body.replaceChildren(rootElement)
  createRoot(rootElement).render(
    createElement(ReportPage, {
      annotations,
      chunks,
      onPrint: () => reportWindow.print(),
    }),
  )
}
