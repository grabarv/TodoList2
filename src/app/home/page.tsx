import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { HomeSidebar } from "@/components/HomeSidebar"

export default async function SimpleHomePage() {
  const { t } = await resolveTranslations()
  const statCards = [
    {
      title: t("home.stats.revenue", "Revenue"),
      value: "$24,380",
      description: t("home.stats.revenueTrend", "Up 12.3% from last week"),
    },
    {
      title: t("home.stats.orders", "Orders"),
      value: "184",
      description: t("home.stats.ordersTrend", "21 pending fulfillment"),
    },
    {
      title: t("home.stats.customers", "Customers"),
      value: "1,248",
      description: t("home.stats.customersTrend", "34 new this month"),
    },
  ]

  const activityRows = [
    { id: "ORD-1007", owner: "Alice Johnson", status: "In progress" },
    { id: "ORD-1008", owner: "Bob Smith", status: "Awaiting payment" },
    { id: "ORD-1009", owner: "Carol White", status: "Completed" },
    { id: "ORD-1010", owner: "Daniel Green", status: "In progress" },
  ]

  return (
    <main className="min-h-svh w-full bg-muted/20 md:flex">
      <HomeSidebar />

      <section className="flex-1 p-4 md:p-8">
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t("home.title", "Welcome home")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("home.description", "Your signup was successful and your account has been created.")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {statCards.map((card) => (
              <Card key={card.title}>
                <CardHeader className="pb-2">
                  <CardDescription>{card.title}</CardDescription>
                  <CardTitle className="text-2xl">{card.value}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {card.description}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("home.activity.title", "Recent activity")}</CardTitle>
              <CardDescription>
                {t("home.activity.description", "Dummy data preview for your dashboard layout.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 font-medium">{t("home.activity.order", "Order")}</th>
                      <th className="pb-2 font-medium">{t("home.activity.owner", "Owner")}</th>
                      <th className="pb-2 font-medium">{t("home.activity.status", "Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityRows.map((row) => (
                      <tr key={row.id} className="border-b last:border-b-0">
                        <td className="py-3 font-medium">{row.id}</td>
                        <td className="py-3">{row.owner}</td>
                        <td className="py-3">{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  )
}
