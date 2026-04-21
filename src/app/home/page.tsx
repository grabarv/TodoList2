import Link from 'next/link'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { HomeSidebar } from '@/components/HomeSidebar'
import { TaskRealtimeRefresh } from '@/components/TaskRealtimeRefresh'
import { resolveHomeContext } from '@/lib/homeTasks'
import { Button } from '@/components/ui/button'

export default async function SimpleHomePage() {
  const { t } = await resolveTranslations()
  const context = await resolveHomeContext()

  return (
    <main className="min-h-svh w-full bg-muted/20 md:flex">
      <TaskRealtimeRefresh />
      <HomeSidebar userId={context.userId} />

      <section className="flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t('home.welcomeUser', 'Welcome, {name}', { name: context.welcomeName || 'there' })}
            </h1>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Button asChild type="button" variant="outline" className="justify-start">
              <Link href="/home/tasks/own">Own Tasks ({context.partitions.ownTasks.length})</Link>
            </Button>
            <Button asChild type="button" variant="outline" className="justify-start">
              <Link href="/home/tasks/assigned">Assigned to Me ({context.partitions.assignedToMeTasks.length})</Link>
            </Button>
            <Button asChild type="button" variant="outline" className="justify-start">
              <Link href="/home/tasks/others">Others ({context.partitions.othersTasks.length})</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  )
}
