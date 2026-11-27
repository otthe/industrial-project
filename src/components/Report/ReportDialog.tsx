import style from "./style.module.css"
import { useAtom, useAtomValue } from "jotai"
import React, { useCallback, useState } from "react"
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  TextField,
} from "@mui/material"
import {
  annotationsAtom,
  classificationSettingsAtom,
  dialogAtom,
  peakDetectionSettingsAtom,
  totalStatsAtom,
} from "../../atoms"
import AnnotationOption from "./AnnotationOption"
import type { Annotation, SensorSampleChunk } from "../../types"
import { openReport } from "./reportUtils"

interface ReportDialogProps {
  chunks: SensorSampleChunk[]
}

function ReportDialog({ chunks }: ReportDialogProps) {
  const [show, setShow] = useAtom(dialogAtom)
  const annotations = useAtomValue(annotationsAtom)
  const classificationOptions = useAtomValue(classificationSettingsAtom)
  const peakDetectionOptions = useAtomValue(peakDetectionSettingsAtom)
  const totalStats = useAtomValue(totalStatsAtom)

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [reportName, setReportName] = useState("")
  const trimmedReportName = reportName.trim()
  const reportTitle = `${trimmedReportName} - Operation Report`

  const doClose = useCallback(() => {
    setShow("none")
  }, [setShow])

  const handleSelectionChange = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)

      if (selected) {
        next.add(id)
      } else {
        next.delete(id)
      }

      return next
    })
  }, [])

  const report = () => {
    const selectedAnnotations = annotations.filter((a: Annotation) =>
      selectedIds.has(a.id),
    )
    openReport({
      annotations: selectedAnnotations,
      chunks,
      reportTitle,
      peakDetectionOptions,
      classificationOptions,
      totalStats,
    })
    console.log("Selected annotation IDs:", [...selectedIds])
  }

  return (
    <Dialog open={show === "report"} onClose={doClose} maxWidth="lg" fullWidth>
      <DialogTitle className={style.title}>Create report</DialogTitle>

      <DialogContent className={style.content}>
        <DialogContentText>
          Select events to be included in the report
        </DialogContentText>
        <TextField
          label="Report name"
          value={reportName}
          onChange={(event) => setReportName(event.target.value)}
          helperText={
            trimmedReportName
              ? `Report title and suggested filename: ${reportTitle}`
              : "Enter a name for the report and suggested filename."
          }
          required
          fullWidth
          sx={{ mt: 2, mb: 2 }}
        />
        {[...annotations].map((ann) => (
          <FormControlLabel
            className={style.annotationControl}
            control={
              <Checkbox
                checked={selectedIds.has(ann.id)}
                onChange={(event) =>
                  handleSelectionChange(ann.id, event.target.checked)
                }
              />
            }
            label={
              <AnnotationOption
                key={ann.id}
                chunks={chunks}
                annotation={ann}
                selected={selectedIds.has(ann.id)}
              />
            }
          />
        ))}
        <div className={style.buttonGroup}>
          <Button
            title="Cancel"
            color="primary"
            variant="outlined"
            onClick={doClose}
          >
            Cancel
          </Button>

          <Button
            title="Create"
            onClick={report}
            color="secondary"
            variant="contained"
            style={{ border: "1px solid rgb(174, 37, 174)" }}
            disabled={!trimmedReportName}
          >
            Create
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default React.memo(ReportDialog)
