import { createRequestContainer } from '@open-mercato/shared/lib/di/container'
import { getAuthFromRequest } from '@open-mercato/shared/lib/auth/server'
import { getCustomerAuthFromRequest } from '@open-mercato/core/modules/customer_accounts/lib/customerAuth'
import { DELETE, GET, POST, PUT } from './route'

jest.mock('@open-mercato/shared/lib/di/container', () => ({
  createRequestContainer: jest.fn(),
}))

jest.mock('@open-mercato/shared/lib/auth/server', () => ({
  getAuthFromRequest: jest.fn(),
}))

jest.mock('@open-mercato/core/modules/customer_accounts/lib/customerAuth', () => ({
  getCustomerAuthFromRequest: jest.fn(),
}))

jest.mock('@open-mercato/core/modules/auth/data/entities', () => ({
  User: class User {},
}))

jest.mock('@open-mercato/core/modules/customer_accounts/data/entities', () => ({
  CustomerUser: class CustomerUser {},
}))

jest.mock('../../data/entities', () => ({
  Task: class Task {},
}))

jest.mock('../openapi', () => ({
  createExampleCrudOpenApi: jest.fn(() => ({})),
  createExamplePagedListResponseSchema: jest.fn(() => ({})),
  exampleOkSchema: {},
}))

const mockCreateRequestContainer = createRequestContainer as jest.Mock
const mockGetAuthFromRequest = getAuthFromRequest as jest.Mock
const mockGetCustomerAuthFromRequest = getCustomerAuthFromRequest as jest.Mock

class MockResponse {
  status: number
  headers: Record<string, string>
  private payload: string

  constructor(payload: string, init?: { status?: number; headers?: Record<string, string> }) {
    this.payload = payload
    this.status = init?.status ?? 200
    this.headers = init?.headers ?? {}
  }

  async json() {
    return JSON.parse(this.payload)
  }
}

;(globalThis as unknown as { Response?: typeof MockResponse }).Response = MockResponse as unknown as typeof Response

function buildRequest(method: string, url: string, body?: unknown) {
  return {
    method,
    url,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    json: async () => body ?? {},
  } as unknown as Request
}

function createEmMock() {
  const execute = jest.fn().mockResolvedValue(undefined)
  return {
    getConnection: jest.fn(() => ({ execute })),
    findAndCount: jest.fn().mockResolvedValue([[], 0]),
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    persistAndFlush: jest.fn().mockResolvedValue(undefined),
    flush: jest.fn().mockResolvedValue(undefined),
  }
}

describe('tasks route', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetAuthFromRequest.mockResolvedValue(null)
    mockGetCustomerAuthFromRequest.mockResolvedValue(null)
  })

  it('GET returns 400 for invalid query', async () => {
    const request = buildRequest('GET', 'http://localhost/api/example/tasks?page=0')

    const response = await GET(request)
    const payload = await response.json()

    expect(response.status).toBe(400)
    expect(payload.error).toBe('Invalid query')
    expect(mockCreateRequestContainer).not.toHaveBeenCalled()
  })

  it('GET returns mapped items with permissions and usernames', async () => {
    const actorId = '11111111-1111-4111-8111-111111111111'
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const em = createEmMock()
    em.findAndCount.mockResolvedValue([
      [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          title: 'Assigned to actor',
          description: null,
          priorityLevel: 'normal',
          dueDate: new Date('2030-01-03T00:00:00.000Z'),
          assignedToUserId: actorId,
          createdByUserId: creatorId,
          isDone: false,
          createdAt: new Date('2030-01-01T00:00:00.000Z'),
          updatedAt: new Date('2030-01-02T00:00:00.000Z'),
        },
        {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          title: 'Owned by actor',
          description: 'desc',
          priorityLevel: 'high',
          dueDate: null,
          assignedToUserId: actorId,
          createdByUserId: actorId,
          isDone: true,
          createdAt: new Date('2030-01-01T00:00:00.000Z'),
          updatedAt: new Date('2030-01-02T00:00:00.000Z'),
        },
      ],
      2,
    ])
    em.find.mockImplementation(async (_entity: { name?: string }, where: { id?: { $in?: string[] } }) => {
      const ids = where?.id?.$in ?? []
      if (ids.includes(actorId) || ids.includes(creatorId)) {
        return [
          { id: actorId, name: 'Actor User' },
          { id: creatorId, name: 'Creator User' },
        ]
      }
      return []
    })

    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })
    mockGetAuthFromRequest.mockResolvedValue({ sub: actorId })

    const request = buildRequest('GET', 'http://localhost/api/example/tasks?page=1&pageSize=10')
    const response = await GET(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.total).toBe(2)
    expect(payload.items[0]).toEqual(
      expect.objectContaining({
        title: 'Assigned to actor',
        created_by_user_name: 'Creator User',
        assigned_to_user_name: 'Actor User',
        can_leave: true,
        can_edit: false,
        can_delete: false,
      })
    )
    expect(payload.items[1]).toEqual(
      expect.objectContaining({
        title: 'Owned by actor',
        created_by_user_name: 'Actor User',
        assigned_to_user_name: 'Actor User',
        can_leave: false,
        can_edit: true,
        can_delete: true,
      })
    )
  })

  it('POST returns 400 when createdByUserId is missing', async () => {
    const request = buildRequest('POST', 'http://localhost/api/example/tasks', {
      title: 'Task title',
    })

    const response = await POST(request)
    const payload = await response.json()

    expect(response.status).toBe(400)
    expect(payload.error).toBe('createdByUserId is required')
  })

  it('POST returns 400 when assigned username does not exist', async () => {
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const em = createEmMock()
    em.find.mockResolvedValue([])
    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })

    const request = buildRequest('POST', 'http://localhost/api/example/tasks', {
      title: 'Task title',
      createdByUserId: creatorId,
      assignedToUsername: 'ghost-user',
    })

    const response = await POST(request)
    const payload = await response.json()

    expect(response.status).toBe(400)
    expect(payload.error).toContain('No user found for username "ghost-user"')
  })

  it('POST creates task with assignee resolved from username', async () => {
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const assigneeId = '33333333-3333-4333-8333-333333333333'
    const em = createEmMock()
    em.find.mockImplementation(async (entity: { name?: string }, where: { name?: unknown; displayName?: unknown; id?: { $in?: string[] } }) => {
      if (where?.name) {
        return entity.name === 'User' ? [{ id: assigneeId, name: 'john' }] : []
      }
      if (where?.displayName) {
        return []
      }
      if (where?.id?.$in) {
        return entity.name === 'User'
          ? [
              { id: creatorId, name: 'Creator' },
              { id: assigneeId, name: 'john' },
            ]
          : []
      }
      return []
    })
    em.create.mockImplementation((_entity: unknown, data: unknown) => ({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      ...data,
    }))
    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })

    const request = buildRequest('POST', 'http://localhost/api/example/tasks', {
      title: 'Task title',
      description: 'desc',
      priorityLevel: 'high',
      dueDate: '2030-09-09T00:00:00.000Z',
      createdByUserId: creatorId,
      assignedToUsername: 'john',
      isDone: false,
    })

    const response = await POST(request)
    const payload = await response.json()

    expect(response.status).toBe(201)
    expect(payload).toEqual({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    expect(em.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        title: 'Task title',
        description: 'desc',
        priorityLevel: 'high',
        assignedToUserId: assigneeId,
        createdByUserId: creatorId,
      })
    )
    expect(em.persistAndFlush).toHaveBeenCalledTimes(1)
  })

  it('PUT blocks edits for assigned non-creator users', async () => {
    const actorId = '11111111-1111-4111-8111-111111111111'
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const em = createEmMock()
    em.findOne.mockResolvedValue({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Original title',
      description: null,
      priorityLevel: 'normal',
      dueDate: null,
      assignedToUserId: actorId,
      createdByUserId: creatorId,
      isDone: false,
    })
    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })
    mockGetAuthFromRequest.mockResolvedValue({ sub: actorId })

    const request = buildRequest('PUT', 'http://localhost/api/example/tasks', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Changed title',
    })

    const response = await PUT(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload.error).toBe('Assigned users cannot edit this task. You can only leave the task.')
    expect(em.flush).not.toHaveBeenCalled()
  })

  it('PUT allows leave action for assigned non-creator users', async () => {
    const actorId = '11111111-1111-4111-8111-111111111111'
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const task = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      title: 'Original title',
      description: null,
      priorityLevel: 'normal',
      dueDate: null,
      assignedToUserId: actorId,
      createdByUserId: creatorId,
      isDone: false,
    }
    const em = createEmMock()
    em.findOne.mockResolvedValue(task)
    em.find.mockResolvedValue([])
    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })
    mockGetAuthFromRequest.mockResolvedValue({ sub: actorId })

    const request = buildRequest('PUT', 'http://localhost/api/example/tasks', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      assignedToUsername: null,
    })

    const response = await PUT(request)
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload).toEqual({ ok: true })
    expect(task.assignedToUserId).toBeNull()
    expect(em.flush).toHaveBeenCalledTimes(1)
  })

  it('DELETE blocks delete for assigned non-creator users', async () => {
    const actorId = '11111111-1111-4111-8111-111111111111'
    const creatorId = '22222222-2222-4222-8222-222222222222'
    const em = createEmMock()
    em.findOne.mockResolvedValue({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      assignedToUserId: actorId,
      createdByUserId: creatorId,
      deletedAt: null,
    })
    mockCreateRequestContainer.mockResolvedValue({
      resolve: jest.fn(() => em),
    })
    mockGetAuthFromRequest.mockResolvedValue({ sub: actorId })

    const request = buildRequest('DELETE', 'http://localhost/api/example/tasks', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    })

    const response = await DELETE(request)
    const payload = await response.json()

    expect(response.status).toBe(403)
    expect(payload.error).toBe('Assigned users cannot delete this task. You can leave it by unassigning yourself.')
    expect(em.flush).not.toHaveBeenCalled()
  })
})
