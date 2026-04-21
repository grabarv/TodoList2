import { EditTaskPageContent } from "@/components/EditTaskPageContent"

type EditTaskPageProps = {
  params: Promise<{ id: string }>
}

export default async function EditTaskPage({ params }: EditTaskPageProps) {
  const { id } = await params
  return <EditTaskPageContent taskId={id} />
}
