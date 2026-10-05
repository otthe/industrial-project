import { useState } from "react";
import { Box, Button, ButtonGroup, Typography } from "@mui/material";

export default function Chart() {
    const [activeTab, setActiveTab] = useState<"notes" | "events">("notes");

    return (
        <Box sx={{
            textAlign: "left",
            backgroundColor: "gainsboro",
            minHeight: 700
        }}>
            <Typography variant="h4" sx={{
                color: "black"
            }}>
                {activeTab === "notes" ? "Notes" : "Events"}
            </Typography>

            <Box sx={{
                display: "flex",
                alignItems: "flex-start",
                borderBottom: "solid 1px"
            }}>
                <ButtonGroup variant="outlined">
                    <Button onClick={() => setActiveTab("notes")}>
                        Notes
                    </Button>
                    <Button onClick={() => setActiveTab("events")}>
                        Events
                    </Button>
                </ButtonGroup>
            </Box>
            <Box sx={{
                textAlign: "left"
            }}>
                {activeTab === "notes" && 
                <Box>
                    <p>notes tab</p>
                    <p>notes go here</p>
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