"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@open-mercato/ui/primitives/label"
import type { TaskPriority } from "./types"

type TaskFormFieldsProps = {
  title: string
  description: string
  priorityLevel: TaskPriority
  dueDate: string
  assignedToUsername: string
  isDone: boolean
  disabled?: boolean
  onTitleChange: (value: string) => void
  onDescriptionChange: (value: string) => void
  onPriorityLevelChange: (value: TaskPriority) => void
  onDueDateChange: (value: string) => void
  onAssignedToUsernameChange: (value: string) => void
  onIsDoneChange: (value: boolean) => void
}

export function TaskFormFields({
  title,
  description,
  priorityLevel,
  dueDate,
  assignedToUsername,
  isDone,
  disabled = false,
  onTitleChange,
  onDescriptionChange,
  onPriorityLevelChange,
  onDueDateChange,
  onAssignedToUsernameChange,
  onIsDoneChange,
}: TaskFormFieldsProps) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="edit-task-title-page">Title</Label>
        <Input
          id="edit-task-title-page"
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="edit-task-description-page">Description</Label>
        <textarea
          id="edit-task-description-page"
          rows={4}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          disabled={disabled}
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="edit-task-priority-page">Priority</Label>
        <select
          id="edit-task-priority-page"
          value={priorityLevel}
          onChange={(event) => onPriorityLevelChange(event.target.value as TaskPriority)}
          disabled={disabled}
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
          onChange={(event) => onDueDateChange(event.target.value)}
          disabled={disabled}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="edit-task-assigned-username-page">Assign to username</Label>
        <Input
          id="edit-task-assigned-username-page"
          value={assignedToUsername}
          onChange={(event) => onAssignedToUsernameChange(event.target.value)}
          placeholder="Unique username (leave empty to unassign)"
          disabled={disabled}
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isDone}
          onChange={(event) => onIsDoneChange(event.target.checked)}
          disabled={disabled}
        />
        Mark as done
      </label>
    </>
  )
}
