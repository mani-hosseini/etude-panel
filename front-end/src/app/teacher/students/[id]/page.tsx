import { TeacherStudentDetail } from "@/components/teacher/TeacherStudentDetail";

export default async function TeacherStudentRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ session?: string; from?: string; course?: string }>;
}) {
  const { id } = await params;
  const { session, from, course } = await searchParams;
  return (
    <TeacherStudentDetail
      key={`${id}:${course ?? ""}`}
      id={id}
      courseId={course}
      requestedSession={session}
      from={from}
    />
  );
}
