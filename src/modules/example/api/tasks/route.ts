import { z } from 'zod'
import { Task } from '../../data/entities'
import {
  taskCreateSchema,
  taskListSchema,
  taskUpdateSchema,
  type TaskCreateInput,
  type TaskUpdateInput,
} from '../../data/validators'
import {
  createExampleCrudOpenApi,
  createExamplePagedListResponseSchema,
  exampleOkSchema,
} from '../openapi'
import {
  applyInvitationFilters,
  buildFilters,
  buildOrderBy,
  buildRequestContext,
  deleteTaskInvitation,
  emitTaskRealtimeEvent,
  ensureTaskUserIdsExist,
  isTaskAssignedToActor,
  isTaskCreatedByActor,
  json,
  loadInvitationMapForTasks,
  mapTask,
  resolveAssigneeChangeForUpdateInput,
  resolveAssigneeForCreateInput,
  resolveUserNames,
  upsertTaskInvitation,
} from './helpers'
import { taskCreatedSchema, taskListItemSchema, type InvitationStatus } from './schemas'

export const metadata = {
  GET: { requireAuth: false },
  POST: { requireAuth: false },
  PUT: { requireAuth: false },
  DELETE: { requireAuth: false },
}

export async function GET(request: Request) {
  const parsed = taskListSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()))
  if (!parsed.success) {
    return json({ error: 'Invalid query', issues: parsed.error.issues }, 400)
  }

  const { em, actorContext } = await buildRequestContext(request)
  const query = parsed.data
  const filters = buildFilters(query)
  const orderBy = buildOrderBy(query)

  const [items, total] = await em.findAndCount(Task, filters, {
    orderBy,
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  })

  const invitationMap = await loadInvitationMapForTasks(items.map((task: Task) => String(task.id)), em)
  const filteredItems = applyInvitationFilters(items as Task[], invitationMap, query)

  const userNames = await resolveUserNames(
    filteredItems.flatMap((task: Task) => [
      String(task.createdByUserId),
      task.assignedToUserId ? String(task.assignedToUserId) : '',
    ]),
    em
  )

  return json({
    items: filteredItems.map((task: Task) =>
      mapTask(task, userNames, actorContext.userId, invitationMap.get(String(task.id)) ?? null)
    ),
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

  const { resolve, em, actorContext } = await buildRequestContext(request)

  const assigneeResolution = await resolveAssigneeForCreateInput(input, em)
  if (assigneeResolution.error) return assigneeResolution.error
  const assignedToUserId = assigneeResolution.assignedToUserId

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
  const { resolve, em, actorContext } = await buildRequestContext(request)

  const task = await em.findOne(Task, { id: input.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  const invitationMap = await loadInvitationMapForTasks([String(task.id)], em)
  const currentInvitation = invitationMap.get(String(task.id)) ?? null

  const assignedToActor = isTaskAssignedToActor(task, actorContext.userId)
  const createdByActor = isTaskCreatedByActor(task, actorContext.userId)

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

  const assigneeChange = await resolveAssigneeChangeForUpdateInput(input, em)
  if (assigneeChange.error) return assigneeChange.error
  const { hasAssignedUserChange, resolvedAssignedToUserId } = assigneeChange

  if (hasAssignedUserChange) {
    const usersError = await ensureTaskUserIdsExist({ assignedToUserId: resolvedAssignedToUserId ?? null }, em)
    if (usersError) return usersError
  }

  if (assignedToActor && !createdByActor) {
    const nextAssigned = hasAssignedUserChange
      ? (resolvedAssignedToUserId ?? null)
      : (task.assignedToUserId ?? null)
    const titleUnchanged = input.title === undefined || input.title === task.title
    const descriptionUnchanged =
      input.description === undefined ||
      (input.description ?? null) === (task.description ?? null)
    const priorityUnchanged = input.priorityLevel === undefined || input.priorityLevel === task.priorityLevel
    const dueDateUnchanged =
      input.dueDate === undefined ||
      (input.dueDate ? new Date(input.dueDate).toISOString() : null) ===
        (task.dueDate ? task.dueDate.toISOString() : null)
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

  const effectiveAssignee = hasAssignedUserChange
    ? (resolvedAssignedToUserId ?? null)
    : (task.assignedToUserId ?? null)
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

  const { resolve, em, actorContext } = await buildRequestContext(request)
  const task = await em.findOne(Task, { id: parsed.data.id, deletedAt: null })
  if (!task) {
    return json({ error: 'Task not found' }, 404)
  }

  const assignedToActor = isTaskAssignedToActor(task, actorContext.userId)
  const createdByActor = isTaskCreatedByActor(task, actorContext.userId)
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
