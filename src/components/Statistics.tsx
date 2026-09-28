import style from "./statistics.module.css";
import StatisticBox from "./StatisticBox";
import type { SensorOverview } from "../types";

interface StatisticsProps {
    data: SensorOverview
}

export default function Statistics({data}: StatisticsProps) {
    return(
        <div className={style.container}>
            <h2>Statistics</h2>
            <div className={style.gridContainer}>
                <StatisticBox title="Stat1"/>
                <StatisticBox title="Stat2"/>
                <StatisticBox title="Stat3"/>
                <StatisticBox title="Stat4"/>
                <StatisticBox title="Stat5"/>
            </div>
        </div>
    )
}