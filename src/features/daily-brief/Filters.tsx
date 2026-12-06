import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import type { BriefSummary, DateRange } from "@/types/brief"
import { serviceLabel } from "./format"
import { HugeiconsIcon } from "@hugeicons/react"
import { FilterHorizontalIcon } from "@hugeicons/core-free-icons"

type Props = {
  range: DateRange
  summary: BriefSummary
  params: URLSearchParams
  update: (patch: Record<string, string>) => void
}

function FilterForm({
  summary,
  range,
  params,
  update,
  done,
}: Props & { done?: () => void }) {
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >
    if (fields.from > fields.to) {
      const end = form.elements.namedItem("to") as HTMLInputElement
      end.setCustomValidity("End date must follow the start date.")
      end.reportValidity()
      return
    }
    update(fields)
    done?.()
  }
  return (
    <form
      className="brief-filters"
      onSubmit={apply}
      onInput={(e) =>
        (
          e.currentTarget.elements.namedItem("to") as HTMLInputElement
        ).setCustomValidity("")
      }
    >
      <label>
        Service
        <select
          name="service"
          defaultValue={params.get("service")?.toLowerCase() ?? ""}
        >
          <option value="">All services</option>
          {summary.services.map((s) => (
            <option key={s} value={s}>
              {serviceLabel(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Region
        <select
          name="region"
          defaultValue={params.get("region")?.toLowerCase() ?? ""}
        >
          <option value="">All regions</option>
          {summary.regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        Reported cost
        <select name="cost" defaultValue={params.get("cost") ?? ""}>
          <option value="">All costs</option>
          <option value="nonnegative">$0 or more</option>
        </select>
      </label>
      {(["from", "to"] as const).map((key) => (
        <label key={key}>
          {key === "from" ? "From" : "To"}
          <Input
            name={key}
            type="date"
            required
            min={summary.bounds.from}
            max={summary.bounds.to}
            defaultValue={range[key]}
          />
        </label>
      ))}
      <Button type="submit">Apply filters</Button>
    </form>
  )
}

export function Filters(props: Props) {
  const [open, setOpen] = useState(false)
  const { params, range } = props
  const key = [
    params.get("service"),
    params.get("region"),
    params.get("cost"),
    range.from,
    range.to,
  ].join("/")
  return (
    <>
      <div className="brief-desktop-filters">
        <FilterForm key={key} {...props} />
      </div>
      <div className="brief-mobile-filters">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" />}>
            <HugeiconsIcon icon={FilterHorizontalIcon} />
            Filters
          </SheetTrigger>
          <SheetContent side="bottom" className="brief-sheet rounded-t-3xl p-6">
            <SheetTitle>Filter service records</SheetTitle>
            <FilterForm key={key} {...props} done={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
