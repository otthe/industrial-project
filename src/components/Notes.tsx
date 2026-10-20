import { useState } from "react";
import { Box, Button, ButtonGroup, Typography } from "@mui/material";
import { store } from "../store";
import { annotationsAtom, creatingTimestampAtom } from "../atoms";
import Annotation from "./Annotation";
import { useAtomValue, useSetAtom } from "jotai";
import AnnotationForm from "./AnnotationForm";

export default function Notes() {
    const [activeTab, setActiveTab] = useState<"annotations" | "events">("annotations");
    const annotations = useAtomValue(annotationsAtom);
    const setCreatingtimestamps = useSetAtom(creatingTimestampAtom);
    const creatingTimestamps = useAtomValue(creatingTimestampAtom);

    return (
        <Box sx={{
            textAlign: "left",
            backgroundColor: "gainsboro",
            minHeight: 700
        }}>
            <Typography variant="h4" sx={{
                color: "black"
            }}>
                {activeTab === "annotations" ? "Annotations" : "Events"}
            </Typography>

            <Box sx={{
                display: "flex",
                alignItems: "flex-start",
                borderBottom: "solid 1px"
            }}>
                <ButtonGroup variant="outlined">
                    <Button onClick={() => setActiveTab("annotations")}>
                        Annotations
                    </Button>
                    <Button onClick={() => setActiveTab("events")}>
                        Events
                    </Button>
                </ButtonGroup>
            </Box>
            <Box sx={{
                textAlign: "left"
            }}>
                {activeTab === "annotations" && 
                <Box>
                    <Button onClick={() => {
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
                        key={annotation.startTime}/>)}
                </Box>
                }
                {activeTab === "events" && 
                <Box>
                    <p>events tab</p>
                    <p>events go here</p>
                </Box>
                }
            </Box>
        </Box>
    )
}