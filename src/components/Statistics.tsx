import StatisticBox from "./StatisticBox";
import type { SensorOverview } from "../types";
import { Box, Grid } from "@mui/material";

interface StatisticsProps {
    data: SensorOverview
}

export default function Statistics({data}: StatisticsProps) {
    return(
        <Box
            sx={{
                width: "50%",
                paddingLeft: 10
            }}
        >
            <Grid container spacing={2}>
                <Grid size={6}>
                    <h2>Statistics</h2>
                </Grid>
                <Grid size={6}>
                    <h2>Selected Area Statistics</h2>
                </Grid>
                <Grid size={6}>
                    <StatisticBox title="Stat1"/>
                </Grid>
                <Grid size={6}>
                    <StatisticBox title="Stat1"/>
                </Grid>
                <Grid size={6}>
                    <StatisticBox title="Stat2"/>
                </Grid>
                <Grid size={6}>
                    <StatisticBox title="Stat2"/>
                </Grid>
                <Grid size={6}>
                    <StatisticBox title="Stat3"/>
                </Grid>
            </Grid>
        </Box>
    )
}