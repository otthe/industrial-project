import { IconButton } from "@mui/material"
import { useSetAtom } from "jotai"
import { dialogAtom } from "../../atoms"
import SettingsIcon from "@mui/icons-material/Settings"

export default function SettingsButton() {
  const setShow = useSetAtom(dialogAtom)

  return (
    <IconButton onClick={() => setShow("settings")}>
      <SettingsIcon fontSize="large" />
    </IconButton>
  )
}
