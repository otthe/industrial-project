import { Card, CardContent, Typography } from "@mui/material";

interface StatisticBoxProps {
    title: string;
    value: number | string;
}

export default function StatisticBox({title, value}: StatisticBoxProps) {
    return(
        <Card variant="outlined" sx={{
            textAlign: "left",
            maxWidth: 200,
            height: 100,
            borderRadius: 2.5
        }}>
            <CardContent sx={{
                padding: 1,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                height: "100%"
            }}>
                <Typography variant="h3" sx={{
                    fontSize: 20,
                    fontWeight: "bold"
                }}>
                    {title}
                </Typography>
                <Typography variant="body2">
                    {value}
                </Typography>
            </CardContent>
        </Card>
    )
}