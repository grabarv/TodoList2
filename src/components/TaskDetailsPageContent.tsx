"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog"
import { deleteTask, fetchTaskById } from "@/components/tasks/api"
import type { TaskItem } from "@/components/tasks/types"
import { formatDateTime } from "@/components/tasks/utils"

type TaskDetailsPageContentProps = {
  taskId: string
}

export function TaskDetailsPageContent({ taskId }: TaskDetailsPageContentProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [task, setTask] = useState<TaskItem | null>(null)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadTask() {
      if (!taskId) {
        setError("Task not found.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const response = await fetchTaskById(taskId)

        if (!response.ok) {
          if (!active) return
          setError(response.result?.error || "Failed to load task.")
          setLoading(false)
          return
        }

        const item = response.result?.items?.[0]
        if (!item) {
          if (!active) return
          setError("Task not found.")
          setLoading(false)
          return
        }

        if (!active) return
        setTask(item)
      } catch {
        if (!active) return
        setError("Failed to load task.")
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadTask()
    return () => {
      active = false
    }
  }, [taskId])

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

          {!loading && !error && task ? (
            <>
              <div>
                <p className="text-sm text-muted-foreground">Description</p>
                <p className="text-sm">{task.description || "No description"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Priority</p>
                  <p className="capitalize">{task.priority_level}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <p>{task.is_done ? "Done" : "Pending"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Due date</p>
                  <p>{formatDateTime(task.due_date)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Created by</p>
                  <p>{task.created_by_user_name || "Unknown user"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Assigned user</p>
                  <p>{task.assigned_to_user_name || "Not assigned"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Updated at</p>
                  <p>{formatDateTime(task.updated_at)}</p>
                </div>
              </div>
            </>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => router.push("/home")}>
              Back
            </Button>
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
            <Button
              type="button"
              onClick={() => router.push(`/home/tasks/${taskId}/edit`)}
              disabled={loading || Boolean(error)}
            >
              Edit task
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete task?</DialogTitle>
            <DialogDescription>
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {deleteError ? <p className="text-sm text-destructive">{deleteError}</p> : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={handleDeleteTask} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  )
}
