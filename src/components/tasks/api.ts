"use client"

import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import type { TaskListResponse, TaskUpdatePayload } from "./types"

export async function fetchTaskById(taskId: string) {
  return apiCall<TaskListResponse>(`/api/example/tasks?id=${encodeURIComponent(taskId)}&pageSize=1`, {
    method: "GET",
  })
}

export async function updateTask(payload: TaskUpdatePayload) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  })
}

export async function deleteTask(id: string) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id }),
  })
}

export async function leaveTask(id: string) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, assignedToUsername: null }),
  })
}

export async function acceptTaskInvitation(id: string) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, invitationAction: "accept" }),
  })
}

export async function declineTaskInvitation(id: string) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, invitationAction: "decline" }),
  })
}

export async function markTaskDone(id: string) {
  return apiCall<{ ok?: boolean; error?: string }>("/api/example/tasks", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, isDone: true }),
  })
}
