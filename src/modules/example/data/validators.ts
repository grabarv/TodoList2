import { z } from 'zod'

export const exampleItemCreateSchema = z.object({
  title: z.string().min(1).max(200),
})

export type ExampleItemCreateInput = z.infer<typeof exampleItemCreateSchema>

export const customerPriorityValueSchema = z.enum(['low', 'normal', 'high', 'critical'])

export const customerPriorityCreateSchema = z.object({
  customerId: z.string().uuid(),
  priority: customerPriorityValueSchema.default('normal'),
})

export const customerPriorityUpdateSchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  priority: customerPriorityValueSchema.optional(),
})

export const customerPriorityListSchema = z.object({
  id: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(50),
  sortField: z.enum(['id', 'customer_id', 'priority', 'created_at']).optional().default('created_at'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
})

export const taskPriorityValueSchema = z.enum(['low', 'normal', 'high', 'critical'])

export const taskCreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000).nullable().optional(),
  priorityLevel: taskPriorityValueSchema.default('normal'),
  dueDate: z.string().datetime().nullable().optional(),
  assignedToUserId: z.string().uuid().nullable().optional(),
  assignedToUsername: z.string().min(1).max(200).nullable().optional(),
  createdByUserId: z.string().uuid().optional(),
  isDone: z.boolean().optional().default(false),
})

export type TaskCreateInput = z.infer<typeof taskCreateSchema>

export const taskUpdateSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(4000).nullable().optional(),
  priorityLevel: taskPriorityValueSchema.optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assignedToUserId: z.string().uuid().nullable().optional(),
  assignedToUsername: z.string().min(1).max(200).nullable().optional(),
  isDone: z.boolean().optional(),
  invitationAction: z.enum(['accept', 'decline']).optional(),
})

export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>

export const taskListSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().optional(),
  priorityLevel: taskPriorityValueSchema.optional(),
  assignedToUserId: z.string().uuid().optional(),
  createdByUserId: z.string().uuid().optional(),
  invitationStatus: z.enum(['pending', 'accepted', 'declined']).optional(),
  invitationScope: z.enum(['sent', 'received']).optional(),
  isDone: z.coerce.boolean().optional(),
  dueFrom: z.string().datetime().optional(),
  dueTo: z.string().datetime().optional(),
  withDeleted: z.coerce.boolean().optional().default(false),
  page: z.coerce.number().min(1).default(1),
  pageSize: z.coerce.number().min(1).max(100).default(50),
  sortField: z.enum(['id', 'title', 'priority_level', 'due_date', 'is_done', 'created_at', 'updated_at']).optional().default('created_at'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
})

export type TaskListQuery = z.infer<typeof taskListSchema>
