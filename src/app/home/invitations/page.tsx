import { getAuthFromCookies } from "@open-mercato/shared/lib/auth/server"
import { HomeSidebar } from "@/components/HomeSidebar"
import { InvitationsOverview } from "@/components/InvitationsOverview"
import { TaskRealtimeRefresh } from "@/components/TaskRealtimeRefresh"
import type { TaskItem } from "@/components/tasks/types"

async function fetchInvitations(userId: string) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

    const sentResponse = await fetch(
      `${baseUrl}/api/example/tasks?createdByUserId=${userId}&invitationScope=sent&invitationStatus=pending&pageSize=50`,
      { cache: "no-store" }
    )
    const sentData = sentResponse.ok ? await sentResponse.json() : { items: [] }

    const receivedResponse = await fetch(
      `${baseUrl}/api/example/tasks?assignedToUserId=${userId}&invitationScope=received&invitationStatus=pending&pageSize=50`,
      { cache: "no-store" }
    )
    const receivedData = receivedResponse.ok ? await receivedResponse.json() : { items: [] }

    return {
      sent: (sentData.items || []) as TaskItem[],
      received: (receivedData.items || []) as TaskItem[],
    }
  } catch {
    return { sent: [] as TaskItem[], received: [] as TaskItem[] }
  }
}

export default async function HomeInvitationsPage() {
  const auth = await getAuthFromCookies()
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
    }
  }

  const invitations = effectiveUserId
    ? await fetchInvitations(effectiveUserId)
    : { sent: [] as TaskItem[], received: [] as TaskItem[] }

  return (
    <main className="min-h-svh w-full bg-muted/20 md:flex">
      <TaskRealtimeRefresh />
      <HomeSidebar userId={effectiveUserId} />

      <section className="flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Invitations</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Review invitations you sent and received for task assignments.
            </p>
          </div>

          <InvitationsOverview
            sentInvitations={invitations.sent}
            receivedInvitations={invitations.received}
          />
        </div>
      </section>
    </main>
  )
}
