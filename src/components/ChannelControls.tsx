import { Checkbox, FormControlLabel, Stack } from "@mui/material"

export type Channel = "CH1" | "CH2"
export type ChannelVisibility = Record<Channel, boolean>

interface ChannelControlProps {
  visible: ChannelVisibility
  onChange: (channel: Channel, checked: boolean) => void
}

export default function ChannelControls({ visible, onChange }: ChannelControlProps) {
  return (
    <Stack direction="row" spacing={2}>
      {(["CH1", "CH2"] as const).map((channel) => (
        <FormControlLabel
          key={channel}
          label={channel}
          control={
            <Checkbox
              checked={visible[channel]}
              onChange={(_, checked) => onChange(channel, checked)}
            />
          }
        />
      ))}
    </Stack>
  )
}