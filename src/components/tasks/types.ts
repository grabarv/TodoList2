export type TaskPriority = "low" | "normal" | "high" | "critical"

export type TaskItem = {
  id: string
  title: string
  description?: string | null
  priority_level: TaskPriority
  due_date?: string | null
  assigned_to_user_id?: string | null
  assigned_to_user_name?: string | null
  created_by_user_id: string
  created_by_user_name?: string | null
  can_edit?: boolean
  can_delete?: boolean
  can_leave?: boolean
  is_done: boolean
  created_at?: string
  updated_at?: string
}

export type TaskListResponse = {
  items?: TaskItem[]
  error?: string
}

export type TaskUpdatePayload = {
  id: string
  title: string
  description: string | null
  priorityLevel: TaskPriority
  dueDate: string | null
  assignedToUsername?: string | null
  isDone: boolean
}
