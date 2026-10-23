import { useEffect, useRef, useState } from "react"
import { Box, Button, LinearProgress, Typography } from "@mui/material"
import { decodeRawBlock } from "../scripts/binaryCodec"
import type { CdatReadSummary, SensorSampleChunk } from "../types"

export const TARGET_OVERVIEW_SAMPLES = 15_000_000 //15_000_000

// Estimated samples per encoded byte from the provided reference CDAT file.
const REFERENCE_FILE_BYTES = 7_035_996
const REFERENCE_SAMPLE_COUNT = 14_902_249
const FLUSH_POINT_COUNT = 16_384

interface CdatUploaderProps {
  onProcessingStarted: () => void
  onProcessingFailed: () => void
  onSamplesDecoded: (chunks: SensorSampleChunk[]) => void
  onProcessingComplete: (summary: CdatReadSummary) => void
}

type WorkerMessage =
  | { type: "progress"; progress: number }
  | { type: "block"; block: ArrayBuffer }
  | { type: "complete"; summary: CdatReadSummary }
  | { type: "error"; message: string }

export default function CdatUploader({
  onProcessingStarted,
  onProcessingFailed,
  onSamplesDecoded,
  onProcessingComplete,
}: CdatUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const workerRef = useRef<Worker | null>(null)
  const pendingChunksRef = useRef<SensorSampleChunk[]>([])
  const pendingPointCountRef = useRef(0)
  const pendingIndicesRef = useRef<number[]>([])
  const pendingCh1Ref = useRef<number[]>([])
  const pendingCh2Ref = useRef<number[]>([])
  const flushTimerRef = useRef<number | null>(null)
  const lastSampleIndexRef = useRef<number | null>(null)
  const shouldAggregateRef = useRef(false)
  const bucketProgressPerSampleRef = useRef(1)
  const bucketProgressRef = useRef(0)
  const bucketStartIndexRef = useRef<number | null>(null)
  const bucketCh1MaxRef = useRef(0)
  const bucketCh2MaxRef = useRef(0)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loadTime, setLoadTime] = useState<number | null>(null)
  const startTimeRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current)
      }
    },
    [],
  )

  const flushPendingChunks = () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current)
      flushTimerRef.current = null
    }
    if (pendingIndicesRef.current.length > 0) {
      pendingChunksRef.current.push({
        indices: Float64Array.from(pendingIndicesRef.current),
        ch1: Uint16Array.from(pendingCh1Ref.current),
        ch2: Uint16Array.from(pendingCh2Ref.current),
      })
      pendingIndicesRef.current = []
      pendingCh1Ref.current = []
      pendingCh2Ref.current = []
    }
    if (pendingChunksRef.current.length === 0) return
    onSamplesDecoded(pendingChunksRef.current)
    pendingChunksRef.current = []
    pendingPointCountRef.current = 0
  }

  const scheduleFlush = () => {
    if (pendingPointCountRef.current >= FLUSH_POINT_COUNT) {
      flushPendingChunks()
    } else if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(flushPendingChunks, 100)
    }
  }

  const emitBucket = () => {
    if (bucketStartIndexRef.current === null) return
    pendingIndicesRef.current.push(bucketStartIndexRef.current)
    pendingCh1Ref.current.push(bucketCh1MaxRef.current)
    pendingCh2Ref.current.push(bucketCh2MaxRef.current)
    pendingPointCountRef.current++
    bucketStartIndexRef.current = null
    scheduleFlush()
  }

  const resetBuckets = () => {
    bucketProgressRef.current = 0
    bucketStartIndexRef.current = null
    bucketCh1MaxRef.current = 0
    bucketCh2MaxRef.current = 0
  }

  const discardPendingChunks = () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current)
      flushTimerRef.current = null
    }
    pendingChunksRef.current = []
    pendingPointCountRef.current = 0
    pendingIndicesRef.current = []
    pendingCh1Ref.current = []
    pendingCh2Ref.current = []
    resetBuckets()
  }

  const stopWorker = () => {
    workerRef.current?.terminate()
    workerRef.current = null
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    stopWorker()
    discardPendingChunks()
    lastSampleIndexRef.current = null
    const estimatedSampleCount =
      (file.size * REFERENCE_SAMPLE_COUNT) / REFERENCE_FILE_BYTES
    shouldAggregateRef.current = estimatedSampleCount > TARGET_OVERVIEW_SAMPLES
    bucketProgressPerSampleRef.current = shouldAggregateRef.current
      ? TARGET_OVERVIEW_SAMPLES / estimatedSampleCount
      : 1
    setError(null)
    setLoading(true)
    setProgress(0)
    setLoadTime(null)
    startTimeRef.current = performance.now()
    onProcessingStarted()

    const worker = new Worker(
      new URL("../workers/cdatReader.worker.ts", import.meta.url),
      { type: "module" },
    )
    workerRef.current = worker

    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data

      if (message.type === "progress") {
        setProgress(message.progress)
        return
      }

      if (message.type === "block") {
        try {
          const block = new Uint8Array(message.block)
          const decoded = decodeRawBlock(block)
          if (
            lastSampleIndexRef.current !== null &&
            decoded.indices[0] <= lastSampleIndexRef.current
          ) {
            throw new Error(
              "Decoded sample indexes must increase across blocks",
            )
          }
          lastSampleIndexRef.current =
            decoded.indices[decoded.indices.length - 1]

          if (!shouldAggregateRef.current) {
            pendingChunksRef.current.push(decoded)
            pendingPointCountRef.current += decoded.indices.length
            scheduleFlush()
          } else {
            for (let i = 0; i < decoded.indices.length; i++) {
              if (bucketStartIndexRef.current === null) {
                bucketStartIndexRef.current = decoded.indices[i]
                bucketCh1MaxRef.current = decoded.ch1[i]
                bucketCh2MaxRef.current = decoded.ch2[i]
              } else {
                bucketCh1MaxRef.current = Math.max(
                  bucketCh1MaxRef.current,
                  decoded.ch1[i],
                )
                bucketCh2MaxRef.current = Math.max(
                  bucketCh2MaxRef.current,
                  decoded.ch2[i],
                )
              }
              bucketProgressRef.current += bucketProgressPerSampleRef.current
              if (bucketProgressRef.current >= 1) {
                emitBucket()
                bucketProgressRef.current -= 1
              }
            }
          }
        } catch (blockError) {
          onProcessingFailed()
          discardPendingChunks()
          const reason =
            blockError instanceof Error
              ? blockError.message
              : String(blockError)
          setError(`Invalid encoded block: ${reason}`)
          setLoading(false)
          stopWorker()
        }
        return
      }

      if (message.type === "complete") {
        emitBucket()
        flushPendingChunks()
        const elapsed = performance.now() - startTimeRef.current!
        setLoadTime(elapsed)
        setProgress(1)
        setLoading(false)
        onProcessingComplete(message.summary)
        stopWorker()
        return
      }

      onProcessingFailed()
      discardPendingChunks()
      setError(message.message)
      setLoading(false)
      stopWorker()
    }

    worker.onerror = (event) => {
      console.error("Sensor file worker error:", event)
      onProcessingFailed()
      discardPendingChunks()
      setError(
        event.message ||
          "An unexpected error occurred while processing the file",
      )
      setLoading(false)
      stopWorker()
    }

    worker.postMessage({ file })
  }

  return (
    <Box>
      <input
        ref={inputRef}
        type="file"
        accept=".cdat,application/octet-stream"
        onChange={handleFileChange}
        disabled={loading}
        hidden
      />
      <Button
        variant="contained"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
      >
        {loading ? "Reading CDAT..." : "Upload CDAT"}
      </Button>

      {loading && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Reading CDAT... {Math.round(progress * 100)}%
          </Typography>
          <LinearProgress variant="determinate" value={progress * 100} />
        </Box>
      )}

      {loadTime !== null && (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Processed in {(loadTime / 1000).toFixed(2)}s
        </Typography>
      )}

      {error && (
        <Typography color="error" role="alert" sx={{ mt: 1 }}>
          Could not process file: {error}
        </Typography>
      )}
    </Box>
  )
}
