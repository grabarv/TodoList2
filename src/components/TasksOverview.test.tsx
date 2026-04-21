import { fireEvent, render, screen } from "@testing-library/react"
import { useRouter } from "next/navigation"
import type { TaskItem } from "@/components/tasks/types"
import { TasksOverview } from "./TasksOverview"

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}))

jest.mock("@/components/tasks/TaskListCard", () => ({
  TaskListCard: ({
    title,
    description,
    tasks,
    onSelect,
  }: {
    title: string
    description: string
    tasks: TaskItem[]
    onSelect: (task: TaskItem) => void
  }) => (
    <section>
      <h2>{title}</h2>
      <p>{description}</p>
      {tasks.map((task) => (
        <button key={task.id} type="button" onClick={() => onSelect(task)}>
          {task.title}
        </button>
      ))}
    </section>
  ),
}))

const mockUseRouter = useRouter as jest.Mock
const pushMock = jest.fn()

describe("TasksOverview", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRouter.mockReturnValue({ push: pushMock })
  })

  it("renders three task sections and navigates when selecting task", () => {
    render(
      <TasksOverview
        ownTasks={[{ id: "1", title: "Own task", priority_level: "normal", is_done: false, created_by_user_id: "u1" }]}
        assignedToMeTasks={[
          { id: "2", title: "Assigned task", priority_level: "normal", is_done: false, created_by_user_id: "u2" },
        ]}
        othersTasks={[
          { id: "3", title: "Other task", priority_level: "normal", is_done: false, created_by_user_id: "u1" },
        ]}
      />
    )

    expect(screen.getByText("Own Tasks")).toBeInTheDocument()
    expect(screen.getByText("Assigned to Me")).toBeInTheDocument()
    expect(screen.getByText("Others")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Assigned task" }))
    expect(pushMock).toHaveBeenCalledWith("/home/tasks/2")
  })
})
