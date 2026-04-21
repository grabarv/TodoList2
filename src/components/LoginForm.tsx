"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall"
import { useT } from "@open-mercato/shared/lib/i18n/context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { buildLoginPayload, resolveLoginErrorMessage } from "@/lib/login-utils"

type LoginFormProps = {
  tenantId: string
  organizationName?: string | null
}

type LoginResponse =
  | { ok: true; user: { id: string; email: string; displayName: string; emailVerified: boolean } }
  | { ok: false; error?: string }

export function LoginForm({ tenantId, organizationName }: LoginFormProps) {
  const t = useT()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const response = await apiCall<LoginResponse>("/api/customer_accounts/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildLoginPayload({
            email,
            password,
            tenantId,
          }),
        ),
      })

      if (response.ok && response.result?.ok) {
        router.push("/home")
        return
      }

      setError(
        resolveLoginErrorMessage({
          status: response.status,
          apiError: response.result && !response.result.ok ? response.result.error : undefined,
          invalidCredentialsMessage: t("login.error.invalidCredentials", "Invalid email or password."),
          lockedMessage: t("login.error.locked", "Account locked. Try again later."),
          fallbackMessage: t("login.error.generic", "Login failed. Please try again."),
        }),
      )
    } catch {
      setError(t("login.error.generic", "Login failed. Please try again."))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{t("login.title", "Sign in")}</CardTitle>
        <CardDescription>
          {organizationName
            ? t("login.description.withOrg", "Sign in to {organization}.", { organization: organizationName })
            : t("login.description", "Sign in to continue.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="login-email">{t("login.fields.email", "Email")}</Label>
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("login.fields.email.placeholder", "you@example.com")}
              autoComplete="email"
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password">{t("login.fields.password", "Password")}</Label>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("login.fields.password.placeholder", "Enter your password")}
              autoComplete="current-password"
              required
              disabled={submitting}
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? t("login.actions.submitting", "Signing in...") : t("login.actions.submit", "Sign in")}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            {t("login.signupPrompt", "Don't have an account?")}{" "}
            <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
              {t("login.signupLink", "Sign up")}
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
