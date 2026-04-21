import Link from "next/link"
import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default async function SimpleHomePage() {
  const { t } = await resolveTranslations()

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-4xl items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t("home.title", "Welcome home")}</CardTitle>
          <CardDescription>
            {t("home.description", "Your signup was successful and your account has been created.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild className="w-full">
            <Link href="/login">{t("home.login", "Go to login")}</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">{t("home.start", "Go to start page")}</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  )
}
