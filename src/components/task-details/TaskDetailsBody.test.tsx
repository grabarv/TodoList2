import { render, screen } from "@testing-library/react"
import { TaskDetailsBody } from "./TaskDetailsBody"

describe("TaskDetailsBody", () => {
  it("renders task details using usernames and fallback values", () => {
    render(
      <TaskDetailsBody
        task={{
          id: "task-1",
          title: "Task 1",
          description: null,
          priority_level: "high",
          due_date: "2030-01-01T00:00:00.000Z",
          created_by_user_id: "u1",
          created_by_user_name: "creator",
          assigned_to_user_name: null,
          is_done: false,
          updated_at: "2030-01-02T00:00:00.000Z",
        }}
      />
    )

    expect(screen.getByText("No description")).toBeInTheDocument()
    expect(screen.getByText("high")).toBeInTheDocument()
    expect(screen.getByText("Pending")).toBeInTheDocument()
    expect(screen.getByText("creator")).toBeInTheDocument()
    expect(screen.getByText("Not assigned")).toBeInTheDocument()
  })
})
