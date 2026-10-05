import { Card, CardContent, Typography } from "@mui/material";

interface StatisticBoxProps {
    title: string;
}

export default function StatisticBox({title}: StatisticBoxProps) {
    return(
        <Card variant="outlined" sx={{
            textAlign: "left",
            maxWidth: 200,
            maxHeight: 100
        }}>
            <CardContent>
                <Typography gutterBottom variant="h5">
                    {title}
                </Typography>
                <Typography variant="body2">
                    0
                </Typography>
            </CardContent>
        </Card>
    )
}