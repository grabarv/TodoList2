import Link from "next/link"
import { createRequestContainer } from "@open-mercato/shared/lib/di/container"
import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server"
import { Organization } from "@open-mercato/core/modules/directory/data/entities"
import type { EntityManager } from "@mikro-orm/postgresql"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { LoginForm } from "@/components/LoginForm"
import { extractTenantIdFromOrganization } from "@/lib/signup-utils"

export default async function LoginPage() {
  const { t } = await resolveTranslations()
  let tenantId: string | null = null
  let organizationName: string | null = null
  let loadError: string | null = null

  try {
    const container = await createRequestContainer()
    const em = container.resolve<EntityManager>("em")
    const organization = await em.findOne(Organization, { deletedAt: null })

    if (!organization) {
      loadError = t(
        "login.error.noOrg",
        "No organization is configured yet. Please initialize the system before login.",
      )
    } else {
      organizationName = organization.name
      tenantId = extractTenantIdFromOrganization(organization as Organization & { tenant?: unknown })
      if (!tenantId) {
        loadError = t(
          "login.error.noTenant",
          "The selected organization has no tenant assigned. Please contact an administrator.",
        )
      }
    }
  } catch {
    loadError = t(
      "login.error.load",
      "We could not prepare login right now. Please try again in a moment.",
    )
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-4xl items-center justify-center px-4 py-10">
      {loadError || !tenantId ? (
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t("login.unavailable.title", "Login unavailable")}</CardTitle>
            <CardDescription>{loadError}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/">{t("login.unavailable.home", "Back to home")}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <LoginForm tenantId={tenantId} organizationName={organizationName} />
      )}
    </main>
  )
}
