import { z } from 'zod'
import { createRequestContainer } from '@open-mercato/shared/lib/di/container'
import { getAuthFromRequest } from '@open-mercato/shared/lib/auth/server'
import { getCustomerAuthFromRequest } from '@open-mercato/core/modules/customer_accounts/lib/customerAuth'
import { User } from '@open-mercato/core/modules/auth/data/entities'
import { CustomerUser } from '@open-mercato/core/modules/customer_accounts/data/entities'
import { Task } from '../../data/entities'
import {
  taskCreateSchema,
  taskListSchema,
  taskPriorityValueSchema,
  taskUpdateSchema,
  type TaskCreateInput,
  type TaskListQuery,
  type TaskUpdateInput,
} from '../../data/validators'
import {
  createExampleCrudOpenApi,
  createExamplePagedListResponseSchema,
  exampleOkSchema,
} from '../openapi'

export const metadata = {
  GET: { requireAuth: false },
  POST: { requireAuth: false },
  PUT: { requireAuth: false },
  DELETE: { requireAuth: false },
}

const taskListItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable().optional(),
  priority_level: taskPriorityValueSchema,
  due_date: z.string().datetime().nullable().optional(),
  assigned_to_user_id: z.string().uuid().nullable().optional(),
  assigned_to_user_name: z.string().nullable().optional(),
  created_by_user_id: z.string().uuid(),
  created_by_user_name: z.string().nullable().optional(),
  can_edit: z.boolean().optional(),
  can_delete: z.boolean().optional(),
  can_leave: z.boolean().optional(),
  is_done: z.boolean(),
  created_at: z.string().datetime().optional(),
  updated_at: z.string().datetime().optional(),
})

const taskCreatedSchema = z.object({
  id: z.string().uuid(),
})

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function ensureTasksTableExists(em: any) {
  await em.getConnection().execute(`
    create table if not exists "tasks" (
      "id" uuid not null default gen_random_uuid(),
      "title" text not null,
      "description" text null,
      "priority_level" text not null default 'normal',
      "due_date" timestamptz null,
      "assigned_to_user_id" uuid null,
      "created_by_user_id" uuid not null,
      "is_done" boolean not null default false,
      "created_at" timestamptz not null,
      "updated_at" timestamptz not null,
      "deleted_at" timestamptz null,
      constraint "tasks_pkey" primary key ("id")
    );
  `)
}

function mapTask(task: Task, userNames: Map<string, string>, actorUserId: string | null) {
  const assignedToActor = !!actorUserId && (task.assignedToUserId ?? null) === actorUserId
  const createdByActor = !!actorUserId && String(task.createdByUserId) === actorUserId
  const canLeave = assignedToActor && !createdByActor
  const canEdit = !canLeave
  const canDelete = !canLeave

  return {
    id: String(task.id),
    title: String(task.title),
    description: task.description ?? null,
    priority_level: task.priorityLevel,
    due_date: task.dueDate ? task.dueDate.toISOString() : null,
    assigned_to_user_id: task.assignedToUserId ?? null,
    assigned_to_user_name: task.assignedToUserId ? (userNames.get(String(task.assignedToUserId)) ?? null) : null,
    created_by_user_id: String(task.createdByUserId),
    created_by_user_name: userNames.get(String(task.createdByUserId)) ?? null,
    can_edit: canEdit,
    can_delete: canDelete,
    can_leave: canLeave,
    is_done: Boolean(task.isDone),
    created_at: task.createdAt?.toISOString?.(),
    updated_at: task.updatedAt?.toISOString?.(),
  }
}

async function resolveActorUserId(request: Request): Promise<string | null> {
  const staffAuth = await getAuthFromRequest(request)
  if (staffAuth?.sub) return String(staffAuth.sub)

  const customerAuth = await getCustomerAuthFromRequest(request)
  if (customerAuth?.sub) return String(customerAuth.sub)

  return null
}

async function resolveUserNames(userIds: string[], em: any) {
  const ids = Array.from(new Set(userIds.filter((id) => typeof id === 'string' && id.length > 0)))
  if (ids.length === 0) return new Map<string, string>()

  const [staffUsers, customerUsers] = await Promise.all([
    em.find(User, { id: { $in: ids }, deletedAt: null }),
    em.find(CustomerUser, { id: { $in: ids }, deletedAt: null }),
  ])

  const names = new Map<string, string>()

  for (const user of staffUsers as User[]) {
    const value = (user.name || user.email || '').trim()
    if (value) names.set(String(user.id), value)
  }

  for (const user of customerUsers as CustomerUser[]) {
    const value = (user.displayName || user.email || '').trim()
    if (value) names.set(String(user.id), value)
  }

  return names
}

async function ensureTaskUserIdsExist(input: { createdByUserId?: string; assignedToUserId?: string | null }, em: any) {
  const candidateIds = Array.from(
    new Set(
      [input.createdByUserId, input.assignedToUserId].filter(
        (value): value is string => typeof value === 'string' && value.length > 0
      )
    )
  )

  if (candidateIds.length === 0) return

  const staffUsers = await em.find(User, {
    id: { $in: candidateIds },
    deletedAt: null,
  })
  const customerUsers = await em.find(CustomerUser, {
    id: { $in: candidateIds },
    deletedAt: null,
  })

  const existingIds = new Set([
    ...staffUsers.map((user: User) => String(user.id)),
    ...customerUsers.map((user: CustomerUser) => String(user.id)),
  ])
  const fields: Record<string, string> = {}

  if (input.createdByUserId && !existingIds.has(input.createdByUserId)) {
    fields.createdByUserId = 'User not found'
  }
  if (input.assignedToUserId && !existingIds.has(input.assignedToUserId)) {
    fields.assignedToUserId = 'User not found'
  }

  if (Object.keys(fields).length > 0) {
    return json({ error: 'Referenced user does not exist', fields }, 400)
  }

  return null
}

async function resolveUniqueUserIdByUsername(username: string, em: any) {
  const normalized = username.trim()
  if (!normalized) return null

  const [staffUsers, customerUsers] = await Promise.all([
    em.find(User, { name: { $ilike: normalized }, deletedAt: null }),
    em.find(CustomerUser, { displayName: { $ilike: normalized }, deletedAt: null }),
  ])

  const candidates = [
    ...staffUsers.map((user: User) => ({ id: String(user.id), label: user.name || user.email || '' })),
    ...customerUsers.map((user: CustomerUser) => ({ id: String(user.id), label: user.displayName || user.email || '' })),
  ]

  if (candidates.length === 0) {
    return { error: json({ error: `No user found for username "${normalized}".` }, 400) }
  }

  if (candidates.length > 1) {
    return {
      error: json(
        { error: `Username "${normalized}" is not unique. Please use a unique username.` },
        400
      ),
    }
  }

  return { userId: candidates[0].id }
}

function buildFilters(query: TaskListQuery) {
  const filters: Record<string, unknown> = {}
  if (!query.withDeleted) filters.deletedAt = null
  if (query.id) filters.id = query.id
  if (query.title) filters.title = { $ilike: `%${query.title}%` }
  if (query.priorityLevel) filters.priorityLevel = query.priorityLevel
  if (query.assignedToUserId) filters.assignedToUserId = query.assignedToUserId
  if (query.createdByUserId) filters.createdByUserId = query.createdByUserId
  if (query.isDone !== undefined) filters.isDone = query.isDone
  if (query.dueFrom || query.dueTo) {
    const range: { $gte?: Date; $lte?: Date } = {}
    if (query.dueFrom) range.$gte = new Date(query.dueFrom)
    if (query.dueTo) range.$lte = new Date(query.dueTo)
    filters.dueDate = range
  }
  return filters
}

function buildOrderBy(query: TaskListQuery) {
  const direction = query.sortDir === 'asc' ? 'asc' : 'desc'
  switch (query.sortField) {
    case 'id':
      return { id: direction }
    case 'title':
      return { title: direction }
    case 'priority_level':
      return { priorityLevel: direction }
    case 'due_date':
      return { dueDate: direction }
    case 'is_done':
      return { isDone: direction }
    case 'updated_at':
      return { updatedAt: direction }
    case 'created_at':
    default:
      return { createdAt: direction }
  }
}

export async function GET(request: Request) {
  const parsed = taskListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()))
  if (!parsed.success) {
    return json({ error: 'Invalid query', issues: parsed.error.issues }, 400)
  }

  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)
  const actorUserId = await resolveActorUserId(request)
  const query = parsed.data
  const filters = buildFilters(query)
  const orderBy = buildOrderBy(query)

  const [items, total] = await em.findAndCount(Task, filters, {
    orderBy,
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  })
  const userNames = await resolveUserNames(
    items.flatMap((task: Task) => [String(task.createdByUserId), task.assignedToUserId ? String(task.assignedToUserId) : '']),
    em
  )

  return json({
    items: items.map((task: Task) => mapTask(task, userNames, actorUserId)),
    total,
    page: query.page,
    pageSize: query.pageSize,
  })
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const parsed = taskCreateSchema.safeParse(body)
  if (!parsed.success) {
    return json({ error: 'Invalid payload', issues: parsed.error.issues }, 400)
  }

  const input: TaskCreateInput = parsed.data
  if (!input.createdByUserId) {
    return json({ error: 'createdByUserId is required' }, 400)
  }

  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)

  let assignedToUserId = input.assignedToUserId ?? null
  if (!assignedToUserId && input.assignedToUsername) {
    const resolved = await resolveUniqueUserIdByUsername(input.assignedToUsername, em)
    if (resolved?.error) return resolved.error
    assignedToUserId = resolved?.userId ?? null
  }

  const usersError = await ensureTaskUserIdsExist(
    { createdByUserId: input.createdByUserId, assignedToUserId },
    em
  )
  if (usersError) return usersError

  const task = em.create(Task, {
    title: input.title,
    description: input.description ?? null,
    priorityLevel: input.priorityLevel,
    dueDate: input.dueDate ? new Date(input.dueDate) : null,
    assignedToUserId,
    createdByUserId: input.createdByUserId,
    isDone: input.isDone ?? false,
  })
  await em.persistAndFlush(task)

  return json({ id: String(task.id) }, 201)
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => ({}))
  const parsed = taskUpdateSchema.safeParse(body)
  if (!parsed.success) {
    return json({ error: 'Invalid payload', issues: parsed.error.issues }, 400)
  }

  const input: TaskUpdateInput = parsed.data
  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)
  const actorUserId = await resolveActorUserId(request)

  const task = await em.findOne(Task, { id: input.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  let resolvedAssignedToUserId: string | null | undefined
  let hasAssignedUserChange = false
  if (Object.prototype.hasOwnProperty.call(input, 'assignedToUserId')) {
    hasAssignedUserChange = true
    resolvedAssignedToUserId = input.assignedToUserId ?? null
  } else if (Object.prototype.hasOwnProperty.call(input, 'assignedToUsername')) {
    hasAssignedUserChange = true
    if (!input.assignedToUsername) {
      resolvedAssignedToUserId = null
    } else {
      const resolved = await resolveUniqueUserIdByUsername(input.assignedToUsername, em)
      if (resolved?.error) return resolved.error
      resolvedAssignedToUserId = resolved?.userId ?? null
    }
  }

  if (hasAssignedUserChange) {
    const usersError = await ensureTaskUserIdsExist({ assignedToUserId: resolvedAssignedToUserId ?? null }, em)
    if (usersError) return usersError
  }

  const assignedToActor = !!actorUserId && (task.assignedToUserId ?? null) === actorUserId
  const createdByActor = !!actorUserId && String(task.createdByUserId) === actorUserId
  if (assignedToActor && !createdByActor) {
    const nextAssigned = hasAssignedUserChange ? (resolvedAssignedToUserId ?? null) : (task.assignedToUserId ?? null)
    const titleUnchanged = input.title === undefined || input.title === task.title
    const descriptionUnchanged =
      input.description === undefined ||
      (input.description ?? null) === (task.description ?? null)
    const priorityUnchanged = input.priorityLevel === undefined || input.priorityLevel === task.priorityLevel
    const dueDateUnchanged =
      input.dueDate === undefined ||
      (input.dueDate ? new Date(input.dueDate).toISOString() : null) === (task.dueDate ? task.dueDate.toISOString() : null)
    const statusUnchanged = input.isDone === undefined || input.isDone === task.isDone
    const onlyLeaveAction =
      nextAssigned === null &&
      titleUnchanged &&
      descriptionUnchanged &&
      priorityUnchanged &&
      dueDateUnchanged &&
      statusUnchanged

    if (!onlyLeaveAction) {
      return json({ error: 'Assigned users cannot edit this task. You can only leave the task.' }, 403)
    }
  }

  if (input.title !== undefined) task.title = input.title
  if (input.description !== undefined) task.description = input.description ?? null
  if (input.priorityLevel !== undefined) task.priorityLevel = input.priorityLevel
  if (Object.prototype.hasOwnProperty.call(input, 'dueDate')) {
    task.dueDate = input.dueDate ? new Date(input.dueDate) : null
  }
  if (hasAssignedUserChange) {
    task.assignedToUserId = resolvedAssignedToUserId ?? null
  }
  if (input.isDone !== undefined) task.isDone = input.isDone

  await em.flush()
  return json({ ok: true })
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => ({}))
  const parsed = z.object({ id: z.string().uuid() }).safeParse(body)
  if (!parsed.success) {
    return json({ error: 'Invalid payload', issues: parsed.error.issues }, 400)
  }

  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)
  const actorUserId = await resolveActorUserId(request)
  const task = await em.findOne(Task, { id: parsed.data.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  const assignedToActor = !!actorUserId && (task.assignedToUserId ?? null) === actorUserId
  const createdByActor = !!actorUserId && String(task.createdByUserId) === actorUserId
  if (assignedToActor && !createdByActor) {
    return json({ error: 'Assigned users cannot delete this task. You can leave it by unassigning yourself.' }, 403)
  }

  task.deletedAt = new Date()
  await em.flush()
  return json({ ok: true })
}

export const openApi = createExampleCrudOpenApi({
  resourceName: 'Task',
  pluralName: 'Tasks',
  querySchema: taskListSchema,
  listResponseSchema: createExamplePagedListResponseSchema(taskListItemSchema),
  create: {
    schema: taskCreateSchema,
    responseSchema: taskCreatedSchema,
    description: 'Creates a task after validating referenced users.',
  },
  update: {
    schema: taskUpdateSchema,
    responseSchema: exampleOkSchema,
    description: 'Updates a task and validates any changed assignee.',
  },
  del: {
    schema: z.object({ id: z.string().uuid() }),
    responseSchema: exampleOkSchema,
    description: 'Soft-deletes a task.',
  },
})
