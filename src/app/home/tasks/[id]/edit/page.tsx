"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@open-mercato/ui/primitives/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type TaskItem = {
  id: string
  title: string
  description?: string | null
  priority_level: "low" | "normal" | "high" | "critical"
  due_date?: string | null
  is_done: boolean
}

type TaskListResponse = {
  items?: TaskItem[]
}

function toDateInputValue(value?: string | null) {
  if (!value) return ""
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return ""
  const year = parsed.getUTCFullYear()
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0")
  const day = String(parsed.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export default function EditTaskPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const taskId = typeof params?.id === "string" ? params.id : ""

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priorityLevel, setPriorityLevel] = useState<"low" | "normal" | "high" | "critical">("normal")
  const [dueDate, setDueDate] = useState("")
  const [isDone, setIsDone] = useState(false)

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
        const response = await apiCall<TaskListResponse>(`/api/example/tasks?id=${encodeURIComponent(taskId)}&pageSize=1`, {
          method: "GET",
        })
        if (!response.ok) {
          if (!active) return
          setError(response.result && "error" in response.result ? String((response.result as any).error) : "Failed to load task.")
          setLoading(false)
          return
        }

        const task = response.result?.items?.[0]
        if (!task) {
          if (!active) return
          setError("Task not found.")
          setLoading(false)
          return
        }

        if (!active) return
        setTitle(task.title || "")
        setDescription(task.description || "")
        setPriorityLevel(task.priority_level || "normal")
        setDueDate(toDateInputValue(task.due_date))
        setIsDone(Boolean(task.is_done))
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

  async function handleSave() {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError("Title is required.")
      return
    }

    setSaving(true)
    setError(null)
    try {
      const payload = {
        id: taskId,
        title: cleanTitle,
        description: description.trim() ? description.trim() : null,
        priorityLevel,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : null,
        isDone,
      }

      const response = await apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        setError(response.result?.error || "Failed to update task.")
        return
      }

      router.push("/home")
      router.refresh()
    } catch {
      setError("Failed to update task.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-svh w-full bg-muted/20 p-4 md:p-8">
      <Card className="mx-auto w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Edit task</CardTitle>
          <CardDescription>Update task information and save your changes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading task...</p>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-title-page">Title</Label>
                <Input
                  id="edit-task-title-page"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  disabled={saving}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-description-page">Description</Label>
                <textarea
                  id="edit-task-description-page"
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  disabled={saving}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-priority-page">Priority</Label>
                <select
                  id="edit-task-priority-page"
                  value={priorityLevel}
                  onChange={(event) => setPriorityLevel(event.target.value as "low" | "normal" | "high" | "critical")}
                  disabled={saving}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-due-date-page">Due date</Label>
                <Input
                  id="edit-task-due-date-page"
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  disabled={saving}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={(event) => setIsDone(event.target.checked)}
                  disabled={saving}
                />
                Mark as done
              </label>
            </>
          )}

          {error ? <p className="text-sm text-destructive">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => router.push("/home")} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving || loading}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
