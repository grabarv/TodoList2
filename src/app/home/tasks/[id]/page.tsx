import { TaskDetailsPageContent } from "@/components/TaskDetailsPageContent"

type TaskDetailsPageProps = {
  params: Promise<{ id: string }>
}

export default async function TaskDetailsPage({ params }: TaskDetailsPageProps) {
  const { id } = await params
  return <TaskDetailsPageContent taskId={id} />
}
