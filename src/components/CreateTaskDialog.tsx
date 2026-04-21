"use client"

import { useState } from "react"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { useT } from "@open-mercato/shared/lib/i18n/context"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@open-mercato/ui/primitives/dialog"
import { Label } from "@open-mercato/ui/primitives/label"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type CreateTaskDialogProps = {
  userId: string | null
  onCreated?: () => void
}

export function CreateTaskDialog({ userId, onCreated }: CreateTaskDialogProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priorityLevel, setPriorityLevel] = useState<"low" | "normal" | "high" | "critical">("normal")
  const [dueDate, setDueDate] = useState("")
  const [assignedToUsername, setAssignedToUsername] = useState("")

  const canSubmit = Boolean(title.trim()) && !saving

  function resetForm() {
    setTitle("")
    setDescription("")
    setPriorityLevel("normal")
    setDueDate("")
    setAssignedToUsername("")
    setError(null)
  }

  async function handleCreateTask() {
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError(t("home.tasks.create.titleRequired", "Title is required."))
      return
    }

    setSaving(true)
    setError(null)

    try {
      const payload = {
        title: cleanTitle,
        description: description.trim() ? description.trim() : null,
        priorityLevel,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : null,
        assignedToUsername: assignedToUsername.trim() ? assignedToUsername.trim() : null,
        ...(userId ? { createdByUserId: userId } : {}),
      }

      const response = await apiCall<{ id?: string; error?: string }>("/api/example/tasks", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-om-unauthorized-redirect": "0",
          "x-om-forbidden-redirect": "0",
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        setError(response.result?.error || t("home.tasks.create.failed", "Failed to create task."))
        return
      }

      setOpen(false)
      resetForm()
      onCreated?.()
    } catch {
      setError(t("home.tasks.create.failed", "Failed to create task."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button type="button" className="w-full justify-start" onClick={() => setOpen(true)}>
        {t("home.nav.newTask", "New task")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          if (!nextOpen) {
            resetForm()
          }
        }}
      >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("home.tasks.create.title", "Create task")}</DialogTitle>
          <DialogDescription>
            {t("home.tasks.create.description", "Add a new task to your personal list.")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="new-task-title">{t("home.tasks.fields.title", "Title")}</Label>
            <Input
              id="new-task-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("home.tasks.fields.titlePlaceholder", "Task title")}
              disabled={saving}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="new-task-description">{t("home.tasks.fields.description", "Description")}</Label>
            <textarea
              id="new-task-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("home.tasks.fields.descriptionPlaceholder", "Optional details")}
              disabled={saving}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="new-task-priority">{t("home.tasks.fields.priority", "Priority")}</Label>
            <select
              id="new-task-priority"
              value={priorityLevel}
              onChange={(event) => setPriorityLevel(event.target.value as "low" | "normal" | "high" | "critical")}
              disabled={saving}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="low">{t("home.tasks.priority.low", "Low")}</option>
              <option value="normal">{t("home.tasks.priority.normal", "Normal")}</option>
              <option value="high">{t("home.tasks.priority.high", "High")}</option>
              <option value="critical">{t("home.tasks.priority.critical", "Critical")}</option>
            </select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="new-task-due-date">{t("home.tasks.fields.dueDate", "Due date")}</Label>
            <Input
              id="new-task-due-date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              disabled={saving}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="new-task-assignee-username">Assign to username</Label>
            <Input
              id="new-task-assignee-username"
              value={assignedToUsername}
              onChange={(event) => setAssignedToUsername(event.target.value)}
              placeholder="Unique username"
              disabled={saving}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            {t("home.tasks.create.cancel", "Cancel")}
          </Button>
          <Button type="button" onClick={handleCreateTask} disabled={!canSubmit}>
            {saving
              ? t("home.tasks.create.creating", "Creating...")
              : t("home.tasks.create.submit", "Create task")}
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
    </>
  )
}
