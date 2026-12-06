import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Login01Icon, Logout01Icon } from "@hugeicons/core-free-icons"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "../hooks/use-auth"
import { LoginCard } from "./LoginCard"

export function UserSessionMenu() {
  const { authenticated, user, logout } = useAuth()
  const [dialogOpen, setDialogOpen] = React.useState(false)

  if (!authenticated || !user) {
    return (
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger
          render={
            <Button variant="outline" size="sm">
              <HugeiconsIcon
                icon={Login01Icon}
                strokeWidth={2}
                data-icon="inline-start"
              />
              Sign in
            </Button>
          }
        />
        <DialogContent className="p-2 sm:max-w-md">
          <LoginCard embedded onSuccess={() => setDialogOpen(false)} />
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="gap-2 pl-1.5">
            <Avatar size="sm">
              <AvatarFallback>{user.initials}</AvatarFallback>
            </Avatar>
            <span className="hidden sm:inline">{user.name}</span>
            <Badge variant="secondary" className="hidden md:inline-flex">
              {user.role === "ops_lead" ? "Ops Lead" : "Viewer"}
            </Badge>
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-foreground">{user.name}</span>
              <span className="text-xs text-muted-foreground">{user.email}</span>
              <span className="text-xs text-primary">{user.roleLabel}</span>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => void logout()}
        >
          <HugeiconsIcon icon={Logout01Icon} strokeWidth={2} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
