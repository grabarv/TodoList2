import { z } from 'zod'
import { makeCrudRoute, type CrudCtx } from '@open-mercato/shared/lib/crud/factory'
import { CrudHttpError } from '@open-mercato/shared/lib/crud/errors'
import { E } from '@/.mercato/generated/entities.ids.generated'
import {
  assigned_to_user_id,
  created_at,
  created_by_user_id,
  description,
  due_date,
  id,
  is_done,
  priority_level,
  title,
  updated_at,
} from '@/.mercato/generated/entities/task'
import { User } from '@open-mercato/core/modules/auth/data/entities'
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

const taskListItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable().optional(),
  priority_level: taskPriorityValueSchema,
  due_date: z.string().datetime().nullable().optional(),
  assigned_to_user_id: z.string().uuid().nullable().optional(),
  created_by_user_id: z.string().uuid(),
  is_done: z.boolean(),
  created_at: z.string().datetime().optional(),
  updated_at: z.string().datetime().optional(),
})

const taskCreatedSchema = z.object({
  id: z.string().uuid(),
})

type UserValidationInput = {
  createdByUserId?: string
  assignedToUserId?: string | null
}

async function ensureTaskUserIdsExist(input: UserValidationInput, ctx: CrudCtx) {
  const candidateIds = Array.from(
    new Set(
      [input.createdByUserId, input.assignedToUserId].filter(
        (value): value is string => typeof value === 'string' && value.length > 0
      )
    )
  )

  if (candidateIds.length === 0) return

  const em = ctx.container.resolve<any>('em')
  const users = await em.find(User, {
    id: { $in: candidateIds },
    deletedAt: null,
    ...(ctx.auth?.tenantId
      ? {
          $or: [
            { tenantId: ctx.auth.tenantId },
            { tenantId: null },
          ],
        }
      : {}),
  })

  const existingIds = new Set(users.map((user: User) => String(user.id)))
  const fields: Record<string, string> = {}

  if (input.createdByUserId && !existingIds.has(input.createdByUserId)) {
    fields.createdByUserId = 'User not found'
  }
  if (input.assignedToUserId && !existingIds.has(input.assignedToUserId)) {
    fields.assignedToUserId = 'User not found'
  }

  if (Object.keys(fields).length > 0) {
    throw new CrudHttpError(400, {
      error: 'Referenced user does not exist',
      fields,
    })
  }
}

const routeHooks = {
  beforeCreate: async (input: TaskCreateInput, ctx: CrudCtx) => {
    await ensureTaskUserIdsExist(input, ctx)
    return input
  },
  beforeUpdate: async (input: TaskUpdateInput, ctx: CrudCtx) => {
    if (Object.prototype.hasOwnProperty.call(input, 'assignedToUserId')) {
      await ensureTaskUserIdsExist({ assignedToUserId: input.assignedToUserId ?? null }, ctx)
    }
    return input
  },
}

export const { metadata, GET, POST, PUT, DELETE } = makeCrudRoute({
  metadata: {
    GET: { requireAuth: true, requireFeatures: ['example.todos.view'] },
    POST: { requireAuth: true, requireFeatures: ['example.todos.manage'] },
    PUT: { requireAuth: true, requireFeatures: ['example.todos.manage'] },
    DELETE: { requireAuth: true, requireFeatures: ['example.todos.manage'] },
  },
  orm: {
    entity: Task,
    idField: 'id',
    softDeleteField: 'deletedAt',
  },
  indexer: { entityType: E.example.task },
  list: {
    schema: taskListSchema,
    entityId: E.example.task,
    fields: [
      id,
      title,
      description,
      priority_level,
      due_date,
      assigned_to_user_id,
      created_by_user_id,
      is_done,
      created_at,
      updated_at,
    ],
    sortFieldMap: {
      id,
      title,
      priority_level,
      due_date,
      is_done,
      created_at,
      updated_at,
    },
    buildFilters: async (query: TaskListQuery) => {
      const filters: Record<string, unknown> = {}
      if (query.id) filters.id = query.id
      if (query.title) filters.title = { $ilike: `%${query.title}%` }
      if (query.priorityLevel) filters.priority_level = query.priorityLevel
      if (query.assignedToUserId) filters.assigned_to_user_id = query.assignedToUserId
      if (query.createdByUserId) filters.created_by_user_id = query.createdByUserId
      if (query.isDone !== undefined) filters.is_done = query.isDone
      if (query.dueFrom || query.dueTo) {
        const range: { $gte?: Date; $lte?: Date } = {}
        if (query.dueFrom) range.$gte = new Date(query.dueFrom)
        if (query.dueTo) range.$lte = new Date(query.dueTo)
        filters.due_date = range
      }
      return filters
    },
  },
  create: {
    schema: taskCreateSchema,
    mapToEntity: (input: TaskCreateInput) => ({
      title: input.title,
      description: input.description ?? null,
      priorityLevel: input.priorityLevel,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      assignedToUserId: input.assignedToUserId ?? null,
      createdByUserId: input.createdByUserId,
      isDone: input.isDone ?? false,
    }),
    response: (entity) => ({ id: String(entity.id) }),
  },
  update: {
    schema: taskUpdateSchema,
    getId: (input: TaskUpdateInput) => input.id,
    applyToEntity: (entity, input: TaskUpdateInput) => {
      if (input.title !== undefined) entity.title = input.title
      if (input.description !== undefined) entity.description = input.description ?? null
      if (input.priorityLevel !== undefined) entity.priorityLevel = input.priorityLevel
      if (Object.prototype.hasOwnProperty.call(input, 'dueDate')) {
        entity.dueDate = input.dueDate ? new Date(input.dueDate) : null
      }
      if (Object.prototype.hasOwnProperty.call(input, 'assignedToUserId')) {
        entity.assignedToUserId = input.assignedToUserId ?? null
      }
      if (input.isDone !== undefined) entity.isDone = input.isDone
    },
    response: () => ({ ok: true }),
  },
  del: {
    idFrom: 'body',
    softDelete: true,
    response: () => ({ ok: true }),
  },
  hooks: routeHooks,
})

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
