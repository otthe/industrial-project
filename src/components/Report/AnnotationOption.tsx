import style from "./style.module.css"
import type { Annotation, SensorSampleChunk } from "../../types"
import StaticSensorChart from "../Chart/StaticChart"

interface AnnotationProps {
  annotation: Annotation
  chunks: SensorSampleChunk[]
  selected?: boolean
}

export default function AnnotationOption({
  chunks,
  annotation,
  selected = true,
}: AnnotationProps) {
  return (
    <div className={`${style.annotation} ${selected ? style.selected : ""}`}>
      <div className={style.annTitle}>
        <h3>{annotation.title}</h3>
        <em>
          {annotation.startTime.time} - {annotation.endTime.time}
        </em>
      </div>

      <div className={style.annContent}>
        <div className={style.comment}>{annotation.comment}</div>
        <div className={style.chart}>
          <StaticSensorChart
            chunks={chunks}
            from={annotation.startTime.index}
            to={annotation.endTime.index}
            channels={["CH1", "CH2"]}
            height={200}
          />
        </div>
      </div>
    </div>
  )
}
