import { useState } from "react"

import style from "./dashboard.module.css"

import CsvUploader from "../../components/CsvUploader"
import SensorChart from "../../components/Chart"
import type { SensorOverview } from "../../types"
import Chart from "../../components/Notes"
import Statistics from "../../components/Statistics"
import { Box } from "@mui/material"

export default function Dashboard() {
  const [data, setData] = useState<SensorOverview | null>(null)
  
  return (
    <Box sx={{
      display: "flex",
      flexDirection: "column",
      height: "100%",
      width: "100%"
    }}>
      <h1>ICT 2026</h1>
      <CsvUploader onDataLoaded={setData} />

      <Box sx={{
        display: "flex",
        flexDirection: "row"
      }}>
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          width: "30vw",
          maxWidth: 400
        }}>
          {data && <Chart />}
        </Box>
        <Box sx={{
          display: "flex",
          flexDirection: "column",
          width: "70vw"
        }}>
          {data && <SensorChart data={data} />}
          <Box sx={{
            display: "flex",
            flexDirection: "row",
            height: "25vw",
          }}>
            {data && <Statistics data={data}/>}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
