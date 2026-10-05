import StatisticBox from "./StatisticBox";
import type { SensorOverview } from "../types";
import { Box, Grid, Typography } from "@mui/material";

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
                    <Typography variant="h5" sx={{
                        color: "black",
                        textAlign: "left"
                    }}>
                        Statistics
                    </Typography>
                </Grid>
                <Grid size={6}>
                    <Typography variant="h5" sx={{
                        color: "black",
                        textAlign: "left"
                    }}>
                        Selected Area Statistics
                    </Typography>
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