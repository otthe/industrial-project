import { Card, CardContent, Typography } from "@mui/material";
import { useState } from "react";

interface AnnotationProps {
    title: string;
    startTime: number;
    endTime: number;
    comment: string;
}

export default function Annotation({title, startTime, endTime, comment}: AnnotationProps) {
    const [expanded, setExpanded] = useState<boolean>(true);
    
    if(expanded) {
        return(
            <Card onClick={() => setExpanded(!expanded)}
                variant="outlined" 
                sx={{
                    textAlign: "left",
                    maxHeight: 200,
                    cursor: "pointer",
                    border: "solid 1px",
                    marginBlock: 0.5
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
    } else {
        return (
            <Card onClick={() => setExpanded(!expanded)}
                variant="outlined" 
                sx={{
                    textAlign: "left",
                    maxHeight: 200,
                    cursor: "pointer",
                    border: "solid 1px",
                    marginBlock: 0.5
            }}>
                <CardContent>
                    <Typography variant="h5">
                        {title}
                    </Typography>
                    <Typography variant="body2">
                        {startTime} - {endTime}
                    </Typography>
                </CardContent>
            </Card>
        )
    }
}