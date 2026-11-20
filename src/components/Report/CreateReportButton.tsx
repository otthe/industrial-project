import { Box, Button } from "@mui/material"
import { useSetAtom } from "jotai"
import { dialogAtom } from "../../atoms"

export default function CreateReportButton() {
  const setShow = useSetAtom(dialogAtom)

  return (
    <Box>
      <Button variant="contained" onClick={() => setShow("report")}>
        Create report
      </Button>
    </Box>
  )
}
