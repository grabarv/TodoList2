import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { LoginForm } from "./LoginForm"

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}))

jest.mock("@open-mercato/ui/backend/utils/apiCall", () => ({
  apiCall: jest.fn(),
}))

jest.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => <button {...props}>{children}</button>,
}))

jest.mock("@/components/ui/input", () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))

jest.mock("@/components/ui/label", () => ({
  Label: ({ children, ...props }: { children: React.ReactNode } & React.LabelHTMLAttributes<HTMLLabelElement>) => (
    <label {...props}>{children}</label>
  ),
}))

jest.mock("@/components/ui/card", () => ({
  Card: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: { children: React.ReactNode }) => <h2 {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: { children: React.ReactNode }) => <p {...props}>{children}</p>,
  CardContent: ({ children, ...props }: { children: React.ReactNode }) => <div {...props}>{children}</div>,
}))

jest.mock("@open-mercato/shared/lib/i18n/context", () => ({
  useT: () => (key: string, fallback: string, params?: Record<string, string>) => {
    if (!fallback) return key
    if (!params) return fallback
    return fallback.replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? `{${name}}`)
  },
}))

const mockUseRouter = useRouter as jest.Mock
const mockApiCall = apiCall as jest.MockedFunction<typeof apiCall>
const pushMock = jest.fn()

describe("LoginForm", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRouter.mockReturnValue({ push: pushMock })
  })

  function fillForm(values?: { email?: string; password?: string }) {
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: values?.email ?? "jane@example.com" },
    })
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: values?.password ?? "secret123" },
    })
  }

  it("renders form title and organization specific description", () => {
    render(<LoginForm tenantId="tenant-1" organizationName="Acme Corp" />)

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument()
    expect(screen.getByText("Sign in to Acme Corp.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument()
  })

  it("submits payload and redirects to /home after successful login", async () => {
    mockApiCall.mockResolvedValue({
      ok: true,
      status: 200,
      result: {
        ok: true,
        user: {
          id: "f8a776f0-5fdb-4738-92e7-52f07fcf3733",
          email: "jane@example.com",
          displayName: "Jane Smith",
          emailVerified: false,
        },
      },
    } as never)

    render(<LoginForm tenantId="tenant-1" />)
    fillForm()

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

    await waitFor(() => expect(mockApiCall).toHaveBeenCalledTimes(1))
    expect(mockApiCall.mock.calls[0][0]).toBe("/api/customer_accounts/login")

    const requestInit = mockApiCall.mock.calls[0][1] as RequestInit
    const payload = JSON.parse(String(requestInit.body))
    expect(payload).toEqual({
      email: "jane@example.com",
      password: "secret123",
      tenantId: "tenant-1",
    })

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/home"))
  })

  it("shows locked message for 423 response", async () => {
    mockApiCall.mockResolvedValue({
      ok: false,
      status: 423,
      result: {
        ok: false,
        error: "Account is temporarily locked.",
      },
    } as never)

    render(<LoginForm tenantId="tenant-1" />)
    fillForm()
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

    expect(await screen.findByText("Account locked. Try again later.")).toBeInTheDocument()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it("shows invalid credentials message for 401 response", async () => {
    mockApiCall.mockResolvedValue({
      ok: false,
      status: 401,
      result: {
        ok: false,
        error: "Invalid email or password",
      },
    } as never)

    render(<LoginForm tenantId="tenant-1" />)
    fillForm()
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

    expect(await screen.findByText("Invalid email or password.")).toBeInTheDocument()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it("shows generic error when API throws", async () => {
    mockApiCall.mockRejectedValue(new Error("Network error"))

    render(<LoginForm tenantId="tenant-1" />)
    fillForm()
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

    expect(await screen.findByText("Login failed. Please try again.")).toBeInTheDocument()
    expect(pushMock).not.toHaveBeenCalled()
  })
})
