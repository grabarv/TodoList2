import { buildLoginPayload, resolveLoginErrorMessage } from "./login-utils"

describe("login-utils", () => {
  describe("buildLoginPayload", () => {
    it("returns payload with required login fields", () => {
      expect(
        buildLoginPayload({
          email: "jane@example.com",
          password: "secret123",
          tenantId: "tenant-1",
        }),
      ).toEqual({
        email: "jane@example.com",
        password: "secret123",
        tenantId: "tenant-1",
      })
    })
  })

  describe("resolveLoginErrorMessage", () => {
    const messages = {
      invalidCredentialsMessage: "Invalid email or password.",
      lockedMessage: "Account locked. Try again later.",
      fallbackMessage: "Login failed. Please try again.",
    }

    it("returns locked message for 423 responses", () => {
      expect(
        resolveLoginErrorMessage({
          status: 423,
          apiError: "ignored",
          ...messages,
        }),
      ).toBe(messages.lockedMessage)
    })

    it("returns invalid credentials message for 401 responses", () => {
      expect(
        resolveLoginErrorMessage({
          status: 401,
          apiError: "ignored",
          ...messages,
        }),
      ).toBe(messages.invalidCredentialsMessage)
    })

    it("falls back to API error and then generic fallback", () => {
      expect(
        resolveLoginErrorMessage({
          status: 400,
          apiError: "Tenant is required",
          ...messages,
        }),
      ).toBe("Tenant is required")

      expect(
        resolveLoginErrorMessage({
          status: 400,
          apiError: undefined,
          ...messages,
        }),
      ).toBe(messages.fallbackMessage)
    })
  })
})
