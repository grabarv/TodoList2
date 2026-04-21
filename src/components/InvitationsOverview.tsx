"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { acceptTaskInvitation, declineTaskInvitation } from "@/components/tasks/api"
import type { TaskItem } from "@/components/tasks/types"

type InvitationsOverviewProps = {
  sentInvitations: TaskItem[]
  receivedInvitations: TaskItem[]
}

function getStatusLabel(task: TaskItem) {
  if (task.task_status === "pending_acceptance") return "Pending acceptance"
  if (task.task_status === "declined") return "Declined"
  if (task.task_status === "done" || task.is_done) return "Done"
  return "Active"
}

export function InvitationsOverview({ sentInvitations, receivedInvitations }: InvitationsOverviewProps) {
  const router = useRouter()
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleAction(taskId: string, action: "accept" | "decline") {
    setBusyTaskId(taskId)
    setError(null)

    try {
      const response = action === "accept"
        ? await acceptTaskInvitation(taskId)
        : await declineTaskInvitation(taskId)

      if (!response.ok) {
        setError(response.result?.error || "Failed to update invitation.")
        return
      }

      router.refresh()
    } catch {
      setError("Failed to update invitation.")
    } finally {
      setBusyTaskId(null)
    }
  }

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>Received invitations</CardTitle>
          <CardDescription>Tasks assigned to you by other users.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {receivedInvitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No received invitations.</p>
          ) : (
            receivedInvitations.map((task) => (
              <div key={task.id} className="rounded border p-3 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      From: {task.created_by_user_name || "Unknown user"} · Status: {getStatusLabel(task)}
                    </p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => router.push(`/home/tasks/${task.id}`)}>
                    Open
                  </Button>
                </div>

                {task.can_accept_invitation ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyTaskId === task.id}
                      onClick={() => handleAction(task.id, "decline")}
                    >
                      {busyTaskId === task.id ? "Working..." : "Decline"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyTaskId === task.id}
                      onClick={() => handleAction(task.id, "accept")}
                    >
                      {busyTaskId === task.id ? "Working..." : "Accept"}
                    </Button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sent invitations</CardTitle>
          <CardDescription>Tasks you assigned to other users.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sentInvitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sent invitations.</p>
          ) : (
            sentInvitations.map((task) => (
              <div key={task.id} className="rounded border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      To: {task.assigned_to_user_name || "Unknown user"} · Status: {getStatusLabel(task)}
                    </p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => router.push(`/home/tasks/${task.id}`)}>
                    Open
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
