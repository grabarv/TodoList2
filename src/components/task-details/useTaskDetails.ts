"use client"

import { useEffect, useState } from "react"
import { fetchTaskById } from "@/components/tasks/api"
import type { TaskItem } from "@/components/tasks/types"

export function useTaskDetails(taskId: string) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [task, setTask] = useState<TaskItem | null>(null)

  useEffect(() => {
    let active = true

    async function loadTask() {
      if (!taskId) {
        setError("Task not found.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const response = await fetchTaskById(taskId)

        if (!response.ok) {
          if (!active) return
          setError(response.result?.error || "Failed to load task.")
          setLoading(false)
          return
        }

        const item = response.result?.items?.[0]
        if (!item) {
          if (!active) return
          setError("Task not found.")
          setLoading(false)
          return
        }

        if (!active) return
        setTask(item)
      } catch {
        if (!active) return
        setError("Failed to load task.")
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadTask()
    return () => {
      active = false
    }
  }, [taskId])

  return { loading, error, task }
}
