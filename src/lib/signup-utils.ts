export type SignupFieldErrors = Record<string, string[] | undefined> | undefined

export type SignupPayloadInput = {
  displayName: string
  email: string
  password: string
  tenantId: string
  organizationId: string
}

export function buildSignupPayload(input: SignupPayloadInput): SignupPayloadInput {
  return {
    displayName: input.displayName,
    email: input.email,
    password: input.password,
    tenantId: input.tenantId,
    organizationId: input.organizationId,
  }
}

export function getFirstSignupFieldError(details?: SignupFieldErrors): string | undefined {
  if (!details) return undefined
  for (const messages of Object.values(details)) {
    if (Array.isArray(messages) && messages.length > 0) {
      return messages[0]
    }
  }
  return undefined
}

export function resolveSignupErrorMessage(params: {
  details?: SignupFieldErrors
  apiError?: string
  fallback: string
}): string {
  return getFirstSignupFieldError(params.details) || params.apiError || params.fallback
}

export function extractTenantIdFromOrganization(organization: { tenant?: unknown }): string | null {
  const tenantValue = organization.tenant
  if (typeof tenantValue === "string") return tenantValue

  if (tenantValue && typeof tenantValue === "object" && "id" in tenantValue) {
    const id = (tenantValue as { id?: unknown }).id
    if (typeof id === "string") return id
  }

  return null
}
