import { Card } from "@/components/ui/card"
import { measurementNotes } from "../notes"
export function MethodologyView() {
  return (
    <>
      <div className="brief-title">
        <h1>Data guide</h1>
      </div>
      <p className="page-subtitle">
        How the dashboard reads service-usage.json.
      </p>
      <div className="guide-grid">
        {measurementNotes.map((note) => (
          <Card className="widget" key={note.title}>
            <h2>{note.title}</h2>
            <p>{note.detail}</p>
          </Card>
        ))}
      </div>
    </>
  )
}
