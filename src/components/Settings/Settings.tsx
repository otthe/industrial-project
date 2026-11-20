import style from "./settings.module.css"
import { useAtom } from "jotai"
import { useCallback, useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Tab,
  Tabs,
} from "@mui/material"
import { dialogAtom } from "../../atoms"
import DetectionSettings from "./DetectionSettings"
import ClassificationSettings from "./ClassificationSettings"

export function Settings() {
  const [show, setShow] = useAtom(dialogAtom)
  const [tabNumber, setTabNumber] = useState(0)
  const doClose = useCallback(() => {
    setShow("none")
  }, [setShow])

  return (
    <Dialog
      open={show === "settings"}
      onClose={doClose}
      maxWidth="lg"
      fullWidth
    >
      <DialogTitle className={style.title}>Settings</DialogTitle>
      <DialogContent sx={{ display: "flex", padding: 0, maxHeight: "600px" }}>
        <Tabs
          value={tabNumber}
          onChange={(_, value) => setTabNumber(value)}
          variant="scrollable"
          scrollButtons="auto"
          orientation="vertical"
          sx={{ borderRight: "1px solid #008297" }}
        >
          <Tab label={"Peak detection"} />
          <Tab label={"Classification"} />
        </Tabs>
        {tabNumber === 0 && <DetectionSettings />}
        {tabNumber === 1 && <ClassificationSettings />}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={doClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  )
}
