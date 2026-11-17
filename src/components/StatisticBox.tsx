import { Card, CardContent, Typography } from "@mui/material";

interface StatisticBoxProps {
    title: string;
    items: (number | string)[];
    textColor?: string;
    titleSize?: number;
}

export default function StatisticBox({title, items, textColor = "black", titleSize = 20}: StatisticBoxProps) {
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
                    fontSize: titleSize,
                    fontWeight: "bold",
                    color: textColor
                }}>
                    {title}
                </Typography>
                {items.map((item, index) => 
                    <Typography variant="body2" key={index} sx={{ color: textColor}}>
                        {item}
                    </Typography>
                )}
            </CardContent>
        </Card>
    )
}