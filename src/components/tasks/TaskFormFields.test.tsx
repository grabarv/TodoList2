import { fireEvent, render, screen } from "@testing-library/react"
import { TaskFormFields } from "./TaskFormFields"

jest.mock("@/components/ui/input", () => ({
  Input: ({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))

jest.mock("@open-mercato/ui/primitives/label", () => ({
  Label: ({ children, ...props }: { children: React.ReactNode }) => <label {...props}>{children}</label>,
}))

describe("TaskFormFields", () => {
  it("renders all fields and emits value changes", () => {
    const onTitleChange = jest.fn()
    const onDescriptionChange = jest.fn()
    const onPriorityLevelChange = jest.fn()
    const onDueDateChange = jest.fn()
    const onAssignedToUsernameChange = jest.fn()
    const onIsDoneChange = jest.fn()

    render(
      <TaskFormFields
        title="Initial"
        description="Desc"
        priorityLevel="normal"
        dueDate="2030-09-09"
        assignedToUsername="john"
        isDone={false}
        onTitleChange={onTitleChange}
        onDescriptionChange={onDescriptionChange}
        onPriorityLevelChange={onPriorityLevelChange}
        onDueDateChange={onDueDateChange}
        onAssignedToUsernameChange={onAssignedToUsernameChange}
        onIsDoneChange={onIsDoneChange}
      />
    )

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Updated title" } })
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Updated description" } })
    fireEvent.change(screen.getByLabelText("Priority"), { target: { value: "high" } })
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2031-01-01" } })
    fireEvent.change(screen.getByLabelText("Assign to username"), { target: { value: "maria" } })
    fireEvent.click(screen.getByLabelText("Mark as done"))

    expect(onTitleChange).toHaveBeenCalledWith("Updated title")
    expect(onDescriptionChange).toHaveBeenCalledWith("Updated description")
    expect(onPriorityLevelChange).toHaveBeenCalledWith("high")
    expect(onDueDateChange).toHaveBeenCalledWith("2031-01-01")
    expect(onAssignedToUsernameChange).toHaveBeenCalledWith("maria")
    expect(onIsDoneChange).toHaveBeenCalledWith(true)
  })
})
