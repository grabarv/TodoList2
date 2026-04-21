import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useRouter } from "next/navigation"
import { deleteTask, leaveTask, markTaskDone } from "@/components/tasks/api"
import { useTaskDetails } from "@/components/task-details/useTaskDetails"
import { TaskDetailsPageContent } from "./TaskDetailsPageContent"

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

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}))

jest.mock("@/components/tasks/api", () => ({
  deleteTask: jest.fn(),
  leaveTask: jest.fn(),
  markTaskDone: jest.fn(),
}))

jest.mock("@/components/task-details/useTaskDetails", () => ({
  useTaskDetails: jest.fn(),
}))

jest.mock("@/components/task-details/TaskDetailsBody", () => ({
  TaskDetailsBody: ({ task }: { task: { title: string } }) => <div>Task details body: {task.title}</div>,
}))

jest.mock("@/components/task-details/DeleteTaskDialog", () => ({
  DeleteTaskDialog: ({
    open,
    deleting,
    error,
    onOpenChange,
    onDelete,
  }: {
    open: boolean
    deleting: boolean
    error: string | null
    onOpenChange: (open: boolean) => void
    onDelete: () => void
  }) =>
    open ? (
      <div>
        <button type="button" onClick={() => onOpenChange(false)}>
          Close dialog
        </button>
        <button type="button" disabled={deleting} onClick={onDelete}>
          Confirm delete
        </button>
        {error ? <p>{error}</p> : null}
      </div>
    ) : null,
}))

const mockUseRouter = useRouter as jest.Mock
const mockDeleteTask = deleteTask as jest.MockedFunction<typeof deleteTask>
const mockLeaveTask = leaveTask as jest.MockedFunction<typeof leaveTask>
const mockMarkTaskDone = markTaskDone as jest.MockedFunction<typeof markTaskDone>
const mockUseTaskDetails = useTaskDetails as jest.MockedFunction<typeof useTaskDetails>
const pushMock = jest.fn()
const refreshMock = jest.fn()

describe("TaskDetailsPageContent", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRouter.mockReturnValue({
      push: pushMock,
      refresh: refreshMock,
    })
  })

  it("shows only allowed actions and supports leave task flow", async () => {
    mockUseTaskDetails.mockReturnValue({
      loading: false,
      error: null,
      task: {
        id: "task-1",
        title: "Task 1",
        priority_level: "normal",
        created_by_user_id: "u1",
        is_done: false,
        can_edit: false,
        can_delete: false,
        can_leave: true,
      },
    })
    mockLeaveTask.mockResolvedValue({ ok: true, status: 200, result: { ok: true } } as never)

    render(<TaskDetailsPageContent taskId="task-1" />)

    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Delete task" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Edit task" })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Leave task" }))

    await waitFor(() => expect(mockLeaveTask).toHaveBeenCalledWith("task-1"))
    expect(pushMock).toHaveBeenCalledWith("/home")
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })

  it("opens delete confirmation and deletes task", async () => {
    mockUseTaskDetails.mockReturnValue({
      loading: false,
      error: null,
      task: {
        id: "task-1",
        title: "Task 1",
        priority_level: "normal",
        created_by_user_id: "u1",
        is_done: false,
        can_edit: true,
        can_delete: true,
        can_leave: false,
      },
    })
    mockDeleteTask.mockResolvedValue({ ok: true, status: 200, result: { ok: true } } as never)

    render(<TaskDetailsPageContent taskId="task-1" />)

    fireEvent.click(screen.getByRole("button", { name: "Delete task" }))
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }))

    await waitFor(() => expect(mockDeleteTask).toHaveBeenCalledWith("task-1"))
    expect(pushMock).toHaveBeenCalledWith("/home")
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })

  it("navigates to edit page", () => {
    mockUseTaskDetails.mockReturnValue({
      loading: false,
      error: null,
      task: {
        id: "task-1",
        title: "Task 1",
        priority_level: "normal",
        created_by_user_id: "u1",
        is_done: false,
        can_edit: true,
        can_delete: false,
        can_leave: false,
      },
    })

    render(<TaskDetailsPageContent taskId="task-1" />)
    fireEvent.click(screen.getByRole("button", { name: "Edit task" }))
    expect(pushMock).toHaveBeenCalledWith("/home/tasks/task-1/edit")
  })

  it("allows assigned user to mark task as done", async () => {
    mockUseTaskDetails.mockReturnValue({
      loading: false,
      error: null,
      task: {
        id: "task-1",
        title: "Task 1",
        priority_level: "normal",
        created_by_user_id: "u1",
        is_done: false,
        can_edit: false,
        can_delete: false,
        can_leave: false,
        can_mark_done: true,
      },
    })
    mockMarkTaskDone.mockResolvedValue({ ok: true, status: 200, result: { ok: true } } as never)

    render(<TaskDetailsPageContent taskId="task-1" />)
    fireEvent.click(screen.getByRole("button", { name: "Mark as done" }))

    await waitFor(() => expect(mockMarkTaskDone).toHaveBeenCalledWith("task-1"))
    expect(refreshMock).toHaveBeenCalled()
  })
})
