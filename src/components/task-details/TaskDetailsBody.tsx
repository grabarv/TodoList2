"use client"

import type { TaskItem } from "@/components/tasks/types"
import { formatDateTime } from "@/components/tasks/utils"

type TaskDetailsBodyProps = {
  task: TaskItem
}

export function TaskDetailsBody({ task }: TaskDetailsBodyProps) {
  const statusText =
    task.task_status === "pending_acceptance"
      ? "Pending acceptance"
      : task.task_status === "declined"
        ? "Declined"
        : task.task_status === "done" || task.is_done
          ? "Done"
          : "Pending"

  return (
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
          <p>{statusText}</p>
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
  )
}
