"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { acceptTaskInvitation, declineTaskInvitation, deleteTask, leaveTask, markTaskDone } from "@/components/tasks/api"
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
  const [markingDone, setMarkingDone] = useState(false)
  const [markDoneError, setMarkDoneError] = useState<string | null>(null)
  const [markedDoneLocal, setMarkedDoneLocal] = useState(false)

  useEffect(() => {
    setMarkedDoneLocal(false)
  }, [taskId])

  const effectiveTask = task
    ? {
        ...task,
        is_done: markedDoneLocal ? true : task.is_done,
        task_status: markedDoneLocal ? "done" : task.task_status,
        can_mark_done: markedDoneLocal ? false : task.can_mark_done,
      }
    : null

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

  async function handleMarkDone() {
    setMarkingDone(true)
    setMarkDoneError(null)
    try {
      const response = await markTaskDone(taskId)
      if (!response.ok) {
        setMarkDoneError(response.result?.error || "Failed to mark task as done.")
        return
      }
      setMarkedDoneLocal(true)
      router.refresh()
    } catch {
      setMarkDoneError("Failed to mark task as done.")
    } finally {
      setMarkingDone(false)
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
          {markDoneError ? <p className="text-sm text-destructive">{markDoneError}</p> : null}

          {!loading && !error && effectiveTask ? <TaskDetailsBody task={effectiveTask} /> : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => router.push("/home")}>
              Back
            </Button>
            {effectiveTask?.can_accept_invitation ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleInvitationAction("decline")}
                disabled={loading || Boolean(error) || responding !== null}
              >
                {responding === "decline" ? "Declining..." : "Decline invitation"}
              </Button>
            ) : null}
            {effectiveTask?.can_accept_invitation ? (
              <Button
                type="button"
                onClick={() => handleInvitationAction("accept")}
                disabled={loading || Boolean(error) || responding !== null}
              >
                {responding === "accept" ? "Accepting..." : "Accept invitation"}
              </Button>
            ) : null}
            {effectiveTask?.can_leave ? (
              <Button type="button" variant="outline" onClick={handleLeaveTask} disabled={loading || Boolean(error) || leaving}>
                {leaving ? "Leaving..." : "Leave task"}
              </Button>
            ) : null}
            {effectiveTask?.can_mark_done ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleMarkDone}
                disabled={loading || Boolean(error) || markingDone}
              >
                {markingDone ? "Marking..." : "Mark as done"}
              </Button>
            ) : null}
            {effectiveTask?.can_delete !== false ? (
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
            {effectiveTask?.can_edit !== false ? (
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
