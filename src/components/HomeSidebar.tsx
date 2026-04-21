"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { useT } from "@open-mercato/shared/lib/i18n/context"
import { Button } from "@/components/ui/button"
import { CreateTaskDialog } from "@/components/CreateTaskDialog"

type HomeSidebarProps = {
  userId?: string | null
}

export function HomeSidebar({ userId = null }: HomeSidebarProps) {
  const t = useT()
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)

    try {
      await apiCall<{ ok: boolean }>("/api/customer_accounts/portal/logout", {
        method: "POST",
      })
    } catch {
      // Best effort: continue local logout redirect even if network request fails.
    } finally {
      setSigningOut(false)
      router.push("/login")
      router.refresh()
    }
  }

  return (
    <aside className="w-full border-b bg-card/60 p-4 md:w-64 md:border-b-0 md:border-r md:p-6">
      <div className="space-y-2">
        <Button type="button" className="w-full justify-start" onClick={() => router.push("/home")}>
          {t("home.nav.home", "Home")}
        </Button>
        <Button type="button" variant="outline" className="w-full justify-start" onClick={() => router.push("/home/tasks/own")}>
          {t("home.nav.ownTasks", "Own Tasks")}
        </Button>
        <Button type="button" variant="outline" className="w-full justify-start" onClick={() => router.push("/home/tasks/assigned")}>
          {t("home.nav.assignedToMe", "Assigned to Me")}
        </Button>
        <Button type="button" variant="outline" className="w-full justify-start" onClick={() => router.push("/home/tasks/others")}>
          {t("home.nav.others", "Others")}
        </Button>
        <Button type="button" variant="outline" className="w-full justify-start" onClick={() => router.push("/home/invitations")}>
          {t("home.nav.invitations", "Invitations")}
        </Button>
        <CreateTaskDialog userId={userId} onCreated={() => router.refresh()} />
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start"
          onClick={handleSignOut}
          disabled={signingOut}
        >
          {signingOut
            ? t("home.nav.signingOut", "Signing out...")
            : t("home.nav.signOut", "Sign out")}
        </Button>
      </div>
    </aside>
  )
}
