"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@open-mercato/ui/primitives/dialog"
import { CheckCircle2, Clock } from "lucide-react"

type TaskItem = {
  id: string
  title: string
  description?: string | null
  priority_level: "low" | "normal" | "high" | "critical"
  due_date?: string | null
  assigned_to_user_id?: string | null
  assigned_to_user_name?: string | null
  created_by_user_id: string
  created_by_user_name?: string | null
  is_done: boolean
  created_at?: string
  updated_at?: string
}

type TasksOverviewProps = {
  created: TaskItem[]
  assigned: TaskItem[]
}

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

function formatDate(value?: string | null) {
  if (!value) return "Not set"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString()
}

function TaskListCard({
  title,
  description,
  tasks,
  onSelect,
}: {
  title: string
  description: string
  tasks: TaskItem[]
  onSelect: (task: TaskItem) => void
}) {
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
                      {task.due_date && (
                        <span className="text-xs text-muted-foreground">
                          {new Date(task.due_date).toLocaleDateString()}
                        </span>
                      )}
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

export function TasksOverview({ created, assigned }: TasksOverviewProps) {
  const router = useRouter()
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null)

  return (
    <>
      <div className="space-y-6">
        <TaskListCard
          title="My Tasks"
          description={`Tasks you created (${created.length})`}
          tasks={created}
          onSelect={setSelectedTask}
        />
        <TaskListCard
          title="Assigned to Me"
          description={`Tasks assigned to you (${assigned.length})`}
          tasks={assigned}
          onSelect={setSelectedTask}
        />
      </div>

      <Dialog
        open={Boolean(selectedTask)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedTask(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedTask?.title ?? "Task details"}</DialogTitle>
            <DialogDescription>Complete information for this task.</DialogDescription>
          </DialogHeader>

          {selectedTask ? (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Description</p>
                <p>{selectedTask.description || "No description"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-muted-foreground">Priority</p>
                  <p className="capitalize">{selectedTask.priority_level}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <p>{selectedTask.is_done ? "Done" : "Pending"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Due date</p>
                  <p>{formatDate(selectedTask.due_date)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Created at</p>
                  <p>{formatDate(selectedTask.created_at)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Updated at</p>
                  <p>{formatDate(selectedTask.updated_at)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Assigned user</p>
                  <p>{selectedTask.assigned_to_user_name || "Not assigned"}</p>
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">Created by</p>
                <p>{selectedTask.created_by_user_name || "Unknown user"}</p>
              </div>
              <div className="pt-2">
                <Button
                  type="button"
                  onClick={() => {
                    const taskId = selectedTask.id
                    setSelectedTask(null)
                    router.push(`/home/tasks/${taskId}/edit`)
                  }}
                >
                  Edit task
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
