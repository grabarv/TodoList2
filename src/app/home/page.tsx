import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server"
import { getAuthFromCookies } from "@open-mercato/shared/lib/auth/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { HomeSidebar } from "@/components/HomeSidebar"
import { CheckCircle2, Clock } from "lucide-react"

async function fetchTasks(userId: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
    
    // Fetch tasks created by user
    const createdResponse = await fetch(
      `${baseUrl}/api/tasks?createdByUserId=${userId}&pageSize=10`,
      { cache: "no-store" }
    )
    const createdData = createdResponse.ok ? await createdResponse.json() : { items: [] }
    
    // Fetch tasks assigned to user
    const assignedResponse = await fetch(
      `${baseUrl}/api/tasks?assignedToUserId=${userId}&pageSize=10`,
      { cache: "no-store" }
    )
    const assignedData = assignedResponse.ok ? await assignedResponse.json() : { items: [] }
    
    return {
      created: createdData.items || [],
      assigned: assignedData.items || [],
    }
  } catch (error) {
    console.error("Failed to fetch tasks:", error)
    return { created: [], assigned: [] }
  }
}

function getPriorityColor(priority: string) {
  switch (priority) {
    case "critical":
      return "text-red-600 bg-red-50"
    case "high":
      return "text-orange-600 bg-orange-50"
    case "normal":
      return "text-blue-600 bg-blue-50"
    case "low":
      return "text-green-600 bg-green-50"
    default:
      return "text-gray-600 bg-gray-50"
  }
}

function getStatusIcon(isDone: boolean) {
  if (isDone) {
    return <CheckCircle2 className="w-4 h-4 text-green-600" />
  }
  return <Clock className="w-4 h-4 text-amber-600" />
}

export default async function SimpleHomePage() {
  const { t } = await resolveTranslations()
  const auth = await getAuthFromCookies()
  
  let tasks = { created: [], assigned: [] }
  if (auth?.sub) {
    tasks = await fetchTasks(auth.sub)
  }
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Main Content */}
          <div className="lg:col-span-2 space-y-6">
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

          {/* Right Column: Task Lists */}
          <div className="space-y-6">
            {/* Tasks Created by User */}
            <Card className="h-fit">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">My Tasks</CardTitle>
                <CardDescription>
                  Tasks you created ({tasks.created.length})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tasks.created.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tasks yet</p>
                ) : (
                  <div className="space-y-3">
                    {tasks.created.slice(0, 5).map((task: any) => (
                      <div key={task.id} className="border rounded p-2 hover:bg-muted/50 transition-colors">
                        <div className="flex items-start gap-2">
                          {getStatusIcon(task.is_done)}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium ${task.is_done ? 'line-through text-muted-foreground' : ''}`}>
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority_level)}`}>
                                {task.priority_level}
                              </span>
                              {task.due_date && (
                                <span className="text-xs text-muted-foreground">
                                  {new Date(task.due_date).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tasks Assigned to User */}
            <Card className="h-fit">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Assigned to Me</CardTitle>
                <CardDescription>
                  Tasks assigned to you ({tasks.assigned.length})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tasks.assigned.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No assigned tasks</p>
                ) : (
                  <div className="space-y-3">
                    {tasks.assigned.slice(0, 5).map((task: any) => (
                      <div key={task.id} className="border rounded p-2 hover:bg-muted/50 transition-colors">
                        <div className="flex items-start gap-2">
                          {getStatusIcon(task.is_done)}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium ${task.is_done ? 'line-through text-muted-foreground' : ''}`}>
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority_level)}`}>
                                {task.priority_level}
                              </span>
                              {task.due_date && (
                                <span className="text-xs text-muted-foreground">
                                  {new Date(task.due_date).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </main>
  )
}
