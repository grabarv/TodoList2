"use client"
import { useRouter } from "next/navigation"
import { TaskListCard } from "@/components/tasks/TaskListCard"
import type { TaskItem } from "@/components/tasks/types"

export type TasksOverviewProps = {
  ownTasks: TaskItem[]
  assignedToMeTasks: TaskItem[]
  othersTasks: TaskItem[]
}

export function TasksOverview({ ownTasks, assignedToMeTasks, othersTasks }: TasksOverviewProps) {
  const router = useRouter()

  return (
    <>
      <div className="space-y-6">
        <TaskListCard
          title="Own Tasks"
          description={`Created by you and assigned to you (${ownTasks.length})`}
          tasks={ownTasks}
          onSelect={(task) => {
            router.push(`/home/tasks/${task.id}`)
          }}
        />
        <TaskListCard
          title="Assigned to Me"
          description={`Assigned to you, created by others (${assignedToMeTasks.length})`}
          tasks={assignedToMeTasks}
          onSelect={(task) => {
            router.push(`/home/tasks/${task.id}`)
          }}
        />
        <TaskListCard
          title="Others"
          description={`Created by you, assigned to someone else or unassigned (${othersTasks.length})`}
          tasks={othersTasks}
          onSelect={(task) => {
            router.push(`/home/tasks/${task.id}`)
          }}
        />
      </div>
    </>
  )
}
