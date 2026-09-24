import { useRef, useState } from "react"
import { Box, Button, LinearProgress, Typography } from "@mui/material"
import type { SensorOverview } from "../types"

interface CsvUploaderProps {
  onDataLoaded: (data: SensorOverview) => void
}

export default function CsvUploader({ onDataLoaded }: CsvUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const workerRef = useRef<Worker | null>(null)

  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    setLoading(true)
    setProgress(0)

    workerRef.current?.terminate()

    const worker = new Worker(
      new URL("../workers/csvParser.worker.ts", import.meta.url),
      {
        type: "module",
      },
    )

    workerRef.current = worker

    worker.onmessage = (event) => {
      const message = event.data

      if (message.type === "progress") {
        setProgress(message.progress)
        return
      }

      if (message.type === "complete") {
        onDataLoaded(message.data)

        setProgress(1)
        setLoading(false)

        worker.terminate()
        workerRef.current = null
      }
    }

    worker.onerror = (error) => {
      console.error("CSV worker error:", error)

      setLoading(false)

      worker.terminate()
      workerRef.current = null
    }

    worker.postMessage(file)
  }

  const handleUploadClick = () => {
    inputRef.current?.click()
  }

  return (
    <Box>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileChange}
        disabled={loading}
        hidden
      />

      <Button
        variant="contained"
        onClick={handleUploadClick}
        disabled={loading}
      >
        {loading ? "Loading..." : "Upload CSV"}
      </Button>

      {loading && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Loading... {Math.round(progress * 100)}%
          </Typography>

          <LinearProgress variant="determinate" value={progress * 100} />
        </Box>
      )}
    </Box>
  )
}
