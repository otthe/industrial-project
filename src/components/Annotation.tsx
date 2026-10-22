import { Button, Card, CardContent, Typography } from "@mui/material"
import { useState } from "react"
import type { SampleTimestamp } from "../types"

interface AnnotationProps {
  title: string
  startTime: SampleTimestamp
  endTime: SampleTimestamp
  comment: string
  onLocate: (startIndex: number, endIndex: number) => void
}

export default function Annotation({
  title,
  startTime,
  endTime,
  comment,
  onLocate,
}: AnnotationProps) {
  const [expanded, setExpanded] = useState<boolean>(true)

  const locate = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onLocate(startTime.index, endTime.index)
  }

  if (expanded) {
    return (
      <Card
        onClick={() => setExpanded(!expanded)}
        variant="outlined"
        sx={{
          textAlign: "left",
          maxHeight: 200,
          cursor: "pointer",
          border: "solid 1px",
          marginBlock: 0.5,
        }}
      >
        <CardContent>
          <Typography variant="h5">{title}</Typography>
          <Typography variant="body2">start time: {startTime.time}</Typography>
          <Typography variant="body2">end time: {endTime.time}</Typography>
          <Typography variant="body2">{comment}</Typography>
          <Button onClick={locate}>Locate</Button>
        </CardContent>
      </Card>
    )
  } else {
    return (
      <Card
        onClick={() => setExpanded(!expanded)}
        variant="outlined"
        sx={{
          textAlign: "left",
          maxHeight: 200,
          cursor: "pointer",
          border: "solid 1px",
          marginBlock: 0.5,
        }}
      >
        <CardContent>
          <Typography variant="h5">{title}</Typography>
          <Typography variant="body2">
            {startTime.time} - {endTime.time}
          </Typography>
          <Button onClick={locate}>Locate</Button>
        </CardContent>
      </Card>
    )
  }
}
