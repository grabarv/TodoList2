"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle2, Clock } from "lucide-react"
import type { TaskItem } from "./types"

function getPriorityColor(priority: string) {
  switch (priority) {
    case "critical":
      return "text-red-600 bg-red-50"
    case "high":
      return "text-orange-600 bg-orange-50"
    case "normal":
      return "text-blue-600 bg-blue-50"
    case "low":
      return "text-green-600 bg-green-50"
    default:
      return "text-gray-600 bg-gray-50"
  }
}

function getStatusIcon(isDone: boolean) {
  if (isDone) {
    return <CheckCircle2 className="w-4 h-4 text-green-600" />
  }
  return <Clock className="w-4 h-4 text-amber-600" />
}

function getDueDateShortText(value?: string | null) {
  if (!value) return null

  const due = new Date(value)
  if (Number.isNaN(due.getTime())) return null

  const now = new Date()
  const diffMs = due.getTime() - now.getTime()
  const oneHour = 60 * 60 * 1000
  const oneDay = 24 * oneHour

  if (Math.abs(diffMs) < oneHour) {
    return "Due now"
  }

  if (diffMs > 0) {
    const days = Math.floor(diffMs / oneDay)
    if (days >= 1) return `Due in ${days}d`
    const hours = Math.max(1, Math.floor(diffMs / oneHour))
    return `Due in ${hours}h`
  }

  const overdueMs = Math.abs(diffMs)
  const days = Math.floor(overdueMs / oneDay)
  if (days >= 1) return `Overdue by ${days}d`
  const hours = Math.max(1, Math.floor(overdueMs / oneHour))
  return `Overdue by ${hours}h`
}

type TaskListCardProps = {
  title: string
  description: string
  tasks: TaskItem[]
  onSelect: (task: TaskItem) => void
}

export function TaskListCard({ title, description, tasks, onSelect }: TaskListCardProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "done" | "undone">("all")
  const [dueFilter, setDueFilter] = useState<"all" | "overdue" | "upcoming">("all")

  const now = new Date()
  const filteredTasks = tasks.filter((task) => {
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "done" ? task.is_done : !task.is_done)

    if (!matchesStatus) return false

    if (dueFilter === "all") return true

    if (!task.due_date) return false
    const dueDate = new Date(task.due_date)
    if (Number.isNaN(dueDate.getTime())) return false

    return dueFilter === "overdue" ? dueDate.getTime() < now.getTime() : dueDate.getTime() >= now.getTime()
  })

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <select
            aria-label={`${title} status filter`}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "all" | "done" | "undone")}
            className="h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
          >
            <option value="all">All status</option>
            <option value="done">Done</option>
            <option value="undone">Undone</option>
          </select>
          <select
            aria-label={`${title} due date filter`}
            value={dueFilter}
            onChange={(event) => setDueFilter(event.target.value as "all" | "overdue" | "upcoming")}
            className="h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
          >
            <option value="all">All due dates</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Upcoming</option>
          </select>
        </div>

        {filteredTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks yet</p>
        ) : (
          <div className="space-y-3">
            {filteredTasks.slice(0, 5).map((task) => (
              <Button
                key={task.id}
                type="button"
                variant="ghost"
                className="h-auto w-full rounded border p-2 hover:bg-muted/50 transition-colors justify-start"
                onClick={() => onSelect(task)}
              >
                <div className="flex w-full items-start gap-2 text-left">
                  {getStatusIcon(task.is_done)}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${task.is_done ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority_level)}`}>
                        {task.priority_level}
                      </span>
                      <span className="text-xs text-muted-foreground">{task.is_done ? "Done" : "Not done"}</span>
                      {task.due_date ? (
                        <span className="text-xs text-muted-foreground">{getDueDateShortText(task.due_date)}</span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
