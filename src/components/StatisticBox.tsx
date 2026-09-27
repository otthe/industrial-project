import style from "./statisticBox.module.css"

interface StatisticBoxProps {
    title: string;
}

export default function StatisticBox({title}: StatisticBoxProps) {
    return(
        <div className={style.container}>
            <h3>{title}</h3>
            <p>0</p>
        </div>
    )
}