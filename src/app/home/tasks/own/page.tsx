import { HomeSidebar } from '@/components/HomeSidebar'
import { HomeTaskListPage } from '@/components/HomeTaskListPage'
import { TaskRealtimeRefresh } from '@/components/TaskRealtimeRefresh'
import { resolveHomeContext } from '@/lib/homeTasks'

export default async function HomeOwnTasksPage() {
  const context = await resolveHomeContext()

  return (
    <main className="min-h-svh w-full bg-muted/20 md:flex">
      <TaskRealtimeRefresh />
      <HomeSidebar userId={context.userId} />

      <section className="flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <HomeTaskListPage
            title="Own Tasks"
            description={`Created by you and assigned to you (${context.partitions.ownTasks.length})`}
            tasks={context.partitions.ownTasks}
          />
        </div>
      </section>
    </main>
  )
}
