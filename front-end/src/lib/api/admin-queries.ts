"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  adminApi,
  type ListCoursesParams,
  type ListExamsParams,
  type LessonLogParams,
  type ListUsersParams,
} from "@/lib/api/admin-client";
import { clearLocalRegistrationMocks } from "@/lib/registration-pipeline";
import {
  clearLocalSupportMocks,
  type AdminSupportListParams,
} from "@/lib/support-tickets";

export const adminQueryKeys = {
  stats: ["admin", "users-stats"] as const,
  users: (params: ListUsersParams) => ["admin", "users", params] as const,
  user: (id: string) => ["admin", "user", id] as const,
  courses: (params: ListCoursesParams) =>
    ["admin", "courses", params] as const,
  course: (id: string) => ["admin", "course", id] as const,
  sessions: (courseId: string) => ["admin", "sessions", courseId] as const,
  slides: (sessionId: string) => ["admin", "slides", sessionId] as const,
  attachments: (sessionId: string) =>
    ["admin", "attachments", sessionId] as const,
  exercises: (sessionId: string) =>
    ["admin", "exercises", sessionId] as const,
  tips: (courseId: string) => ["admin", "tips", courseId] as const,
  exams: (params: ListExamsParams) => ["admin", "exams", params] as const,
  exam: (id: string) => ["admin", "exam", id] as const,
  leads: ["admin", "leads"] as const,
  pianoSales: ["admin", "piano-sales"] as const,
  lead: (id: string) => ["admin", "lead", id] as const,
  tasks: ["admin", "tasks"] as const,
  supportTickets: (params: AdminSupportListParams = {}) =>
    ["admin", "support", "tickets", params] as const,
  supportTicket: (id: string) => ["admin", "support", "ticket", id] as const,
  supportStats: ["admin", "support", "stats"] as const,
  lessonLog: (params: LessonLogParams) =>
    ["admin", "lesson-log", params] as const,
  authHistory: (params: {
    page?: number;
    limit?: number;
    type?: string;
    role?: string;
    userId?: string;
    search?: string;
  }) => ["admin", "auth-history", params] as const,
};

export function useAdminUsersStatsQuery() {
  return useQuery({
    queryKey: adminQueryKeys.stats,
    queryFn: () => adminApi.usersStats(),
  });
}

export function useAdminUsersQuery(params: ListUsersParams) {
  return useQuery({
    queryKey: adminQueryKeys.users(params),
    queryFn: () => adminApi.users(params),
  });
}

export function useAdminUserQuery(id: string) {
  return useQuery({
    queryKey: adminQueryKeys.user(id),
    queryFn: () => adminApi.user(id),
    enabled: Boolean(id),
  });
}

export function useAdminCoursesQuery(params: ListCoursesParams = {}) {
  return useQuery({
    queryKey: adminQueryKeys.courses(params),
    queryFn: () => adminApi.courses(params),
  });
}

export function useAdminCourseQuery(id: string) {
  return useQuery({
    queryKey: adminQueryKeys.course(id),
    queryFn: () => adminApi.course(id),
    enabled: Boolean(id),
  });
}

export function useAdminSlidesQuery(sessionId: string) {
  return useQuery({
    queryKey: adminQueryKeys.slides(sessionId),
    queryFn: () => adminApi.slides(sessionId),
    enabled: Boolean(sessionId),
  });
}

export function useAdminAttachmentsQuery(sessionId: string) {
  return useQuery({
    queryKey: adminQueryKeys.attachments(sessionId),
    queryFn: () => adminApi.attachments(sessionId),
    enabled: Boolean(sessionId),
  });
}

export function useAdminExercisesQuery(sessionId: string) {
  return useQuery({
    queryKey: adminQueryKeys.exercises(sessionId),
    queryFn: () => adminApi.exercises(sessionId),
    enabled: Boolean(sessionId),
  });
}

export function useAdminTipsQuery(courseId: string) {
  return useQuery({
    queryKey: adminQueryKeys.tips(courseId),
    queryFn: () => adminApi.tips(courseId),
    enabled: Boolean(courseId),
  });
}

export function useAdminExamsQuery(params: ListExamsParams = {}) {
  return useQuery({
    queryKey: adminQueryKeys.exams(params),
    queryFn: () => adminApi.exams(params),
  });
}

export function useAdminExamQuery(id: string) {
  return useQuery({
    queryKey: adminQueryKeys.exam(id),
    queryFn: () => adminApi.exam(id),
    enabled: Boolean(id),
  });
}

export function useAdminLeadsQuery() {
  return useQuery({
    queryKey: adminQueryKeys.leads,
    queryFn: async () => {
      clearLocalRegistrationMocks();
      return adminApi.leads();
    },
  });
}

export function useAdminLeadQuery(id: string) {
  return useQuery({
    queryKey: adminQueryKeys.lead(id),
    queryFn: () => adminApi.lead(id),
    enabled: Boolean(id),
  });
}

export function useAdminTasksQuery() {
  return useQuery({
    queryKey: adminQueryKeys.tasks,
    queryFn: async () => {
      clearLocalRegistrationMocks();
      return adminApi.tasks();
    },
  });
}

export function useAdminSupportTicketsQuery(
  params: AdminSupportListParams = {},
) {
  return useQuery({
    queryKey: adminQueryKeys.supportTickets(params),
    queryFn: async () => {
      clearLocalSupportMocks();
      const { tickets } = await adminApi.supportTickets(params);
      return tickets;
    },
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

export function useAdminSupportTicketQuery(id: string) {
  return useQuery({
    queryKey: adminQueryKeys.supportTicket(id),
    queryFn: () => adminApi.supportTicket(id),
    enabled: Boolean(id),
  });
}

export function useAdminLessonLogQuery(params: LessonLogParams) {
  return useQuery({
    queryKey: adminQueryKeys.lessonLog(params),
    queryFn: () => adminApi.lessonLog(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminAuthHistoryQuery(params: {
  page?: number;
  limit?: number;
  type?: "LOGIN" | "LOGOUT" | "LOGIN_FAILED";
  role?: "STUDENT" | "TEACHER" | "ADMIN";
  userId?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: adminQueryKeys.authHistory(params),
    queryFn: () => adminApi.authHistory(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminSupportStatsQuery() {
  return useQuery({
    queryKey: adminQueryKeys.supportStats,
    queryFn: () => adminApi.supportStats(),
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}
