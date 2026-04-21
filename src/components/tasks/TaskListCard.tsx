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

function getTaskStatusText(task: TaskItem) {
  if (task.task_status === "pending_acceptance") return "Pending acceptance"
  if (task.task_status === "declined") return "Declined"
  if (task.task_status === "done" || task.is_done) return "Done"
  return "Pending"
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

function getPriorityWeight(priority: TaskItem["priority_level"]) {
  switch (priority) {
    case "critical":
      return 4
    case "high":
      return 3
    case "normal":
      return 2
    case "low":
      return 1
    default:
      return 0
  }
}

function getTimeValue(value?: string | null, fallback = Number.POSITIVE_INFINITY) {
  if (!value) return fallback
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? fallback : parsed
}

function compareNumbers(a: number, b: number) {
  if (a === b) return 0
  return a < b ? -1 : 1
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
  const [sortBy, setSortBy] = useState<
    "created_desc" | "created_asc" | "priority_desc" | "priority_asc" | "due_soonest" | "due_latest"
  >("created_desc")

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
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    switch (sortBy) {
      case "priority_desc":
        return getPriorityWeight(b.priority_level) - getPriorityWeight(a.priority_level)
      case "priority_asc":
        return getPriorityWeight(a.priority_level) - getPriorityWeight(b.priority_level)
      case "due_soonest":
        return compareNumbers(getTimeValue(a.due_date), getTimeValue(b.due_date))
      case "due_latest":
        return compareNumbers(getTimeValue(b.due_date, Number.NEGATIVE_INFINITY), getTimeValue(a.due_date, Number.NEGATIVE_INFINITY))
      case "created_asc":
        return compareNumbers(getTimeValue(a.created_at), getTimeValue(b.created_at))
      case "created_desc":
      default:
        return compareNumbers(getTimeValue(b.created_at, Number.NEGATIVE_INFINITY), getTimeValue(a.created_at, Number.NEGATIVE_INFINITY))
    }
  })

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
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
          <select
            aria-label={`${title} sort`}
            value={sortBy}
            onChange={(event) =>
              setSortBy(
                event.target.value as
                  | "created_desc"
                  | "created_asc"
                  | "priority_desc"
                  | "priority_asc"
                  | "due_soonest"
                  | "due_latest"
              )
            }
            className="h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
          >
            <option value="created_desc">Created: newest</option>
            <option value="created_asc">Created: oldest</option>
            <option value="priority_desc">Priority: high to low</option>
            <option value="priority_asc">Priority: low to high</option>
            <option value="due_soonest">Due date: soonest first</option>
            <option value="due_latest">Due date: latest first</option>
          </select>
        </div>

        {sortedTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks yet</p>
        ) : (
          <div className="space-y-3">
            {sortedTasks.slice(0, 5).map((task) => (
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
                      <span className="text-xs text-muted-foreground">{getTaskStatusText(task)}</span>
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
