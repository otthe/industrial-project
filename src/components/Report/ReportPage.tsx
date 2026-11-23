import StaticSensorChart from "../Chart/StaticChart"
import type { Annotation, SensorSampleChunk, Stats } from "../../types"
import { predictVolume } from "../../scripts/predictVolume"

interface ReportPageProps {
  annotations: Annotation[]
  chunks: SensorSampleChunk[]
  reportTitle: string
  annotationStats: Stats[]
  totalStats: Stats
  onPrint: () => void
}

function getDataExtent(chunks: SensorSampleChunk[]): [number, number] | null {
  const nonEmptyChunks = chunks.filter((chunk) => chunk.indices.length > 0)
  if (nonEmptyChunks.length === 0) return null

  const lastChunk = nonEmptyChunks[nonEmptyChunks.length - 1]
  return [
    nonEmptyChunks[0].indices[0],
    lastChunk.indices[lastChunk.indices.length - 1],
  ]
}

const printStyles = `
  @page {
    margin: 14mm;
  }

  body {
    margin: 0;
    background: #f5f5f5;
    color: #333;
    font-family: Arial, sans-serif;
  }

  .report-page {
    max-width: 1100px;
    margin: 0 auto;
    padding: 28px;
    background: #fff;
  }

  .report-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    border-bottom: 2px solid #007bff;
    margin-bottom: 24px;
  }

  .report-header h1 {
    margin: 0 0 12px;
  }

  .report-print-button {
    border: 0;
    border-radius: 4px;
    padding: 10px 16px;
    background: #1769aa;
    color: #fff;
    cursor: pointer;
    font: inherit;
  }

  .report-section {
    margin-bottom: 28px;
  }

  .report-chart {
    width: 100%;
    overflow: hidden;
    background: #fafafa;
    border: 1px solid #dee2e6;
  }

  .report-statistics {
    padding: 16px 20px;
    border-radius: 4px;
    background: #e9ecef;
    color: #333;
  }

  .report-statistics h2 {
    margin: 0 0 12px;
  }

  .report-operation-length {
    margin: 0 0 12px;
  }

  .report-statistics table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }

  .report-statistics th,
  .report-statistics td {
    padding: 6px 10px;
    border-bottom: 1px solid #ced4da;
  }

  .report-statistics thead th {
    font-weight: 700;
  }

  .report-annotation {
    break-inside: avoid;
    page-break-inside: avoid;
    margin-bottom: 18px;
    padding: 16px;
    border: 1px solid #dee2e6;
    border-radius: 4px;
  }

  .report-annotation h3 {
    margin: 0 0 8px;
  }

  .report-annotation time {
    display: block;
    margin-bottom: 12px;
    color: #6c757d;
    font-size: 0.9em;
  }

  .report-comment {
    margin-bottom: 12px;
    padding: 10px;
    border-left: 3px solid #007bff;
    border-radius: 0 4px 4px 0;
    background: #f8f9fa;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  @media print {
    body {
      background: #fff;
    }

    .report-page {
      max-width: none;
      padding: 0;
    }

    .report-print-button {
      display: none;
    }

    .report-chart,
    .report-statistics {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  }
`

function StatisticsSummary({ stats }: { stats: Stats }) {
  return (
    <>
      <p className="report-operation-length">
        <strong>Operation length:</strong> {stats.time}
      </p>
      <p className="tumor-volume">
        <strong>Tumor volume:</strong>{" "}
        {predictVolume({
          small: stats.classifierResults.ch2.small,
          medium: stats.classifierResults.ch2.medium,
          large: stats.classifierResults.ch2.large,
        }).toFixed(3) + "ml"}
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Attribute</th>
            <th scope="col">CH1</th>
            <th scope="col">CH2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Peaks</th>
            <td>{stats.peaks.ch1}</td>
            <td>{stats.peaks.ch2}</td>
          </tr>
          <tr>
            <th scope="row">Small</th>
            <td>{stats.classifierResults.ch1.small}</td>
            <td>{stats.classifierResults.ch2.small}</td>
          </tr>
          <tr>
            <th scope="row">Medium</th>
            <td>{stats.classifierResults.ch1.medium}</td>
            <td>{stats.classifierResults.ch2.medium}</td>
          </tr>
          <tr>
            <th scope="row">Large</th>
            <td>{stats.classifierResults.ch1.large}</td>
            <td>{stats.classifierResults.ch2.large}</td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

export default function ReportPage({
  annotations,
  chunks,
  reportTitle,
  annotationStats,
  totalStats,
  onPrint,
}: ReportPageProps) {
  const extent = getDataExtent(chunks)

  return (
    <>
      <style>{printStyles}</style>
      <main className="report-page">
        <header className="report-header">
          <h1>{reportTitle}</h1>
          <button
            className="report-print-button"
            onClick={onPrint}
            type="button"
          >
            Print / Save as PDF
          </button>
        </header>

        <section className="report-section">
          <h2>Total operation</h2>
          {extent ? (
            <div className="report-chart">
              <StaticSensorChart
                chunks={chunks}
                from={extent[0]}
                to={extent[1]}
                channels={["CH1", "CH2"]}
                height={360}
              />
            </div>
          ) : (
            <p>No sensor data available.</p>
          )}
        </section>

        <section className="report-section report-statistics">
          <h2>Statistics</h2>
          <StatisticsSummary stats={totalStats} />
        </section>

        <section className="report-section">
          <h2>Annotations ({annotations.length})</h2>
          {annotations.map((annotation, index) => (
            <article className="report-annotation" key={annotation.id}>
              <div className="report-chart">
                <StaticSensorChart
                  chunks={chunks}
                  from={annotation.startTime.index}
                  to={annotation.endTime.index}
                  channels={["CH1", "CH2"]}
                  height={250}
                />
              </div>
              <h3>{annotation.title}</h3>
              <time>
                {annotation.startTime.time} - {annotation.endTime.time}
              </time>
              <div className="report-comment">
                {annotation.comment || "No additional comment provided."}
              </div>
              <section className="report-statistics">
                <h2>Statistics</h2>
                <StatisticsSummary stats={annotationStats[index]} />
              </section>
            </article>
          ))}
        </section>
      </main>
    </>
  )
}
