import { useState } from "react"

import style from "./dashboard.module.css"

import CsvUploader from "../../components/CsvUploader"
import SensorChart from "../../components/Chart"
import type { SensorOverview } from "../../types"

export default function Dashboard() {
  const [data, setData] = useState<SensorOverview | null>(null)

  return (
    <div className={style.container}>
      <h1>ICT 2026</h1>

      <CsvUploader onDataLoaded={setData} />

      {data && <SensorChart data={data} />}
    </div>
  )
}
