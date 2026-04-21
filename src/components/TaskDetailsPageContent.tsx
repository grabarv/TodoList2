"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { acceptTaskInvitation, declineTaskInvitation, deleteTask, leaveTask } from "@/components/tasks/api"
import { useTaskDetails } from "@/components/task-details/useTaskDetails"
import { TaskDetailsBody } from "@/components/task-details/TaskDetailsBody"
import { DeleteTaskDialog } from "@/components/task-details/DeleteTaskDialog"

type TaskDetailsPageContentProps = {
  taskId: string
}

export function TaskDetailsPageContent({ taskId }: TaskDetailsPageContentProps) {
  const router = useRouter()
  const { loading, error, task } = useTaskDetails(taskId)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const [responding, setResponding] = useState<"accept" | "decline" | null>(null)
  const [respondError, setRespondError] = useState<string | null>(null)

  async function handleDeleteTask() {
    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await deleteTask(taskId)
      if (!response.ok) {
        setDeleteError(response.result?.error || "Failed to delete task.")
        return
      }
      setConfirmDeleteOpen(false)
      router.push("/home")
      router.refresh()
    } catch {
      setDeleteError("Failed to delete task.")
    } finally {
      setDeleting(false)
    }
  }

  async function handleLeaveTask() {
    setLeaving(true)
    setLeaveError(null)
    try {
      const response = await leaveTask(taskId)
      if (!response.ok) {
        setLeaveError(response.result?.error || "Failed to leave task.")
        return
      }
      router.push("/home")
      router.refresh()
    } catch {
      setLeaveError("Failed to leave task.")
    } finally {
      setLeaving(false)
    }
  }

  async function handleInvitationAction(action: "accept" | "decline") {
    setResponding(action)
    setRespondError(null)
    try {
      const response = action === "accept"
        ? await acceptTaskInvitation(taskId)
        : await declineTaskInvitation(taskId)
      if (!response.ok) {
        setRespondError(response.result?.error || "Failed to update invitation.")
        return
      }
      if (action === "decline") {
        router.push("/home/invitations")
        router.refresh()
        return
      }
      router.push("/home")
      router.refresh()
    } catch {
      setRespondError("Failed to update invitation.")
    } finally {
      setResponding(null)
    }
  }

  return (
    <main className="min-h-svh w-full bg-muted/20 p-4 md:p-8">
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>{task?.title || "Task details"}</CardTitle>
          <CardDescription>Full task information.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p className="text-sm text-muted-foreground">Loading task...</p> : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {leaveError ? <p className="text-sm text-destructive">{leaveError}</p> : null}
          {respondError ? <p className="text-sm text-destructive">{respondError}</p> : null}

          {!loading && !error && task ? <TaskDetailsBody task={task} /> : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => router.push("/home")}>
              Back
            </Button>
            {task?.can_accept_invitation ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleInvitationAction("decline")}
                disabled={loading || Boolean(error) || responding !== null}
              >
                {responding === "decline" ? "Declining..." : "Decline invitation"}
              </Button>
            ) : null}
            {task?.can_accept_invitation ? (
              <Button
                type="button"
                onClick={() => handleInvitationAction("accept")}
                disabled={loading || Boolean(error) || responding !== null}
              >
                {responding === "accept" ? "Accepting..." : "Accept invitation"}
              </Button>
            ) : null}
            {task?.can_leave ? (
              <Button type="button" variant="outline" onClick={handleLeaveTask} disabled={loading || Boolean(error) || leaving}>
                {leaving ? "Leaving..." : "Leave task"}
              </Button>
            ) : null}
            {task?.can_delete !== false ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setDeleteError(null)
                  setConfirmDeleteOpen(true)
                }}
                disabled={loading || Boolean(error)}
              >
                Delete task
              </Button>
            ) : null}
            {task?.can_edit !== false ? (
              <Button
                type="button"
                onClick={() => router.push(`/home/tasks/${taskId}/edit`)}
                disabled={loading || Boolean(error)}
              >
                Edit task
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <DeleteTaskDialog
        open={confirmDeleteOpen}
        deleting={deleting}
        error={deleteError}
        onOpenChange={setConfirmDeleteOpen}
        onDelete={handleDeleteTask}
      />
    </main>
  )
}
