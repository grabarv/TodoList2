export type LoginPayloadInput = {
  email: string
  password: string
  tenantId: string
}

export function buildLoginPayload(input: LoginPayloadInput): LoginPayloadInput {
  return {
    email: input.email,
    password: input.password,
    tenantId: input.tenantId,
  }
}

export function resolveLoginErrorMessage(params: {
  status?: number
  apiError?: string
  invalidCredentialsMessage: string
  lockedMessage: string
  fallbackMessage: string
}): string {
  if (params.status === 423) {
    return params.lockedMessage
  }
  if (params.status === 401) {
    return params.invalidCredentialsMessage
  }
  return params.apiError || params.fallbackMessage
}
