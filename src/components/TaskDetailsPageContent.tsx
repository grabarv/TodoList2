"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type TaskItem = {
  id: string
  title: string
  description?: string | null
  priority_level: "low" | "normal" | "high" | "critical"
  due_date?: string | null
  assigned_to_user_name?: string | null
  created_by_user_name?: string | null
  is_done: boolean
  created_at?: string
  updated_at?: string
}

type TaskListResponse = {
  items?: TaskItem[]
  error?: string
}

type TaskDetailsPageContentProps = {
  taskId: string
}

function formatDate(value?: string | null) {
  if (!value) return "Not set"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString()
}

export function TaskDetailsPageContent({ taskId }: TaskDetailsPageContentProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [task, setTask] = useState<TaskItem | null>(null)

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
        const response = await apiCall<TaskListResponse>(
          `/api/example/tasks?id=${encodeURIComponent(taskId)}&pageSize=1`,
          { method: "GET" }
        )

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
                  <p>{formatDate(task.due_date)}</p>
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
                  <p>{formatDate(task.updated_at)}</p>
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
              onClick={() => router.push(`/home/tasks/${taskId}/edit`)}
              disabled={loading || Boolean(error)}
            >
              Edit task
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
