import { Button, Card, CardContent, TextField, Typography } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { annotationsAtom, firstTimestampAtom, secondTimestampAtom, creatingTimestampAtom } from "../atoms";
import type { Annotation } from "../types";
import { store } from "../store";
import { useState } from "react";

interface AnnotationFormProps {
    title: string;
    startTime: number;
    endTime: number;
    comment: string;
}

export default function AnnotationForm() {
    const [title, setTitle] = useState<string>("");
    const [desc, setDesc] = useState<string>("");

    const firstTimestamp = useAtomValue(firstTimestampAtom);
    const setFirstTimestamp = useSetAtom(firstTimestampAtom);
    const secondTimestamp = useAtomValue(secondTimestampAtom);
    const setSecondTimestamp = useSetAtom(secondTimestampAtom);
    const setAnnotations = useSetAtom(annotationsAtom);
    const setCreatingtimestamps = useSetAtom(creatingTimestampAtom);

    return(
        <Card variant="outlined" sx={{
            textAlign: "left",
            maxHeight: 200
        }}>
            <CardContent>
                <TextField id="title" label="title" 
                    variant="outlined" onChange={(event) => 
                        setTitle(event.target.value)}
                />
                <Typography variant="body2">
                    start time: {firstTimestamp != null ? firstTimestamp : "null"}
                </Typography>
                <Typography variant="body2">
                    end time: {secondTimestamp != null ? secondTimestamp : "null"}
                </Typography>
                <TextField id="comment" label="comment" 
                    variant="standard" onChange={(event) => 
                        setDesc(event.target.value)}
                />

                <Button onClick={() => {
                    console.log("Create new annotation")
                    const newAnnotation: Annotation = {
                        title: title,
                        startTime: firstTimestamp!,
                        endTime: secondTimestamp!,
                        comment: desc,
                    }

                    setAnnotations((prev) => [...prev, newAnnotation])
                    console.log("created a new timestamp")

                    // reset creation & timestamps
                    setCreatingtimestamps(false); 
                    setFirstTimestamp(null);
                    setSecondTimestamp(null);
                    }
                }>
                    create
                </Button>
            </CardContent>
        </Card>
    )
}