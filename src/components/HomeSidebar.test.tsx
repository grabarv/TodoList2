import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { HomeSidebar } from "./HomeSidebar"

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}))

jest.mock("@open-mercato/ui/backend/utils/apiCall", () => ({
  apiCall: jest.fn(),
}))

jest.mock("@open-mercato/shared/lib/i18n/context", () => ({
  useT: () => (key: string, fallback: string) => fallback || key,
}))

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => (
    <button {...props}>{children}</button>
  ),
}))

jest.mock("@/components/CreateTaskDialog", () => ({
  CreateTaskDialog: () => <button type="button">New task</button>,
}))

const mockUseRouter = useRouter as jest.Mock
const mockApiCall = apiCall as jest.MockedFunction<typeof apiCall>
const pushMock = jest.fn()
const refreshMock = jest.fn()

describe("HomeSidebar", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRouter.mockReturnValue({
      push: pushMock,
      refresh: refreshMock,
    })
  })

  it("renders Home, task-section, and Sign out buttons", () => {
    render(<HomeSidebar />)

    expect(screen.getByRole("button", { name: "Home" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Own Tasks" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Assigned to Me" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Others" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument()
  })

  it("navigates to /home when Home is clicked", () => {
    render(<HomeSidebar />)

    fireEvent.click(screen.getByRole("button", { name: "Home" }))

    expect(pushMock).toHaveBeenCalledWith("/home")
    expect(mockApiCall).not.toHaveBeenCalled()
  })

  it("calls logout endpoint and redirects to /login on sign out", async () => {
    mockApiCall.mockResolvedValue({
      ok: true,
      status: 200,
      result: { ok: true },
    } as never)

    render(<HomeSidebar />)
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))

    await waitFor(() => expect(mockApiCall).toHaveBeenCalledTimes(1))
    expect(mockApiCall.mock.calls[0][0]).toBe("/api/customer_accounts/portal/logout")
    expect(mockApiCall.mock.calls[0][1]).toEqual({ method: "POST" })

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/login"))
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })

  it("still redirects to /login when logout API fails", async () => {
    mockApiCall.mockRejectedValue(new Error("Network error"))

    render(<HomeSidebar />)
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))

    await waitFor(() => expect(mockApiCall).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/login"))
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })
})
