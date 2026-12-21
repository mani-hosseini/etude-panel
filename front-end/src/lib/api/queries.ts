"use client";

import { useQuery } from "@tanstack/react-query";

import { audienceError } from "@/lib/api/errors";
import { api } from "@/lib/api/client";
import { decodeCourseParam } from "@/lib/slug";
import { clearLocalSupportMocks } from "@/lib/support-tickets";

function courseKey(courseId?: string) {
  return decodeCourseParam(courseId) ?? courseId;
}

export const queryKeys = {
  dashboard: ["dashboard"] as const,
  courses: ["courses"] as const,
  course: (courseId: string) => ["course", courseId] as const,
  sessions: (courseId?: string, term?: number) =>
    ["sessions", courseId ?? "primary", term ?? "current"] as const,
  session: (sessionId: string, courseId?: string, term?: number) =>
    ["session", courseId ?? "primary", sessionId, term ?? "current"] as const,
  sessionSlides: (sessionId: string, courseId?: string, term?: number) =>
    [
      "session-slides",
      courseId ?? "primary",
      sessionId,
      term ?? "current",
    ] as const,
  sessionAttachments: (sessionId: string, courseId?: string, term?: number) =>
    [
      "session-attachments",
      courseId ?? "primary",
      sessionId,
      term ?? "current",
    ] as const,
  sessionExercises: (sessionId: string, courseId?: string, term?: number) =>
    [
      "session-exercises",
      courseId ?? "primary",
      sessionId,
      term ?? "current",
    ] as const,
  schedule: (courseId?: string) =>
    ["schedule", courseId ?? "primary"] as const,
  profile: ["profile"] as const,
  authHistory: ["auth-history"] as const,
  exams: ["exams"] as const,
  exam: (id: string) => ["exam", id] as const,
  assignments: ["assignments"] as const,
  practiceSeries: (range: string) => ["practice-series", range] as const,
  path: ["path"] as const,
  supportTickets: ["support", "tickets"] as const,
  supportTicket: (id: string) => ["support", "ticket", id] as const,
};

function queryErrorMessage(error: unknown) {
  return audienceError(error);
}

export function useDashboardQuery() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.dashboard(),
    staleTime: 120_000,
  });
}

export function useCoursesQuery() {
  return useQuery({
    queryKey: queryKeys.courses,
    queryFn: () => api.courses(),
  });
}

export function useCourseQuery(courseId: string | undefined, enabled = true) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.course(id ?? ""),
    queryFn: () => api.course(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useSessionsQuery(courseId?: string, term?: number) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.sessions(id, term),
    queryFn: () => api.sessions(id, term),
  });
}

export function useSessionQuery(
  sessionId: string,
  courseId?: string,
  term?: number,
) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.session(sessionId, id, term),
    queryFn: () => api.session(sessionId, id, term),
  });
}

export function useSessionSlidesQuery(
  sessionId: string,
  courseId?: string,
  enabled = true,
  term?: number,
) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.sessionSlides(sessionId, id, term),
    queryFn: () => api.sessionSlides(sessionId, id, term),
    enabled,
  });
}

export function useSessionAttachmentsQuery(
  sessionId: string,
  courseId?: string,
  enabled = true,
  term?: number,
) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.sessionAttachments(sessionId, id, term),
    queryFn: () => api.sessionAttachments(sessionId, id, term),
    enabled,
  });
}

export function useSessionExercisesQuery(
  sessionId: string,
  courseId?: string,
  enabled = true,
  term?: number,
) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.sessionExercises(sessionId, id, term),
    queryFn: () => api.sessionExercises(sessionId, id, term),
    enabled,
  });
}

export function useScheduleQuery(courseId?: string) {
  const id = courseKey(courseId);
  return useQuery({
    queryKey: queryKeys.schedule(id),
    queryFn: () => api.schedule(id),
  });
}

export function useProfileQuery() {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => api.profile(),
  });
}

export function useAuthHistoryQuery() {
  return useQuery({
    queryKey: queryKeys.authHistory,
    queryFn: () => api.authHistory({ page: 1, limit: 20 }),
  });
}

export function useExamsQuery() {
  return useQuery({
    queryKey: queryKeys.exams,
    queryFn: () => api.exams(),
  });
}

export function useExamQuery(id: string) {
  return useQuery({
    queryKey: queryKeys.exam(id),
    queryFn: () => api.exam(id),
    enabled: Boolean(id),
  });
}

export function useAssignmentsQuery() {
  return useQuery({
    queryKey: queryKeys.assignments,
    queryFn: () => api.assignments(),
  });
}

export function usePracticeSeriesQuery(range: "7d" | "30d" | "90d") {
  return useQuery({
    queryKey: queryKeys.practiceSeries(range),
    queryFn: () => api.practiceSeries(range),
  });
}

export function usePathProgressQuery() {
  return useQuery({
    queryKey: queryKeys.path,
    queryFn: () => api.pathProgress(),
  });
}

export function useSupportTicketsQuery() {
  return useQuery({
    queryKey: queryKeys.supportTickets,
    queryFn: async () => {
      clearLocalSupportMocks();
      const { tickets } = await api.supportTickets();
      return tickets;
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

export function useSupportTicketQuery(id: string) {
  return useQuery({
    queryKey: queryKeys.supportTicket(id),
    queryFn: () => api.supportTicket(id),
    enabled: Boolean(id),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

export { queryErrorMessage };
