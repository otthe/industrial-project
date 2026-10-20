import { Card, CardContent, Typography } from "@mui/material";

interface AnnotationProps {
    title: string;
    startTime: number;
    endTime: number;
    comment: string;
}

export default function Annotation({title, startTime, endTime, comment}: AnnotationProps) {
    return(
        <Card variant="outlined" sx={{
            textAlign: "left",
            maxHeight: 200
        }}>
            <CardContent>
                <Typography variant="h5">
                    {title}
                </Typography>
                <Typography variant="body2">
                    start time: {startTime}
                </Typography>
                <Typography variant="body2">
                    end time: {endTime}
                </Typography>
                <Typography variant="body2">
                    {comment}
                </Typography>
            </CardContent>
        </Card>
    )
}