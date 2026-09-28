import { useState } from "react"

import style from "./dashboard.module.css"

import CsvUploader from "../../components/CsvUploader"
import SensorChart from "../../components/Chart"
import type { SensorOverview } from "../../types"
import Chart from "../../components/Notes"
import Statistics from "../../components/Statistics"

export default function Dashboard() {
  const [data, setData] = useState<SensorOverview | null>(null)
  
  return (
    <div className={style.container}>
      <h1>ICT 2026</h1>

      <CsvUploader onDataLoaded={setData} />
      <div className={style.dashboardContainer}>
        <div className={style.dashboardLeft}>
          {data && <Chart />}
        </div>
        <div className={style.dashboardRight}>
          {data && <SensorChart data={data} />}
          <div className={style.dashboardRightRow}>
            {data && <Statistics data={data}/>}
            {data && <div className={style.temp}>
              <p>detailed/zoomed chart here</p>
            </div>}
          </div>
        </div>
      </div>
    </div>
  )
}
