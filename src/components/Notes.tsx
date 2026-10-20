import { useState } from "react";
import { Box, Button, ButtonGroup, Typography } from "@mui/material";
import { store } from "../store";
import { creatingTimestampAtom } from "../atoms";

export default function Notes() {
    const [activeTab, setActiveTab] = useState<"annotations" | "events">("annotations");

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
                        store.set(creatingTimestampAtom, !store.get(creatingTimestampAtom))
                        store.get(creatingTimestampAtom) ? console.log("Creating a timestamp") : console.log("stopped creating a timestamp") 
                        }
                    }>
                        Create a new annotation
                    </Button>
                    <p>Annotations tab</p>
                    <p>Annotations go here</p>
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