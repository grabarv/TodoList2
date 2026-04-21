import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useRouter } from "next/navigation"
import { fetchTaskById, updateTask } from "@/components/tasks/api"
import { EditTaskPageContent } from "./EditTaskPageContent"

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => <button {...props}>{children}</button>,
}))

jest.mock("@/components/ui/card", () => ({
  Card: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: { children: React.ReactNode }) => <p {...props}>{children}</p>,
  CardHeader: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: { children: React.ReactNode }) => <h2 {...props}>{children}</h2>,
}))

jest.mock("@/components/ui/input", () => ({
  Input: ({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))

jest.mock("@open-mercato/ui/primitives/label", () => ({
  Label: ({ children, ...props }: { children: React.ReactNode }) => <label {...props}>{children}</label>,
}))

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}))

jest.mock("@/components/tasks/api", () => ({
  fetchTaskById: jest.fn(),
  updateTask: jest.fn(),
}))

const mockUseRouter = useRouter as jest.Mock
const mockFetchTaskById = fetchTaskById as jest.MockedFunction<typeof fetchTaskById>
const mockUpdateTask = updateTask as jest.MockedFunction<typeof updateTask>
const pushMock = jest.fn()
const refreshMock = jest.fn()

describe("EditTaskPageContent", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRouter.mockReturnValue({
      push: pushMock,
      refresh: refreshMock,
    })
  })

  it("loads task and saves updated values", async () => {
    mockFetchTaskById.mockResolvedValue({
      ok: true,
      status: 200,
      result: {
        items: [
          {
            id: "task-1",
            title: "Initial title",
            description: "Initial description",
            priority_level: "normal",
            due_date: "2030-09-09T00:00:00.000Z",
            assigned_to_user_name: "john",
            created_by_user_id: "u1",
            is_done: false,
          },
        ],
      },
    } as never)
    mockUpdateTask.mockResolvedValue({ ok: true, status: 200, result: { ok: true } } as never)

    render(<EditTaskPageContent taskId="task-1" />)

    await waitFor(() => expect(screen.getByDisplayValue("Initial title")).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "  Updated title " } })
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "  Updated description  " } })
    fireEvent.change(screen.getByLabelText("Priority"), { target: { value: "critical" } })
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2031-01-01" } })
    fireEvent.change(screen.getByLabelText("Assign to username"), { target: { value: "maria" } })
    fireEvent.click(screen.getByLabelText("Mark as done"))
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(mockUpdateTask).toHaveBeenCalledTimes(1))
    expect(mockUpdateTask).toHaveBeenCalledWith({
      id: "task-1",
      title: "Updated title",
      description: "Updated description",
      priorityLevel: "critical",
      dueDate: "2031-01-01T00:00:00.000Z",
      assignedToUsername: "maria",
      isDone: true,
    })
    expect(pushMock).toHaveBeenCalledWith("/home")
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })

  it("shows validation error when title is empty", async () => {
    mockFetchTaskById.mockResolvedValue({
      ok: true,
      status: 200,
      result: {
        items: [
          {
            id: "task-1",
            title: "Initial title",
            priority_level: "normal",
            created_by_user_id: "u1",
            is_done: false,
          },
        ],
      },
    } as never)

    render(<EditTaskPageContent taskId="task-1" />)

    await waitFor(() => expect(screen.getByDisplayValue("Initial title")).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "   " } })
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }))

    expect(screen.getByText("Title is required.")).toBeInTheDocument()
    expect(mockUpdateTask).not.toHaveBeenCalled()
  })
})
