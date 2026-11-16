import { Box, Button } from "@mui/material"
import { useSetAtom } from "jotai"
import { reportDialogAtom } from "../../atoms"

export default function CreateReportButton() {
  const setShow = useSetAtom(reportDialogAtom)

  return (
    <Box>
      <Button variant="contained" onClick={() => setShow(true)}>
        Create report
      </Button>
    </Box>
  )
}
