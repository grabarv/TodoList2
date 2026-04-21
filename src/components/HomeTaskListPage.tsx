"use client"

import { useRouter } from 'next/navigation'
import { TaskListCard } from '@/components/tasks/TaskListCard'
import type { TaskItem } from '@/components/tasks/types'

type HomeTaskListPageProps = {
  title: string
  description: string
  tasks: TaskItem[]
}

export function HomeTaskListPage({ title, description, tasks }: HomeTaskListPageProps) {
  const router = useRouter()

  return (
    <TaskListCard
      title={title}
      description={description}
      tasks={tasks}
      onSelect={(task) => {
        router.push(`/home/tasks/${task.id}`)
      }}
    />
  )
}

export default HomeTaskListPage
