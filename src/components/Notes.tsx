import { Box, Button, Typography } from "@mui/material";
import { annotationsAtom, creatingTimestampAtom } from "../atoms";
import Annotation from "./Annotation";
import { useAtomValue, useSetAtom } from "jotai";
import AnnotationForm from "./AnnotationForm";

interface NotesProps {
    onLocateAnnotation: (startIndex: number, endIndex: number) => void;
}

export default function Notes({ onLocateAnnotation }: NotesProps) {
    const annotations = useAtomValue(annotationsAtom);
    const setCreatingtimestamps = useSetAtom(creatingTimestampAtom);
    const creatingTimestamps = useAtomValue(creatingTimestampAtom);

    return (
        <Box sx={{
            textAlign: "left",
            backgroundColor: "white",
            borderTop: 1,
            height: "100vh",
            overflowY: "scroll",
            paddingLeft: 3
        }}>
            <Typography variant="h4" sx={{
                color: "black"
            }}>
                Annotations
            </Typography>

            <Box sx={{
                textAlign: "left"
            }}>
                <Box>
                    <Button variant="contained" 
                        sx={{
                            marginBlock: 1
                        }}
                        onClick={() => {
                            setCreatingtimestamps(!creatingTimestamps) // set creatingtimestamps to true/false
                            creatingTimestamps ? console.log("Select the first timestamp") : console.log("stopped creating a timestamp") 
                            }
                    }>
                        Create a new annotation
                    </Button>
                    {creatingTimestamps && <AnnotationForm />}
                    {annotations.map((annotation) => 
                        <Annotation title={annotation.title} 
                        startTime={annotation.startTime}
                        endTime={annotation.endTime}
                        comment={annotation.comment}
                        onLocate={onLocateAnnotation}
                        key={annotation.startTime.index}/>)}
                </Box>
            </Box>
        </Box>
    )
}