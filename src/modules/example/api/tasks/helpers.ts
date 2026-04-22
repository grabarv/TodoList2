import { createRequestContainer } from '@open-mercato/shared/lib/di/container'
import { getAuthFromRequest } from '@open-mercato/shared/lib/auth/server'
import { getCustomerAuthFromRequest } from '@open-mercato/core/modules/customer_accounts/lib/customerAuth'
import { User } from '@open-mercato/core/modules/auth/data/entities'
import { CustomerUser } from '@open-mercato/core/modules/customer_accounts/data/entities'
import { Task } from '../../data/entities'
import type { TaskCreateInput, TaskListQuery, TaskUpdateInput } from '../../data/validators'
import { invitationStatusSchema, type InvitationStatus, type TaskInvitationRecord } from './schemas'

export type ActorContext = {
  userId: string | null
  tenantId: string | null
  organizationId: string | null
}

export type RequestContext = {
  resolve: (name: string) => unknown
  em: any
  actorContext: ActorContext
}

export type AssigneeResolution =
  | {
      hasAssignedUserChange: true
      resolvedAssignedToUserId: string | null
      error?: never
    }
  | {
      hasAssignedUserChange: false
      resolvedAssignedToUserId: null
      error?: never
    }
  | {
      hasAssignedUserChange: true
      resolvedAssignedToUserId: null
      error: Response
    }

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

export async function ensureTasksTableExists(em: any) {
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

export async function ensureTaskInvitationsTableExists(em: any) {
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

export async function resolveActorContext(request: Request): Promise<ActorContext> {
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
    const customerAuthRecord = customerAuth as unknown as Record<string, unknown>
    const orgId =
      typeof customerAuthRecord.orgId === 'string'
        ? String(customerAuthRecord.orgId)
        : typeof customerAuthRecord.organizationId === 'string'
          ? String(customerAuthRecord.organizationId)
          : null

    return {
      userId: String(customerAuth.sub),
      tenantId: customerAuth.tenantId ? String(customerAuth.tenantId) : null,
      organizationId: orgId,
    }
  }

  return { userId: null, tenantId: null, organizationId: null }
}

export async function buildRequestContext(request: Request): Promise<RequestContext> {
  const { resolve } = await createRequestContainer()
  const em = resolve('em') as any
  await ensureTasksTableExists(em)
  await ensureTaskInvitationsTableExists(em)
  const actorContext = await resolveActorContext(request)
  return { resolve, em, actorContext }
}

export function isTaskAssignedToActor(task: Task, actorUserId: string | null) {
  return Boolean(actorUserId) && (task.assignedToUserId ?? null) === actorUserId
}

export function isTaskCreatedByActor(task: Task, actorUserId: string | null) {
  return Boolean(actorUserId) && String(task.createdByUserId) === actorUserId
}

export async function resolveScopeFromUsers(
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

export async function emitTaskRealtimeEvent(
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

  const payloadBase: Record<string, unknown> = {
    tenantId: resolvedScope.tenantId,
    organizationId: resolvedScope.organizationId,
    taskId: input.taskId,
    invitationStatus: input.invitationStatus ?? null,
  }

  try {
    if (recipientUserIds.length === 0) {
      await eventBus.emitEvent(input.eventId, payloadBase, { persistent: false })
      return
    }

    if (recipientUserIds.length === 1) {
      await eventBus.emitEvent(
        input.eventId,
        { ...payloadBase, recipientUserId: recipientUserIds[0] },
        { persistent: false }
      )
      return
    }

    // Emit once per recipient for consistent delivery across bridge filters.
    await Promise.all(
      recipientUserIds.map((recipientUserId) =>
        eventBus.emitEvent(
          input.eventId,
          { ...payloadBase, recipientUserId },
          { persistent: false }
        )
      )
    )
  } catch {
    // Best-effort only; API mutation must not fail because real-time delivery failed.
  }
}

export async function resolveUserNames(userIds: string[], em: any) {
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

export async function ensureTaskUserIdsExist(
  input: { createdByUserId?: string; assignedToUserId?: string | null },
  em: any
) {
  const candidateIds = Array.from(
    new Set(
      [input.createdByUserId, input.assignedToUserId].filter(
        (value): value is string => typeof value === 'string' && value.length > 0
      )
    )
  )

  if (candidateIds.length === 0) return null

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

export async function resolveUniqueUserIdByUsername(username: string, em: any) {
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

export async function resolveAssigneeForCreateInput(input: TaskCreateInput, em: any) {
  let assignedToUserId = input.assignedToUserId ?? null

  if (!assignedToUserId && input.assignedToUsername) {
    const resolved = await resolveUniqueUserIdByUsername(input.assignedToUsername, em)
    if (resolved?.error) {
      return { assignedToUserId: null, error: resolved.error }
    }
    assignedToUserId = resolved?.userId ?? null
  }

  return { assignedToUserId }
}

export async function resolveAssigneeChangeForUpdateInput(
  input: TaskUpdateInput,
  em: any
): Promise<AssigneeResolution> {
  if (Object.prototype.hasOwnProperty.call(input, 'assignedToUserId')) {
    return {
      hasAssignedUserChange: true,
      resolvedAssignedToUserId: input.assignedToUserId ?? null,
    }
  }

  if (Object.prototype.hasOwnProperty.call(input, 'assignedToUsername')) {
    if (!input.assignedToUsername) {
      return {
        hasAssignedUserChange: true,
        resolvedAssignedToUserId: null,
      }
    }

    const resolved = await resolveUniqueUserIdByUsername(input.assignedToUsername, em)
    if (resolved?.error) {
      return {
        hasAssignedUserChange: true,
        resolvedAssignedToUserId: null,
        error: resolved.error,
      }
    }

    return {
      hasAssignedUserChange: true,
      resolvedAssignedToUserId: resolved?.userId ?? null,
    }
  }

  return {
    hasAssignedUserChange: false,
    resolvedAssignedToUserId: null,
  }
}

export function applyInvitationFilters(
  items: Task[],
  invitationMap: Map<string, TaskInvitationRecord>,
  query: TaskListQuery
) {
  let filteredItems = items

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

  return filteredItems
}

export function buildFilters(query: TaskListQuery) {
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

export function buildOrderBy(query: TaskListQuery) {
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

export async function loadInvitationMapForTasks(taskIds: string[], em: any) {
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

export async function upsertTaskInvitation(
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

export async function deleteTaskInvitation(taskId: string, em: any) {
  await em.getConnection().execute(`delete from task_invitations where task_id = ?::uuid`, [taskId])
}

function computeTaskStatus(task: Task, invitation: TaskInvitationRecord | null) {
  if (task.isDone) return 'done' as const
  if (!invitation) return 'active' as const

  if (invitation.status === 'pending') return 'pending_acceptance' as const
  if (invitation.status === 'declined') return 'declined' as const
  return 'active' as const
}

export function mapTask(
  task: Task,
  userNames: Map<string, string>,
  actorUserId: string | null,
  invitation: TaskInvitationRecord | null
) {
  const assignedToActor = Boolean(actorUserId) && (task.assignedToUserId ?? null) === actorUserId
  const createdByActor = Boolean(actorUserId) && String(task.createdByUserId) === actorUserId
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
