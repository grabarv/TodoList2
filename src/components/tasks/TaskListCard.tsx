"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle2, Clock } from "lucide-react"
import type { TaskItem } from "./types"
import { formatDateOnly } from "./utils"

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

type TaskListCardProps = {
  title: string
  description: string
  tasks: TaskItem[]
  onSelect: (task: TaskItem) => void
}

export function TaskListCard({ title, description, tasks, onSelect }: TaskListCardProps) {
  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No tasks yet</p>
        ) : (
          <div className="space-y-3">
            {tasks.slice(0, 5).map((task) => (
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
                      {task.due_date ? (
                        <span className="text-xs text-muted-foreground">{formatDateOnly(task.due_date)}</span>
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
