import { fireEvent, render, screen } from "@testing-library/react"
import { DeleteTaskDialog } from "./DeleteTaskDialog"

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => <button {...props}>{children}</button>,
}))

jest.mock("@open-mercato/ui/primitives/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}))

describe("DeleteTaskDialog", () => {
  it("calls cancel and delete handlers", () => {
    const onOpenChange = jest.fn()
    const onDelete = jest.fn()

    render(
      <DeleteTaskDialog open deleting={false} error={null} onOpenChange={onOpenChange} onDelete={onDelete} />
    )

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)

    fireEvent.click(screen.getByRole("button", { name: "Delete" }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it("shows error text when provided", () => {
    render(
      <DeleteTaskDialog open deleting={false} error="Failed to delete task." onOpenChange={jest.fn()} onDelete={jest.fn()} />
    )

    expect(screen.getByText("Failed to delete task.")).toBeInTheDocument()
  })
})
