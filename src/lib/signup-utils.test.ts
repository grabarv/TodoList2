import {
  buildSignupPayload,
  extractTenantIdFromOrganization,
  getFirstSignupFieldError,
  resolveSignupErrorMessage,
} from "./signup-utils"

describe("signup-utils", () => {
  describe("buildSignupPayload", () => {
    it("returns payload with all required fields", () => {
      expect(
        buildSignupPayload({
          displayName: "Jane Smith",
          email: "jane@example.com",
          password: "secret123",
          tenantId: "tenant-1",
          organizationId: "org-1",
        }),
      ).toEqual({
        displayName: "Jane Smith",
        email: "jane@example.com",
        password: "secret123",
        tenantId: "tenant-1",
        organizationId: "org-1",
      })
    })
  })

  describe("getFirstSignupFieldError", () => {
    it("returns the first non-empty field error", () => {
      expect(
        getFirstSignupFieldError({
          email: [],
          password: ["Password must be at least 8 characters"],
          displayName: ["Name is required"],
        }),
      ).toBe("Password must be at least 8 characters")
    })

    it("returns undefined when details are missing", () => {
      expect(getFirstSignupFieldError(undefined)).toBeUndefined()
    })
  })

  describe("resolveSignupErrorMessage", () => {
    it("prioritizes field validation errors over api error", () => {
      expect(
        resolveSignupErrorMessage({
          details: { email: ["Invalid email"] },
          apiError: "Request failed",
          fallback: "Something went wrong",
        }),
      ).toBe("Invalid email")
    })

    it("falls back to api error and then fallback message", () => {
      expect(
        resolveSignupErrorMessage({
          details: undefined,
          apiError: "Email already exists",
          fallback: "Something went wrong",
        }),
      ).toBe("Email already exists")

      expect(
        resolveSignupErrorMessage({
          details: undefined,
          apiError: undefined,
          fallback: "Something went wrong",
        }),
      ).toBe("Something went wrong")
    })
  })

  describe("extractTenantIdFromOrganization", () => {
    it("supports tenant as string", () => {
      expect(extractTenantIdFromOrganization({ tenant: "tenant-123" })).toBe("tenant-123")
    })

    it("supports tenant as object with id", () => {
      expect(extractTenantIdFromOrganization({ tenant: { id: "tenant-456" } })).toBe("tenant-456")
    })

    it("returns null for unsupported tenant shape", () => {
      expect(extractTenantIdFromOrganization({ tenant: { id: 123 } })).toBeNull()
      expect(extractTenantIdFromOrganization({ tenant: null })).toBeNull()
      expect(extractTenantIdFromOrganization({})).toBeNull()
    })
  })
})
