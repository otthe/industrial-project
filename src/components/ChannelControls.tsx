import { Checkbox, FormControlLabel, Stack } from "@mui/material"

export type Channel = "CH1" | "CH2"
export type ChannelVisibility = Record<Channel, boolean>

interface ChannelControlProps {
  visible: ChannelVisibility
  onChange: (channel: Channel, checked: boolean) => void
  markerLinesVisible: ChannelVisibility
  onMarkerLinesChange: (channel: Channel, checked: boolean) => void
}

export default function ChannelControls({
  visible,
  onChange,
  markerLinesVisible,
  onMarkerLinesChange,
}: ChannelControlProps) {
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
      {(["CH1", "CH2"] as const).map((channel) => (
        <FormControlLabel
          key={`${channel}-markers`}
          label={`${channel} peak markers`}
          control={
            <Checkbox
              checked={markerLinesVisible[channel]}
              onChange={(_, checked) => onMarkerLinesChange(channel, checked)}
            />
          }
        />
      ))}
    </Stack>
  )
}
