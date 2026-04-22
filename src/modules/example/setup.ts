import { hash } from 'bcryptjs'
import type { EntityManager } from '@mikro-orm/postgresql'
import type { ModuleSetupConfig } from '@open-mercato/shared/modules/setup'
import { hashForLookup } from '@open-mercato/shared/lib/encryption/aes'
import {
  CustomerRole,
  CustomerUser,
  CustomerUserRole,
} from '@open-mercato/core/modules/customer_accounts/data/entities'
import { Task } from './data/entities'

type DemoUserDef = {
  username: string
  email: string
  password: string
  roleSlug: 'portal_admin' | 'buyer' | 'viewer'
}

type SeedUser = {
  id: string
  username: string
  email: string
  password: string
}

const DEMO_USERS: DemoUserDef[] = [
  { username: 'al', email: 'al@example.test', password: 'al123', roleSlug: 'portal_admin' },
  { username: 'bo', email: 'bo@example.test', password: 'bo123', roleSlug: 'buyer' },
  { username: 'cy', email: 'cy@example.test', password: 'cy123', roleSlug: 'buyer' },
  { username: 'di', email: 'di@example.test', password: 'di123', roleSlug: 'viewer' },
]

type TaskBlueprint = {
  title: string
  description: string
  priorityLevel: Task['priorityLevel']
  createdBy: string
  assignedTo?: string | null
  invitationStatus?: 'pending' | 'accepted' | null
  isDone?: boolean
}

function buildDemoTaskBlueprints(): TaskBlueprint[] {
  const users = DEMO_USERS.map((u) => u.username)
  const priorities: Task['priorityLevel'][] = ['low', 'normal', 'high', 'critical']
  const tasks: TaskBlueprint[] = []

  // Every user sends many invitations to every other user (pending + accepted).
  let pairIndex = 0
  for (const sender of users) {
    for (const recipient of users) {
      if (sender === recipient) continue
      const firstPriority = priorities[pairIndex % priorities.length]
      const secondPriority = priorities[(pairIndex + 1) % priorities.length]
      pairIndex += 1

      tasks.push({
        title: `[demo] ${sender}->${recipient} pending handoff`,
        description: `Pending invitation from ${sender} to ${recipient}.`,
        priorityLevel: firstPriority,
        createdBy: sender,
        assignedTo: recipient,
        invitationStatus: 'pending',
      })
      tasks.push({
        title: `[demo] ${sender}->${recipient} accepted follow-up`,
        description: `Accepted invitation from ${sender} to ${recipient}.`,
        priorityLevel: secondPriority,
        createdBy: sender,
        assignedTo: recipient,
        invitationStatus: 'accepted',
      })
    }
  }

  // Personal tasks to ensure each user also has many non-invitation tasks.
  for (const username of users) {
    tasks.push({
      title: `[demo] ${username} personal planning`,
      description: `Private planning task for ${username}.`,
      priorityLevel: 'normal',
      createdBy: username,
      assignedTo: null,
      invitationStatus: null,
    })
    tasks.push({
      title: `[demo] ${username} personal review`,
      description: `Personal review checklist for ${username}.`,
      priorityLevel: 'high',
      createdBy: username,
      assignedTo: username,
      invitationStatus: null,
      isDone: false,
    })
    tasks.push({
      title: `[demo] ${username} personal done`,
      description: `Completed personal task for ${username}.`,
      priorityLevel: 'low',
      createdBy: username,
      assignedTo: username,
      invitationStatus: null,
      isDone: true,
    })
  }

  return tasks
}

const DEMO_TASK_BLUEPRINTS = buildDemoTaskBlueprints()

async function ensureTaskTables(em: EntityManager) {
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
  `)
}

async function ensureDemoUsers(em: EntityManager, tenantId: string, organizationId: string): Promise<SeedUser[]> {
  const seeded: SeedUser[] = []

  for (const demo of DEMO_USERS) {
    const emailHash = hashForLookup(demo.email)
    let user = await em.findOne(CustomerUser, {
      tenantId,
      emailHash,
      deletedAt: null,
    } as any)

    if (!user) {
      const passwordHash = await hash(demo.password, 10)
      user = em.create(CustomerUser, {
        tenantId,
        organizationId,
        email: demo.email,
        emailHash,
        passwordHash,
        displayName: demo.username,
        isActive: true,
        failedLoginAttempts: 0,
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
      } as any)
      em.persist(user)
      await em.flush()
    }

    const role = await em.findOne(CustomerRole, {
      tenantId,
      slug: demo.roleSlug,
      deletedAt: null,
    } as any)

    if (role) {
      const existingUserRole = await em.findOne(CustomerUserRole, {
        user,
        role,
        deletedAt: null,
      } as any)
      if (!existingUserRole) {
        const userRole = em.create(CustomerUserRole, {
          user,
          role,
          createdAt: new Date(),
        } as any)
        em.persist(userRole)
        await em.flush()
      }
    }

    seeded.push({
      id: String(user.id),
      username: demo.username,
      email: demo.email,
      password: demo.password,
    })
  }

  return seeded
}

async function ensureDemoTasks(em: EntityManager, usersByUsername: Record<string, SeedUser>) {
  for (const plan of DEMO_TASK_BLUEPRINTS) {
    const creator = usersByUsername[plan.createdBy]
    if (!creator) continue
    const assignee = plan.assignedTo ? usersByUsername[plan.assignedTo] : null

    let task = await em.findOne(Task, {
      title: plan.title,
      createdByUserId: creator.id,
      deletedAt: null,
    })

    if (!task) {
      task = em.create(Task, {
        title: plan.title,
        description: plan.description,
        priorityLevel: plan.priorityLevel,
        dueDate: null,
        assignedToUserId: assignee?.id ?? null,
        createdByUserId: creator.id,
        isDone: Boolean(plan.isDone),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      em.persist(task)
      await em.flush()
    }

    if (assignee && assignee.id !== creator.id && plan.invitationStatus) {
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
        [String(task.id), creator.id, assignee.id, plan.invitationStatus, plan.invitationStatus]
      )
    } else {
      await em.getConnection().execute(`delete from task_invitations where task_id = ?::uuid`, [String(task.id)])
    }
  }
}

async function seedDemoUsersAndTasks(em: EntityManager, tenantId: string, organizationId: string) {
  await ensureTaskTables(em)

  const users = await ensureDemoUsers(em, tenantId, organizationId)
  const usersByUsername = users.reduce((acc, user) => {
    acc[user.username] = user
    return acc
  }, {} as Record<string, SeedUser>)

  await ensureDemoTasks(em, usersByUsername)
}

export const setup: ModuleSetupConfig = {
  defaultRoleFeatures: {
    superadmin: ['example.*', 'payment_gateways.*', 'shipping_carriers.*'],
    admin: ['example.*', 'payment_gateways.*', 'shipping_carriers.*'],
    employee: ['example.*', 'example.widgets.*', 'payment_gateways.view', 'shipping_carriers.view'],
  },

  async seedDefaults({ em, tenantId, organizationId }) {
    await seedDemoUsersAndTasks(em, tenantId, organizationId)
  },
}

export default setup
