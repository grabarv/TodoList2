"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { fetchTaskById, updateTask } from "@/components/tasks/api"
import { TaskFormFields } from "@/components/tasks/TaskFormFields"
import type { TaskPriority } from "@/components/tasks/types"
import { toDateInputValue, toIsoStartOfDay } from "@/components/tasks/utils"

type EditTaskPageContentProps = {
  taskId: string
}

export function EditTaskPageContent({ taskId }: EditTaskPageContentProps) {
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priorityLevel, setPriorityLevel] = useState<TaskPriority>("normal")
  const [dueDate, setDueDate] = useState("")
  const [assignedToUsername, setAssignedToUsername] = useState("")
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
        const response = await fetchTaskById(taskId)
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
        setAssignedToUsername(task.assigned_to_user_name || "")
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
      const response = await updateTask({
        id: taskId,
        title: cleanTitle,
        description: description.trim() ? description.trim() : null,
        priorityLevel,
        dueDate: toIsoStartOfDay(dueDate),
        assignedToUsername: assignedToUsername.trim() ? assignedToUsername.trim() : null,
        isDone,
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
            <TaskFormFields
              title={title}
              description={description}
              priorityLevel={priorityLevel}
              dueDate={dueDate}
              assignedToUsername={assignedToUsername}
              isDone={isDone}
              disabled={saving}
              onTitleChange={setTitle}
              onDescriptionChange={setDescription}
              onPriorityLevelChange={setPriorityLevel}
              onDueDateChange={setDueDate}
              onAssignedToUsernameChange={setAssignedToUsername}
              onIsDoneChange={setIsDone}
            />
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
