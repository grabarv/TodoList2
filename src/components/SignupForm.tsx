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
import {
  buildSignupPayload,
  resolveSignupErrorMessage,
  type SignupFieldErrors,
} from "@/lib/signup-utils"

type SignupFormProps = {
  tenantId: string
  organizationId: string
  organizationName?: string | null
}

type SignupResponse =
  | { ok: true; user: { id: string; email: string; displayName: string; emailVerified: boolean } }
  | { ok: false; error?: string; details?: SignupFieldErrors }

export function SignupForm({ tenantId, organizationId, organizationName }: SignupFormProps) {
  const t = useT()
  const router = useRouter()
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError(t("signup.error.passwordMismatch", "Passwords do not match."))
      return
    }

    setSubmitting(true)
    try {
      const response = await apiCall<SignupResponse>("/api/customer_accounts/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildSignupPayload({
            displayName,
            email,
            password,
            tenantId,
            organizationId,
          }),
        ),
      })

      if (response.status === 201 && response.result?.ok) {
        router.push("/home")
        return
      }

      setError(
        resolveSignupErrorMessage({
          details: response.result && !response.result.ok ? response.result.details : undefined,
          apiError: response.result && !response.result.ok ? response.result.error : undefined,
          fallback: t("signup.error.generic", "Sign up failed. Please try again."),
        }),
      )
    } catch {
      setError(t("signup.error.generic", "Sign up failed. Please try again."))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{t("signup.title", "Create an account")}</CardTitle>
        <CardDescription>
          {organizationName
            ? t("signup.description.withOrg", "Sign up for {organization}.", { organization: organizationName })
            : t("signup.description", "Create your account to continue.")}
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
            <Label htmlFor="signup-display-name">{t("signup.fields.displayName", "Full name")}</Label>
            <Input
              id="signup-display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={t("signup.fields.displayName.placeholder", "Jane Smith")}
              autoComplete="name"
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-email">{t("signup.fields.email", "Email")}</Label>
            <Input
              id="signup-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t("signup.fields.email.placeholder", "you@example.com")}
              autoComplete="email"
              required
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-password">{t("signup.fields.password", "Password")}</Label>
            <Input
              id="signup-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("signup.fields.password.placeholder", "At least 8 characters")}
              autoComplete="new-password"
              required
              disabled={submitting}
              minLength={8}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="signup-confirm-password">{t("signup.fields.confirmPassword", "Confirm password")}</Label>
            <Input
              id="signup-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder={t("signup.fields.confirmPassword.placeholder", "Repeat your password")}
              autoComplete="new-password"
              required
              disabled={submitting}
              minLength={8}
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? t("signup.actions.submitting", "Creating account...") : t("signup.actions.submit", "Sign up")}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            {t("signup.loginPrompt", "Already have an account?")}{" "}
            <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
              {t("signup.loginLink", "Sign in")}
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
