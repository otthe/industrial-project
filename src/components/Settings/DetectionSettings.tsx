import { useAtom } from "jotai"
import { peakDetectionSettingsAtom } from "../../atoms"
import style from "./settings.module.css"
import { Box, Stack, TextField, Typography } from "@mui/material"
import type { PeakDetectionOptions } from "../../scripts/peakDetection"

const fields: {
  key: keyof PeakDetectionOptions
  label: string
  min: number
  max?: number
  step: number
}[] = [
  { key: "triggerDeviation", label: "Trigger deviation", min: 0, step: 1 },
  { key: "onsetDeviation", label: "Onset deviation", min: 0, step: 1 },
  { key: "returnDeviation", label: "Return deviation", min: 0, step: 1 },
  { key: "lookbackSamples", label: "Lookback samples", min: 1, step: 1 },
  {
    key: "baselineLearningRate",
    label: "Baseline learning rate",
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: "endConfirmationSamples",
    label: "End confirmation samples",
    min: 1,
    step: 1,
  },
  {
    key: "stuckPeakDurationIndices",
    label: "Stuck peak duration (indices)",
    min: 1,
    step: 1,
  },
]

export default function DetectionSettings() {
  const [settings, setSettings] = useAtom(peakDetectionSettingsAtom)

  return (
    <Box className={style.column} sx={{ flex: 1, overflowY: "auto", p: 3 }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={4}>
        {(["ch1", "ch2"] as const).map((channel) => (
          <Stack key={channel} spacing={2} sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6">
              {channel.toUpperCase()} peak detection
            </Typography>
            {fields.map(({ key, label, min, max, step }) => (
              <TextField
                key={key}
                label={label}
                type="number"
                size="small"
                value={settings[channel][key]}
                slotProps={{
                  htmlInput: {
                    min,
                    max,
                    step,
                  },
                }}
                onChange={(event) => {
                  const value = (event.target as HTMLInputElement).valueAsNumber
                  const integerSetting =
                    key === "lookbackSamples" ||
                    key === "endConfirmationSamples" ||
                    key === "stuckPeakDurationIndices"

                  if (
                    !Number.isFinite(value) ||
                    value < min ||
                    (max !== undefined && value > max) ||
                    (integerSetting && !Number.isInteger(value))
                  ) {
                    return
                  }

                  setSettings((current) => ({
                    ...current,
                    [channel]: {
                      ...current[channel],
                      [key]: value,
                    },
                  }))
                }}
              />
            ))}
          </Stack>
        ))}
      </Stack>
    </Box>
  )
}
