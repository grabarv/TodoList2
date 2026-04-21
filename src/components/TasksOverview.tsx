"use client"
import { useRouter } from "next/navigation"
import { TaskListCard } from "@/components/tasks/TaskListCard"
import type { TaskItem } from "@/components/tasks/types"

export type TasksOverviewProps = {
  created: TaskItem[]
  assigned: TaskItem[]
}

export function TasksOverview({ created, assigned }: TasksOverviewProps) {
  const router = useRouter()

  return (
    <>
      <div className="space-y-6">
        <TaskListCard
          title="My Tasks"
          description={`Tasks you created (${created.length})`}
          tasks={created}
          onSelect={(task) => {
            router.push(`/home/tasks/${task.id}`)
          }}
        />
        <TaskListCard
          title="Assigned to Me"
          description={`Tasks assigned to you (${assigned.length})`}
          tasks={assigned}
          onSelect={(task) => {
            router.push(`/home/tasks/${task.id}`)
          }}
        />
      </div>
    </>
  )
}
