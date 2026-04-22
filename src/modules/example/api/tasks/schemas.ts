import { z } from 'zod'
import { taskPriorityValueSchema } from '../../data/validators'

export const invitationStatusSchema = z.enum(['pending', 'accepted', 'declined'])
export const taskStatusSchema = z.enum(['pending_acceptance', 'active', 'declined', 'done'])

export type InvitationStatus = z.infer<typeof invitationStatusSchema>

export type TaskInvitationRecord = {
  taskId: string
  senderUserId: string
  recipientUserId: string
  status: InvitationStatus
}

export const taskListItemSchema = z.object({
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

export const taskCreatedSchema = z.object({
  id: z.string().uuid(),
})
