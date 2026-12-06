import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, Shield01Icon } from "@hugeicons/core-free-icons"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "../hooks/use-auth"

const DEMO_ACCOUNTS = [
  {
    label: "Maya Chen · Operations Lead",
    badge: "Can review readings",
    email: "maya.chen@safeai.ops",
    password: "ops-morning-2026",
  },
  {
    label: "Devon Patel · Service Viewer",
    badge: "Read-only",
    email: "devon.patel@safeai.ops",
    password: "viewer-2026",
  },
] as const

export function LoginCard({
  onSuccess,
  embedded = false,
}: {
  onSuccess?: () => void
  embedded?: boolean
}) {
  const { login, isLoading, error, authenticated, user, logout } = useAuth()
  const [email, setEmail] = React.useState("maya.chen@safeai.ops")
  const [password, setPassword] = React.useState("ops-morning-2026")

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const ok = await login({ email, password })
    if (ok) {
      onSuccess?.()
    }
  }

  async function handleDemoSignIn(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail)
    setPassword(demoPassword)
    const ok = await login({ email: demoEmail, password: demoPassword })
    if (ok) {
      onSuccess?.()
    }
  }

  return (
    <Card className={embedded ? "border-0 shadow-none ring-0" : "w-full max-w-md"}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HugeiconsIcon
              icon={Shield01Icon}
              strokeWidth={2}
              className="size-5 text-primary"
            />
            <CardTitle>Operations Sign In</CardTitle>
          </div>
          
        </div>
        <CardDescription>
          Sign in to review the latest service readings.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {authenticated && user ? (
          <Alert>
            <HugeiconsIcon icon={Shield01Icon} strokeWidth={2} />
            <AlertTitle>Signed in as {user.name}</AlertTitle>
            <AlertDescription>
              Active role: <strong>{user.roleLabel}</strong> ({user.email}).
            </AlertDescription>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <HugeiconsIcon icon={AlertCircleIcon} strokeWidth={2} />
            <AlertTitle>Sign-in failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ops-email">Work email</Label>
            <Input
              id="ops-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya.chen@safeai.ops"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ops-password">Password</Label>
            <Input
              id="ops-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <Separator />

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            One-click sample personas
          </p>
          <div className="grid gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                type="button"
                variant="outline"
                size="sm"
                className="h-auto justify-between py-2"
                disabled={isLoading}
                onClick={() =>
                  void handleDemoSignIn(account.email, account.password)
                }
              >
                <span className="text-left font-medium">{account.label}</span>
                <Badge variant="secondary">{account.badge}</Badge>
              </Button>
            ))}
          </div>
        </div>
      </CardContent>

      {authenticated ? (
        <CardFooter className="justify-end border-t">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isLoading}
            onClick={() => void logout()}
          >
            Sign out
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}
