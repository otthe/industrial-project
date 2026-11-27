import { Box, Stack, TextField, Typography } from "@mui/material"
import { useAtom } from "jotai"
import { classificationSettingsAtom } from "../../atoms"
import style from "./settings.module.css"
import type { ChannelClassificationOptions } from "../../scripts/classification"

const fields: {
  key: keyof ChannelClassificationOptions
  label: string
}[] = [
  { key: "mediumThreshold", label: "Medium threshold" },
  { key: "largeThreshold", label: "Large threshold" },
]

export default function ClassificationSettings() {
  const [settings, setSettings] = useAtom(classificationSettingsAtom)

  return (
    <Box className={style.column} sx={{ flex: 1, overflowY: "auto", p: 3 }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={4}>
        {(["ch1", "ch2"] as const).map((channel) => (
          <Stack key={channel} spacing={2} sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6">
              {channel.toUpperCase()} classification
            </Typography>
            {fields.map(({ key, label }) => (
              <TextField
                key={key}
                label={label}
                type="number"
                size="small"
                value={settings[channel][key]}
                slotProps={{
                  htmlInput: {
                    min: 0,
                    step: 1,
                  },
                }}
                onChange={(event) => {
                  const value = (event.target as HTMLInputElement).valueAsNumber
                  if (
                    !Number.isFinite(value) ||
                    value < 0 ||
                    !Number.isInteger(value)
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
