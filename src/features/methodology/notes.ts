export const measurementNotes = [
  {
    title: "Service coverage",
    detail:
      "Each reading belongs to a service, region, and calendar date. Selecting a region includes only the readings reported there. A blank chart means there are no matching observations.",
  },
  {
    title: "Failure rate",
    detail:
      "Failed requests divided by total requests, expressed as a percentage. Larger traffic days carry more weight in the period rate. Comparisons use the preceding period of equal length and require complete daily coverage.",
  },
  {
    title: "Traffic and spend",
    detail:
      "Traffic sums reported requests. Spend sums reported USD amounts of $0 or more in integer cents. A reading with negative cost still counts toward requests and failures.",
  },
  {
    title: "Headline comparisons",
    detail: "Weekly changes compare reported values across all services. Missing days are flagged. Last-month changes use the same dates one calendar month earlier and require complete, comparable coverage. The October sample contains no September readings.",
  },
  {
    title: "Reading quality",
    detail:
      "Service names are normalized to lowercase. Exact duplicate rows are counted once. Distinct readings on the same day are retained. Missing P95 latency is shown as unavailable.",
  },
]
