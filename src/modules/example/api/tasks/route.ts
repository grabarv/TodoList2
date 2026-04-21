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

const invitationStatusSchema = z.enum(['pending', 'accepted', 'declined'])
const taskStatusSchema = z.enum(['pending_acceptance', 'active', 'declined', 'done'])

type InvitationStatus = z.infer<typeof invitationStatusSchema>

type TaskInvitationRecord = {
  taskId: string
  senderUserId: string
  recipientUserId: string
  status: InvitationStatus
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
  invitation_status: invitationStatusSchema.nullable().optional(),
  task_status: taskStatusSchema,
  can_accept_invitation: z.boolean().optional(),
  can_decline_invitation: z.boolean().optional(),
  can_mark_done: z.boolean().optional(),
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

async function ensureTaskInvitationsTableExists(em: any) {
  await em.getConnection().execute(`
    create table if not exists "task_invitations" (
      "id" uuid not null default gen_random_uuid(),
      "task_id" uuid not null,
      "sender_user_id" uuid not null,
      "recipient_user_id" uuid not null,
      "status" text not null default 'pending',
      "responded_at" timestamptz null,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now(),
      constraint "task_invitations_pkey" primary key ("id"),
      constraint "task_invitations_task_unique" unique ("task_id")
    );

    create index if not exists "task_invitations_recipient_idx" on "task_invitations" ("recipient_user_id");
    create index if not exists "task_invitations_sender_idx" on "task_invitations" ("sender_user_id");
  `)
}

function computeTaskStatus(task: Task, invitation: TaskInvitationRecord | null): z.infer<typeof taskStatusSchema> {
  if (task.isDone) return 'done'
  if (!invitation) return 'active'

  if (invitation.status === 'pending') return 'pending_acceptance'
  if (invitation.status === 'declined') return 'declined'
  return 'active'
}

function mapTask(
  task: Task,
  userNames: Map<string, string>,
  actorUserId: string | null,
  invitation: TaskInvitationRecord | null
) {
  const assignedToActor = !!actorUserId && (task.assignedToUserId ?? null) === actorUserId
  const createdByActor = !!actorUserId && String(task.createdByUserId) === actorUserId
  const canLeave = assignedToActor && !createdByActor && invitation?.status !== 'pending'
  const canAcceptInvitation =
    assignedToActor &&
    invitation?.status === 'pending' &&
    String(invitation.recipientUserId) === actorUserId
  const canDeclineInvitation = canAcceptInvitation
  const canMarkDone =
    assignedToActor &&
    !createdByActor &&
    invitation?.status !== 'pending' &&
    !task.isDone
  const canEdit = createdByActor
  const canDelete = createdByActor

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
    invitation_status: invitation?.status ?? null,
    task_status: computeTaskStatus(task, invitation),
    can_accept_invitation: canAcceptInvitation,
    can_decline_invitation: canDeclineInvitation,
    can_mark_done: canMarkDone,
    can_edit: canEdit,
    can_delete: canDelete,
    can_leave: canLeave,
    is_done: Boolean(task.isDone),
    created_at: task.createdAt?.toISOString?.(),
    updated_at: task.updatedAt?.toISOString?.(),
  }
}

type ActorContext = {
  userId: string | null
  tenantId: string | null
  organizationId: string | null
}

async function resolveActorContext(request: Request): Promise<ActorContext> {
  const staffAuth = await getAuthFromRequest(request)
  if (staffAuth?.sub) {
    return {
      userId: String(staffAuth.sub),
      tenantId: staffAuth.tenantId ? String(staffAuth.tenantId) : null,
      organizationId: staffAuth.orgId ? String(staffAuth.orgId) : null,
    }
  }

  const customerAuth = await getCustomerAuthFromRequest(request)
  if (customerAuth?.sub) {
    const orgId =
      typeof (customerAuth as { orgId?: unknown }).orgId === 'string'
        ? String((customerAuth as { orgId: string }).orgId)
        : typeof (customerAuth as { organizationId?: unknown }).organizationId === 'string'
          ? String((customerAuth as unknown as { organizationId: string }).organizationId)
          : null

    return {
      userId: String(customerAuth.sub),
      tenantId: customerAuth.tenantId ? String(customerAuth.tenantId) : null,
      organizationId: orgId,
    }
  }

  return { userId: null, tenantId: null, organizationId: null }
}

async function resolveScopeFromUsers(
  em: any,
  userIds: Array<string | null | undefined>
): Promise<{ tenantId: string | null; organizationId: string | null }> {
  const ids = Array.from(
    new Set(
      userIds.filter((value): value is string => typeof value === 'string' && value.length > 0)
    )
  )
  if (ids.length === 0) {
    return { tenantId: null, organizationId: null }
  }

  const [staffUsers, customerUsers] = await Promise.all([
    em.find(User, { id: { $in: ids }, deletedAt: null }),
    em.find(CustomerUser, { id: { $in: ids }, deletedAt: null }),
  ])

  const firstStaff = (staffUsers as User[]).find((user) => user.tenantId)
  if (firstStaff?.tenantId) {
    return {
      tenantId: String(firstStaff.tenantId),
      organizationId: firstStaff.organizationId ? String(firstStaff.organizationId) : null,
    }
  }

  const firstCustomer = (customerUsers as CustomerUser[]).find((user) => user.tenantId)
  if (firstCustomer?.tenantId) {
    return {
      tenantId: String(firstCustomer.tenantId),
      organizationId: firstCustomer.organizationId ? String(firstCustomer.organizationId) : null,
    }
  }

  return { tenantId: null, organizationId: null }
}

async function emitTaskRealtimeEvent(
  resolve: (name: string) => unknown,
  em: any,
  actorContext: ActorContext,
  input: {
    eventId: 'example.task.created' | 'example.task.updated' | 'example.task.deleted' | 'example.task_invitation.updated'
    taskId: string
    createdByUserId?: string | null
    assignedToUserId?: string | null
    invitationStatus?: InvitationStatus | null
  }
) {
  const eventBus = resolve('eventBus') as {
    emitEvent?: (
      event: string,
      payload: Record<string, unknown>,
      options?: { persistent?: boolean }
    ) => Promise<void>
  }
  if (typeof eventBus?.emitEvent !== 'function') return

  const recipientUserIds = Array.from(
    new Set(
      [input.createdByUserId ?? null, input.assignedToUserId ?? null].filter(
        (value): value is string => typeof value === 'string' && value.length > 0
      )
    )
  )

  const resolvedScope = actorContext.tenantId
    ? { tenantId: actorContext.tenantId, organizationId: actorContext.organizationId }
    : await resolveScopeFromUsers(em, [...recipientUserIds, actorContext.userId])
  if (!resolvedScope.tenantId) return

  const payload: Record<string, unknown> = {
    tenantId: resolvedScope.tenantId,
    organizationId: resolvedScope.organizationId,
    taskId: input.taskId,
    invitationStatus: input.invitationStatus ?? null,
  }

  if (recipientUserIds.length === 1) payload.recipientUserId = recipientUserIds[0]
  if (recipientUserIds.length > 1) payload.recipientUserIds = recipientUserIds

  try {
    await eventBus.emitEvent(input.eventId, payload, { persistent: false })
  } catch {
    // Best-effort only; API mutation must not fail because real-time delivery failed.
  }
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

function readRowString(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return null
}

function normalizeInvitationRow(row: Record<string, unknown>): TaskInvitationRecord | null {
  const taskId = readRowString(row, ['task_id', 'taskId'])
  const senderUserId = readRowString(row, ['sender_user_id', 'senderUserId'])
  const recipientUserId = readRowString(row, ['recipient_user_id', 'recipientUserId'])
  const rawStatus = readRowString(row, ['status'])
  const parsedStatus = invitationStatusSchema.safeParse(rawStatus ?? '')

  if (!taskId || !senderUserId || !recipientUserId || !parsedStatus.success) {
    return null
  }

  return {
    taskId,
    senderUserId,
    recipientUserId,
    status: parsedStatus.data,
  }
}

async function loadInvitationMapForTasks(taskIds: string[], em: any) {
  const ids = Array.from(new Set(taskIds.filter((id) => id)))
  const invitationMap = new Map<string, TaskInvitationRecord>()
  if (ids.length === 0) return invitationMap

  const placeholders = ids.map(() => '?::uuid').join(', ')
  const rows = await em.getConnection().execute(
    `
      select task_id, sender_user_id, recipient_user_id, status
      from task_invitations
      where task_id in (${placeholders})
    `,
    ids
  )

  const normalizedRows = Array.isArray(rows)
    ? rows
    : (rows && typeof rows === 'object' && Array.isArray((rows as { rows?: unknown[] }).rows))
      ? (rows as { rows: unknown[] }).rows
      : []

  for (const row of normalizedRows as Record<string, unknown>[]) {
    const normalized = normalizeInvitationRow(row)
    if (normalized) {
      invitationMap.set(normalized.taskId, normalized)
    }
  }

  return invitationMap
}

async function upsertTaskInvitation(
  input: {
    taskId: string
    senderUserId: string
    recipientUserId: string
    status?: InvitationStatus
  },
  em: any
) {
  const status = input.status ?? 'pending'
  await em.getConnection().execute(
    `
      insert into task_invitations (task_id, sender_user_id, recipient_user_id, status, responded_at, created_at, updated_at)
      values (?::uuid, ?::uuid, ?::uuid, ?, case when ? = 'pending' then null else now() end, now(), now())
      on conflict (task_id)
      do update set
        sender_user_id = excluded.sender_user_id,
        recipient_user_id = excluded.recipient_user_id,
        status = excluded.status,
        responded_at = case when excluded.status = 'pending' then null else now() end,
        updated_at = now()
    `,
    [input.taskId, input.senderUserId, input.recipientUserId, status, status]
  )
}

async function deleteTaskInvitation(taskId: string, em: any) {
  await em.getConnection().execute(`delete from task_invitations where task_id = ?::uuid`, [taskId])
}

export async function GET(request: Request) {
  const parsed = taskListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()))
  if (!parsed.success) {
    return json({ error: 'Invalid query', issues: parsed.error.issues }, 400)
  }

  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)
  await ensureTaskInvitationsTableExists(em)
  const actorContext = await resolveActorContext(request)
  const query = parsed.data
  const filters = buildFilters(query)
  const orderBy = buildOrderBy(query)

  const [items, total] = await em.findAndCount(Task, filters, {
    orderBy,
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  })

  const invitationMap = await loadInvitationMapForTasks(items.map((task: Task) => String(task.id)), em)

  let filteredItems = items as Task[]
  if (query.invitationStatus) {
    filteredItems = filteredItems.filter((task) => {
      const invitation = invitationMap.get(String(task.id))
      return invitation?.status === query.invitationStatus
    })
  }
  if (query.invitationScope === 'sent') {
    filteredItems = filteredItems.filter((task) => {
      const invitation = invitationMap.get(String(task.id))
      return invitation ? String(invitation.senderUserId) === String(query.createdByUserId ?? '') : false
    })
  }
  if (query.invitationScope === 'received') {
    filteredItems = filteredItems.filter((task) => {
      const invitation = invitationMap.get(String(task.id))
      return invitation ? String(invitation.recipientUserId) === String(query.assignedToUserId ?? '') : false
    })
  }

  const userNames = await resolveUserNames(
    filteredItems.flatMap((task: Task) => [String(task.createdByUserId), task.assignedToUserId ? String(task.assignedToUserId) : '']),
    em
  )

  return json({
    items: filteredItems.map((task: Task) => mapTask(task, userNames, actorContext.userId, invitationMap.get(String(task.id)) ?? null)),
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
  await ensureTaskInvitationsTableExists(em)
  const actorContext = await resolveActorContext(request)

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

  if (assignedToUserId && assignedToUserId !== input.createdByUserId) {
    await upsertTaskInvitation(
      {
        taskId: String(task.id),
        senderUserId: input.createdByUserId,
        recipientUserId: assignedToUserId,
        status: 'pending',
      },
      em
    )
    await emitTaskRealtimeEvent(resolve, em, actorContext, {
      eventId: 'example.task_invitation.updated',
      taskId: String(task.id),
      createdByUserId: input.createdByUserId,
      assignedToUserId,
      invitationStatus: 'pending',
    })
  } else {
    await deleteTaskInvitation(String(task.id), em)
  }

  await emitTaskRealtimeEvent(resolve, em, actorContext, {
    eventId: 'example.task.created',
    taskId: String(task.id),
    createdByUserId: input.createdByUserId,
    assignedToUserId,
    invitationStatus: assignedToUserId && assignedToUserId !== input.createdByUserId ? 'pending' : null,
  })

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
  await ensureTaskInvitationsTableExists(em)
  const actorContext = await resolveActorContext(request)

  const task = await em.findOne(Task, { id: input.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  const invitationMap = await loadInvitationMapForTasks([String(task.id)], em)
  const currentInvitation = invitationMap.get(String(task.id)) ?? null

  const assignedToActor = !!actorContext.userId && (task.assignedToUserId ?? null) === actorContext.userId
  const createdByActor = !!actorContext.userId && String(task.createdByUserId) === actorContext.userId

  if (input.invitationAction) {
    if (!actorContext.userId) {
      return json({ error: 'Unauthorized' }, 401)
    }
    if (!assignedToActor) {
      return json({ error: 'Only the invited user can respond to this invitation.' }, 403)
    }
    if (!currentInvitation) {
      return json({ error: 'Invitation not found for this task.' }, 404)
    }
    if (String(currentInvitation.recipientUserId) !== String(actorContext.userId)) {
      return json({ error: 'Only the invitation recipient can respond.' }, 403)
    }
    if (currentInvitation.status !== 'pending') {
      return json({ error: 'Invitation has already been responded to.' }, 409)
    }

    if (input.invitationAction === 'decline') {
      task.deletedAt = new Date()
      await em.flush()
      await deleteTaskInvitation(String(task.id), em)
      await emitTaskRealtimeEvent(resolve, em, actorContext, {
        eventId: 'example.task_invitation.updated',
        taskId: String(task.id),
        createdByUserId: String(currentInvitation.senderUserId),
        assignedToUserId: String(currentInvitation.recipientUserId),
        invitationStatus: 'declined',
      })
      await emitTaskRealtimeEvent(resolve, em, actorContext, {
        eventId: 'example.task.deleted',
        taskId: String(task.id),
        createdByUserId: String(currentInvitation.senderUserId),
        assignedToUserId: String(currentInvitation.recipientUserId),
        invitationStatus: 'declined',
      })
      return json({ ok: true })
    }

    const nextInvitationStatus: InvitationStatus = 'accepted'
    await upsertTaskInvitation(
      {
        taskId: String(task.id),
        senderUserId: String(currentInvitation.senderUserId),
        recipientUserId: String(currentInvitation.recipientUserId),
        status: nextInvitationStatus,
      },
      em
    )
    await emitTaskRealtimeEvent(resolve, em, actorContext, {
      eventId: 'example.task_invitation.updated',
      taskId: String(task.id),
      createdByUserId: String(currentInvitation.senderUserId),
      assignedToUserId: String(currentInvitation.recipientUserId),
      invitationStatus: nextInvitationStatus,
    })
    await emitTaskRealtimeEvent(resolve, em, actorContext, {
      eventId: 'example.task.updated',
      taskId: String(task.id),
      createdByUserId: String(currentInvitation.senderUserId),
      assignedToUserId: String(currentInvitation.recipientUserId),
      invitationStatus: nextInvitationStatus,
    })

    return json({ ok: true })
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
    const canUseMarkDoneAction =
      currentInvitation?.status !== 'pending' &&
      input.isDone === true &&
      task.isDone === false &&
      !hasAssignedUserChange
    const onlyLeaveAction =
      nextAssigned === null &&
      titleUnchanged &&
      descriptionUnchanged &&
      priorityUnchanged &&
      dueDateUnchanged &&
      statusUnchanged

    if (!onlyLeaveAction && !canUseMarkDoneAction) {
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

  const effectiveAssignee = hasAssignedUserChange ? (resolvedAssignedToUserId ?? null) : (task.assignedToUserId ?? null)
  let nextInvitationStatus: InvitationStatus | null = null
  if (effectiveAssignee && effectiveAssignee !== String(task.createdByUserId)) {
    nextInvitationStatus =
      currentInvitation && currentInvitation.recipientUserId === effectiveAssignee
        ? currentInvitation.status
        : 'pending'

    await upsertTaskInvitation(
      {
        taskId: String(task.id),
        senderUserId: String(task.createdByUserId),
        recipientUserId: effectiveAssignee,
        status: nextInvitationStatus,
      },
      em
    )
    await emitTaskRealtimeEvent(resolve, em, actorContext, {
      eventId: 'example.task_invitation.updated',
      taskId: String(task.id),
      createdByUserId: String(task.createdByUserId),
      assignedToUserId: effectiveAssignee,
      invitationStatus: nextInvitationStatus,
    })
  } else {
    await deleteTaskInvitation(String(task.id), em)
    await emitTaskRealtimeEvent(resolve, em, actorContext, {
      eventId: 'example.task_invitation.updated',
      taskId: String(task.id),
      createdByUserId: String(task.createdByUserId),
      assignedToUserId: null,
      invitationStatus: null,
    })
  }

  await emitTaskRealtimeEvent(resolve, em, actorContext, {
    eventId: 'example.task.updated',
    taskId: String(task.id),
    createdByUserId: String(task.createdByUserId),
    assignedToUserId: task.assignedToUserId ?? null,
    invitationStatus: nextInvitationStatus,
  })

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
  await ensureTaskInvitationsTableExists(em)
  const actorContext = await resolveActorContext(request)
  const task = await em.findOne(Task, { id: parsed.data.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  const assignedToActor = !!actorContext.userId && (task.assignedToUserId ?? null) === actorContext.userId
  const createdByActor = !!actorContext.userId && String(task.createdByUserId) === actorContext.userId
  if (assignedToActor && !createdByActor) {
    return json({ error: 'Assigned users cannot delete this task. You can leave it by unassigning yourself.' }, 403)
  }

  task.deletedAt = new Date()
  await em.flush()
  await emitTaskRealtimeEvent(resolve, em, actorContext, {
    eventId: 'example.task.deleted',
    taskId: String(task.id),
    createdByUserId: String(task.createdByUserId),
    assignedToUserId: task.assignedToUserId ?? null,
    invitationStatus: null,
  })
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
