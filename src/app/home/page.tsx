import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server"
import { getAuthFromCookies } from "@open-mercato/shared/lib/auth/server"
import { HomeSidebar } from "@/components/HomeSidebar"
import { TasksOverview } from "@/components/TasksOverview"
import { TaskRealtimeRefresh } from "@/components/TaskRealtimeRefresh"
import type { TaskItem } from "@/components/tasks/types"

async function fetchTasks(userId: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
    
    // Fetch tasks created by user
    const createdResponse = await fetch(
      `${baseUrl}/api/example/tasks?createdByUserId=${userId}&pageSize=10`,
      { cache: "no-store" }
    )
    const createdData = createdResponse.ok ? await createdResponse.json() : { items: [] }
    
    // Fetch tasks assigned to user
    const assignedResponse = await fetch(
      `${baseUrl}/api/example/tasks?assignedToUserId=${userId}&pageSize=10`,
      { cache: "no-store" }
    )
    const assignedData = assignedResponse.ok ? await assignedResponse.json() : { items: [] }
    
    return {
      created: (createdData.items || []) as TaskItem[],
      assigned: (assignedData.items || []) as TaskItem[],
    }
  } catch (error) {
    console.error("Failed to fetch tasks:", error)
    return { created: [] as TaskItem[], assigned: [] as TaskItem[] }
  }
}

function partitionTasksForHome(userId: string, created: TaskItem[], assigned: TaskItem[]) {
  const visibleCreated = created.filter((task) => task.task_status !== "pending_acceptance")
  const visibleAssigned = assigned.filter((task) => task.task_status !== "pending_acceptance")

  const ownTasks = visibleCreated.filter((task) => (task.assigned_to_user_id ?? null) === userId)
  const othersTasks = visibleCreated.filter((task) => (task.assigned_to_user_id ?? null) !== userId)
  const assignedToMeTasks = visibleAssigned.filter((task) => task.created_by_user_id !== userId)

  return {
    ownTasks,
    assignedToMeTasks,
    othersTasks,
  }
}

export default async function SimpleHomePage() {
  const { t } = await resolveTranslations()
  const auth = await getAuthFromCookies()
  let welcomeName: string | null =
    auth && typeof auth === "object"
      ? (typeof (auth as { name?: unknown }).name === "string" && (auth as { name?: string }).name
          ? (auth as { name: string }).name
          : typeof (auth as { email?: unknown }).email === "string" && (auth as { email?: string }).email
            ? (auth as { email: string }).email
            : null)
      : null
  let effectiveUserId =
    auth && typeof auth.sub === "string"
      ? (auth.isApiKey ? (typeof auth.userId === "string" ? auth.userId : null) : auth.sub)
      : null

  if (!effectiveUserId) {
    const { getCustomerAuthFromCookies } = await import(
      "@open-mercato/core/modules/customer_accounts/lib/customerAuthServer"
    )
    const customerAuth = await getCustomerAuthFromCookies()
    if (customerAuth?.sub) {
      effectiveUserId = customerAuth.sub
      welcomeName = customerAuth.displayName || customerAuth.email || customerAuth.sub
    }
  }
  if (!welcomeName && effectiveUserId) welcomeName = effectiveUserId
  
  let tasks: { created: TaskItem[]; assigned: TaskItem[] } = { created: [], assigned: [] }
  if (effectiveUserId) {
    tasks = await fetchTasks(effectiveUserId)
  }
  const partitions = effectiveUserId
    ? partitionTasksForHome(effectiveUserId, tasks.created, tasks.assigned)
    : { ownTasks: [] as TaskItem[], assignedToMeTasks: [] as TaskItem[], othersTasks: [] as TaskItem[] }

  return (
    <main className="min-h-svh w-full bg-muted/20 md:flex">
      <TaskRealtimeRefresh />
      <HomeSidebar userId={effectiveUserId} />

      <section className="flex-1 p-4 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t("home.welcomeUser", "Welcome, {name}", { name: welcomeName || "there" })}
              </h1>
            </div>
          </div>

          {/* Right Column: Task Lists */}
          <TasksOverview
            ownTasks={partitions.ownTasks}
            assignedToMeTasks={partitions.assignedToMeTasks}
            othersTasks={partitions.othersTasks}
          />
        </div>
      </section>
    </main>
  )
}
