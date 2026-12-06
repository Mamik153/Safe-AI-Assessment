import "./dashboard.css"
import "@/features/daily-brief/brief.css"
import { useSyncExternalStore, useState, type ReactNode } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Sun01Icon,
  Activity01Icon,
  BookOpen01Icon,
  Login01Icon,
  Menu01Icon,
  SidebarLeftIcon,
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet"
import { useAppRouter } from "@/app/router"
import { useAuth } from "@/features/auth"

const sections = [
  ["/", "Daily Brief", Sun01Icon],
  ["/live", "Latest readings", Activity01Icon],
  ["/methodology", "Data guide", BookOpen01Icon],
] as const

function subscribePreference(notify: () => void) {
  window.addEventListener("storage", notify)
  return () => window.removeEventListener("storage", notify)
}
function savedPreference() {
  try {
    return localStorage.getItem("brief-sidebar") === "compact"
  } catch {
    return false
  }
}
export function PageShell({ children }: { children: ReactNode }) {
  const { pathname, navigate } = useAppRouter()
  const { user } = useAuth()
  const saved = useSyncExternalStore(
    subscribePreference,
    savedPreference,
    () => false
  )
  const [override, setOverride] = useState<boolean>()
  const collapsed = override ?? saved
  const [open, setOpen] = useState(false)
  function toggle() {
    setOverride(!collapsed)
    try {
      localStorage.setItem("brief-sidebar", collapsed ? "expanded" : "compact")
    } catch {
      /* optional preference */
    }
  }
  function navigation() {
    const items = [
      ...sections,
      ["/login", user ? "Account" : "Sign in", Login01Icon] as const,
    ]
    return (
      <nav aria-label="Dashboard">
        {items.map(([href, label, icon]) => (
          <a
            href={href}
            key={href}
            title={label}
            aria-label={label}
            aria-current={pathname === href ? "page" : undefined}
            onClick={(e) => {
              if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                e.preventDefault()
                setOpen(false)
                navigate(href)
                window.scrollTo(0, 0)
              }
            }}
          >
            <HugeiconsIcon icon={icon} size={19} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    )
  }
  const brand = (
    <div className="desk-brand">
      <span className="desk-mark">
        <HugeiconsIcon icon={Sun01Icon} size={24} />
      </span>
      <strong>Types of AI</strong>
    </div>
  )
  return (
    <div className="desk" data-compact={collapsed}>
      <a className="skip-link" href="#dashboard-content">
        Skip to content
      </a>
      <aside className="desk-sidebar">
        <div className="desk-brand-row">
          {brand}
          <Button
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
            variant="ghost"
            size="icon"
            className="rail-toggle"
            onClick={toggle}
          >
            <HugeiconsIcon icon={SidebarLeftIcon} />
          </Button>
        </div>
        {navigation()}
      </aside>
      <header className="desk-mobile">
        {brand}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            aria-label="Open navigation"
            render={<Button size="icon" variant="outline" />}
          >
            <HugeiconsIcon icon={Menu01Icon} />
          </SheetTrigger>
          <SheetContent side="left" className="desk-drawer">
            <SheetTitle>Types of AI</SheetTitle>
            {navigation()}
          </SheetContent>
        </Sheet>
      </header>
      <main className="desk-main" id="dashboard-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
