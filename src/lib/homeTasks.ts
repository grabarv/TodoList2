import { getAuthFromCookies } from '@open-mercato/shared/lib/auth/server'
import type { TaskItem } from '@/components/tasks/types'

export type HomeTaskPartitions = {
  ownTasks: TaskItem[]
  assignedToMeTasks: TaskItem[]
  othersTasks: TaskItem[]
}

export type HomeContext = {
  userId: string | null
  welcomeName: string | null
  partitions: HomeTaskPartitions
}

async function fetchTasks(userId: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'

    const createdResponse = await fetch(
      `${baseUrl}/api/example/tasks?createdByUserId=${userId}&pageSize=100`,
      { cache: 'no-store' }
    )
    const createdData = createdResponse.ok ? await createdResponse.json() : { items: [] }

    const assignedResponse = await fetch(
      `${baseUrl}/api/example/tasks?assignedToUserId=${userId}&pageSize=100`,
      { cache: 'no-store' }
    )
    const assignedData = assignedResponse.ok ? await assignedResponse.json() : { items: [] }

    return {
      created: (createdData.items || []) as TaskItem[],
      assigned: (assignedData.items || []) as TaskItem[],
    }
  } catch {
    return { created: [] as TaskItem[], assigned: [] as TaskItem[] }
  }
}

function partitionTasksForHome(userId: string, created: TaskItem[], assigned: TaskItem[]): HomeTaskPartitions {
  const visibleCreated = created.filter((task) => task.task_status !== 'pending_acceptance')
  const visibleAssigned = assigned.filter((task) => task.task_status !== 'pending_acceptance')

  const ownTasks = visibleCreated.filter((task) => (task.assigned_to_user_id ?? null) === userId)
  const othersTasks = visibleCreated.filter((task) => (task.assigned_to_user_id ?? null) !== userId)
  const assignedToMeTasks = visibleAssigned.filter((task) => task.created_by_user_id !== userId)

  return {
    ownTasks,
    assignedToMeTasks,
    othersTasks,
  }
}

export async function resolveHomeContext(): Promise<HomeContext> {
  const auth = await getAuthFromCookies()

  let welcomeName: string | null =
    auth && typeof auth === 'object'
      ? (typeof (auth as { name?: unknown }).name === 'string' && (auth as { name?: string }).name
          ? (auth as { name: string }).name
          : typeof (auth as { email?: unknown }).email === 'string' && (auth as { email?: string }).email
            ? (auth as { email: string }).email
            : null)
      : null

  let userId =
    auth && typeof auth.sub === 'string'
      ? (auth.isApiKey ? (typeof auth.userId === 'string' ? auth.userId : null) : auth.sub)
      : null

  if (!userId) {
    const { getCustomerAuthFromCookies } = await import(
      '@open-mercato/core/modules/customer_accounts/lib/customerAuthServer'
    )
    const customerAuth = await getCustomerAuthFromCookies()
    if (customerAuth?.sub) {
      userId = customerAuth.sub
      welcomeName = customerAuth.displayName || customerAuth.email || customerAuth.sub
    }
  }

  if (!welcomeName && userId) {
    welcomeName = userId
  }

  if (!userId) {
    return {
      userId: null,
      welcomeName,
      partitions: { ownTasks: [], assignedToMeTasks: [], othersTasks: [] },
    }
  }

  const tasks = await fetchTasks(userId)
  return {
    userId,
    welcomeName,
    partitions: partitionTasksForHome(userId, tasks.created, tasks.assigned),
  }
}
