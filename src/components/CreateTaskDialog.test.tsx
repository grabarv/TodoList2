import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { CreateTaskDialog } from "./CreateTaskDialog"

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => <button {...props}>{children}</button>,
}))

jest.mock("@/components/ui/input", () => ({
  Input: ({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))

jest.mock("@open-mercato/ui/backend/utils/apiCall", () => ({
  apiCall: jest.fn(),
}))

jest.mock("@open-mercato/shared/lib/i18n/context", () => ({
  useT: () => (key: string, fallback: string) => fallback || key,
}))

jest.mock("@open-mercato/ui/primitives/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}))

jest.mock("@open-mercato/ui/primitives/label", () => ({
  Label: ({ children, ...props }: { children: React.ReactNode }) => <label {...props}>{children}</label>,
}))

const mockApiCall = apiCall as jest.MockedFunction<typeof apiCall>

describe("CreateTaskDialog", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("creates a task and sends username + createdByUserId payload", async () => {
    const onCreated = jest.fn()
    mockApiCall.mockResolvedValue({ ok: true, status: 200, result: { id: "task-1" } } as never)

    render(<CreateTaskDialog userId="creator-1" onCreated={onCreated} />)

    fireEvent.click(screen.getByRole("button", { name: "New task" }))
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "  Buy milk  " } })
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "  from store  " } })
    fireEvent.change(screen.getByLabelText("Priority"), { target: { value: "high" } })
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "2030-09-09" } })
    fireEvent.change(screen.getByLabelText("Assign to username"), { target: { value: "john" } })
    fireEvent.click(screen.getByRole("button", { name: "Create task" }))

    await waitFor(() => expect(mockApiCall).toHaveBeenCalledTimes(1))
    const [path, options] = mockApiCall.mock.calls[0]
    expect(path).toBe("/api/example/tasks")
    expect(options?.method).toBe("POST")
    expect(options?.headers).toEqual(
      expect.objectContaining({
        "content-type": "application/json",
        "x-om-unauthorized-redirect": "0",
        "x-om-forbidden-redirect": "0",
      })
    )

    const payload = JSON.parse(String(options?.body))
    expect(payload).toEqual(
      expect.objectContaining({
        title: "Buy milk",
        description: "from store",
        priorityLevel: "high",
        dueDate: "2030-09-09T00:00:00.000Z",
        assignedToUsername: "john",
        createdByUserId: "creator-1",
      })
    )

    expect(onCreated).toHaveBeenCalledTimes(1)
  })

  it("shows API error when create fails", async () => {
    mockApiCall.mockResolvedValue({ ok: false, status: 400, result: { error: "Referenced user does not exist" } } as never)

    render(<CreateTaskDialog userId="creator-1" />)
    fireEvent.click(screen.getByRole("button", { name: "New task" }))
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Task title" } })
    fireEvent.click(screen.getByRole("button", { name: "Create task" }))

    await waitFor(() => expect(screen.getByText("Referenced user does not exist")).toBeInTheDocument())
  })
})
