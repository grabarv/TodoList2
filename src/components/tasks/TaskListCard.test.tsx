import { fireEvent, render, screen } from "@testing-library/react"
import type { TaskItem } from "./types"
import { TaskListCard } from "./TaskListCard"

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

describe("TaskListCard", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2030-01-01T00:00:00.000Z"))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("shows empty state when there are no tasks", () => {
    render(<TaskListCard title="Own Tasks" description="desc" tasks={[]} onSelect={jest.fn()} />)
    expect(screen.getByText("No tasks yet")).toBeInTheDocument()
  })

  it("shows at most 5 tasks and calls onSelect on click", () => {
    const onSelect = jest.fn()
    const tasks = Array.from({ length: 6 }).map((_, index) => ({
      id: `task-${index + 1}`,
      title: `Task ${index + 1}`,
      priority_level: "normal",
      is_done: false,
      created_by_user_id: "user-1",
    })) as TaskItem[]

    render(<TaskListCard title="Own Tasks" description="desc" tasks={tasks} onSelect={onSelect} />)

    expect(screen.getByText("Task 1")).toBeInTheDocument()
    expect(screen.getByText("Task 5")).toBeInTheDocument()
    expect(screen.queryByText("Task 6")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Task 1/i }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "task-1" }))
  })

  it("renders due-date relative text for future and overdue tasks", () => {
    const tasks: TaskItem[] = [
      {
        id: "future",
        title: "Future",
        priority_level: "high",
        due_date: "2030-01-03T01:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
      {
        id: "overdue",
        title: "Overdue",
        priority_level: "low",
        due_date: "2029-12-31T21:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
    ]

    render(<TaskListCard title="Own Tasks" description="desc" tasks={tasks} onSelect={jest.fn()} />)

    expect(screen.getByText("Due in 2d")).toBeInTheDocument()
    expect(screen.getByText("Overdue by 3h")).toBeInTheDocument()
    expect(screen.getAllByText("Not done", { selector: "span" })).toHaveLength(2)
  })

  it("renders explicit done status in short info", () => {
    const tasks: TaskItem[] = [
      {
        id: "done",
        title: "Done task",
        priority_level: "normal",
        is_done: true,
        created_by_user_id: "user-1",
      },
      {
        id: "todo",
        title: "Todo task",
        priority_level: "normal",
        is_done: false,
        created_by_user_id: "user-1",
      },
    ]

    render(<TaskListCard title="Own Tasks" description="desc" tasks={tasks} onSelect={jest.fn()} />)

    expect(screen.getAllByText("Done", { selector: "span" })).toHaveLength(1)
    expect(screen.getAllByText("Not done", { selector: "span" })).toHaveLength(1)
  })

  it("filters tasks by done/undone and overdue/upcoming", () => {
    const tasks: TaskItem[] = [
      {
        id: "done-before",
        title: "Done before",
        priority_level: "normal",
        due_date: "2029-12-31T21:00:00.000Z",
        is_done: true,
        created_by_user_id: "user-1",
      },
      {
        id: "undone-after",
        title: "Undone after",
        priority_level: "normal",
        due_date: "2030-01-02T00:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
      {
        id: "undone-no-due",
        title: "Undone no due",
        priority_level: "normal",
        due_date: null,
        is_done: false,
        created_by_user_id: "user-1",
      },
    ]

    render(<TaskListCard title="Own Tasks" description="desc" tasks={tasks} onSelect={jest.fn()} />)

    fireEvent.change(screen.getByLabelText("Own Tasks status filter"), { target: { value: "done" } })
    expect(screen.getByText("Done before")).toBeInTheDocument()
    expect(screen.queryByText("Undone after")).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Own Tasks status filter"), { target: { value: "undone" } })
    expect(screen.queryByText("Done before")).not.toBeInTheDocument()
    expect(screen.getByText("Undone after")).toBeInTheDocument()
    expect(screen.getByText("Undone no due")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Own Tasks due date filter"), { target: { value: "overdue" } })
    expect(screen.queryByText("Undone after")).not.toBeInTheDocument()
    expect(screen.queryByText("Undone no due")).not.toBeInTheDocument()
    expect(screen.getByText("No tasks yet")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Own Tasks status filter"), { target: { value: "all" } })
    expect(screen.getByText("Done before")).toBeInTheDocument()
    expect(screen.queryByText("Undone no due")).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Own Tasks due date filter"), { target: { value: "upcoming" } })
    expect(screen.getByText("Undone after")).toBeInTheDocument()
    expect(screen.queryByText("Done before")).not.toBeInTheDocument()
  })

  it("sorts tasks by priority, due date, and created date", () => {
    const tasks: TaskItem[] = [
      {
        id: "low-latest",
        title: "Low latest",
        priority_level: "low",
        due_date: "2030-01-05T00:00:00.000Z",
        created_at: "2030-01-03T00:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
      {
        id: "critical-soon",
        title: "Critical soon",
        priority_level: "critical",
        due_date: "2030-01-01T01:00:00.000Z",
        created_at: "2030-01-01T00:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
      {
        id: "normal-middle",
        title: "Normal middle",
        priority_level: "normal",
        due_date: "2030-01-02T00:00:00.000Z",
        created_at: "2030-01-02T00:00:00.000Z",
        is_done: false,
        created_by_user_id: "user-1",
      },
    ]

    render(<TaskListCard title="Own Tasks" description="desc" tasks={tasks} onSelect={jest.fn()} />)

    const getTaskButtonTitles = () =>
      screen
        .getAllByRole("button")
        .map((button) => button.textContent || "")
        .filter((text) => text.includes("Low latest") || text.includes("Critical soon") || text.includes("Normal middle"))
        .map((text) =>
          text.includes("Low latest")
            ? "Low latest"
            : text.includes("Critical soon")
              ? "Critical soon"
              : "Normal middle"
        )

    expect(getTaskButtonTitles()).toEqual(["Low latest", "Normal middle", "Critical soon"])

    fireEvent.change(screen.getByLabelText("Own Tasks sort"), { target: { value: "priority_desc" } })
    expect(getTaskButtonTitles()).toEqual(["Critical soon", "Normal middle", "Low latest"])

    fireEvent.change(screen.getByLabelText("Own Tasks sort"), { target: { value: "due_soonest" } })
    expect(getTaskButtonTitles()).toEqual(["Critical soon", "Normal middle", "Low latest"])

    fireEvent.change(screen.getByLabelText("Own Tasks sort"), { target: { value: "created_asc" } })
    expect(getTaskButtonTitles()).toEqual(["Critical soon", "Normal middle", "Low latest"])
  })
})
