import { render, screen, waitFor } from "@testing-library/react"
import { fetchTaskById } from "@/components/tasks/api"
import { useTaskDetails } from "./useTaskDetails"

jest.mock("@/components/tasks/api", () => ({
  fetchTaskById: jest.fn(),
}))

const mockFetchTaskById = fetchTaskById as jest.MockedFunction<typeof fetchTaskById>

function TestHookConsumer({ taskId }: { taskId: string }) {
  const state = useTaskDetails(taskId)
  return <pre data-testid="state">{JSON.stringify(state)}</pre>
}

describe("useTaskDetails", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("loads task successfully", async () => {
    mockFetchTaskById.mockResolvedValue({
      ok: true,
      status: 200,
      result: {
        items: [
          {
            id: "task-1",
            title: "Task 1",
            priority_level: "normal",
            created_by_user_id: "u1",
            is_done: false,
          },
        ],
      },
    } as never)

    render(<TestHookConsumer taskId="task-1" />)

    await waitFor(() => {
      const value = JSON.parse(screen.getByTestId("state").textContent || "{}")
      expect(value.loading).toBe(false)
      expect(value.error).toBeNull()
      expect(value.task?.id).toBe("task-1")
    })
  })

  it("returns not-found error when taskId is empty", async () => {
    render(<TestHookConsumer taskId="" />)

    await waitFor(() => {
      const value = JSON.parse(screen.getByTestId("state").textContent || "{}")
      expect(value.loading).toBe(false)
      expect(value.error).toBe("Task not found.")
      expect(value.task).toBeNull()
    })
  })
})
