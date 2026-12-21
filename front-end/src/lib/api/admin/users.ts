import { adminHttp } from "@/lib/api/admin-tokens";
import type { PaginationMeta } from "@/lib/api/http";
import { qs } from "./qs";
import type {
  AdminUserDetail,
  CreateStudentBody,
  CreateTeacherBody,
  AdminRole,
  AdminUser,
  AdminUsersStats,
  AdminPublicUser,
  ListUsersParams,
} from "./types";

export const adminUserApi = {
  login: (body: { email: string; password: string }) =>
    adminHttp.requestData<{
      accessToken: string;
      refreshToken: string;
      tokenType: string;
      expiresIn: string;
      user: AdminPublicUser;
    }>("/auth/admin/login", { method: "POST", body, auth: false }),

  logout: (refreshToken: string) =>
    adminHttp.requestData<{ loggedOut: boolean }>("/auth/logout", {
      method: "POST",
      body: { refreshToken },
    }),

  me: () =>
    adminHttp.requestData<{
      id: string;
      displayName: string;
      role?: AdminRole;
      user?: AdminPublicUser;
      session?: {
        firstName: string;
        lastName: string;
        firstNameEn?: string | null;
        lastNameEn?: string | null;
        displayName: string;
      };
    }>("/auth/me"),

  usersStats: () => adminHttp.requestData<AdminUsersStats>("/users/stats"),

  users: async (params: ListUsersParams = {}) => {
    const query = qs({
      page: params.page,
      limit: params.limit,
      role: params.role,
      isActive: params.isActive,
      search: params.search,
      sort: params.sort,
      level: params.level,
      teacherId: params.teacherId,
    });
    const { data, meta } = await adminHttp.request<{ users: AdminUser[] }>(
      `/users${query}`,
    );
    return {
      users: data.users,
      meta: meta as PaginationMeta | undefined,
    };
  },

  activateUser: (id: string) =>
    adminHttp.requestData<AdminUser>(`/users/${id}/activate`, {
      method: "POST",
    }),

  deactivateUser: (id: string) =>
    adminHttp.requestData<AdminUser>(`/users/${id}/deactivate`, {
      method: "POST",
    }),

  user: (id: string) =>
    adminHttp.requestData<AdminUserDetail>(`/users/${id}`),

  updateUser: (
    id: string,
    body: {
      firstName?: string;
      lastName?: string;
      firstNameEn?: string | null;
      lastNameEn?: string | null;
      email?: string;
      level?: string;
      studentCode?: string;
      phone?: string;
      nationalId?: string;
      address?: string;
      isActive?: boolean;
      password?: string;
      title?: string;
      instrument?: string;
      room?: string;
      bio?: string;
    },
  ) =>
    adminHttp.requestData<AdminUser>(`/users/${id}`, {
      method: "PATCH",
      body,
    }),

  resetPassword: (id: string, password: string) =>
    adminHttp.requestData<{ reset: boolean }>(
      `/users/${id}/reset-password`,
      { method: "POST", body: { password } },
    ),

  createStudent: (body: CreateStudentBody) =>
    adminHttp.requestData<AdminPublicUser>("/auth/register/student", {
      method: "POST",
      body,
    }),

  createTeacher: (body: CreateTeacherBody) =>
    adminHttp.requestData<AdminPublicUser>("/auth/register/teacher", {
      method: "POST",
      body,
    }),

  deleteUser: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/users/${id}`, {
      method: "DELETE",
    }),

  enrollUser: (userId: string, courseId: string, classDays: string[]) =>
    adminHttp.requestData<{
      id: string;
      joinedAt: string;
      courseId: string;
      courseTitle: string;
      classDays?: string[];
    }>(`/users/${userId}/enrollments`, {
      method: "POST",
      body: { courseId, classDays },
    }),

  updateEnrollmentDays: (
    userId: string,
    courseId: string,
    classDays: string[],
  ) =>
    adminHttp.requestData<{
      id: string;
      courseId: string;
      classDays: string[];
    }>(`/users/${userId}/enrollments/${encodeURIComponent(courseId)}`, {
      method: "PATCH",
      body: { classDays },
    }),

  unenrollUser: (userId: string, courseId: string) =>
    adminHttp.requestData<{ removed: boolean }>(
      `/users/${userId}/enrollments/${encodeURIComponent(courseId)}`,
      { method: "DELETE" },
    ),

  assignTaughtCourse: (userId: string, courseId: string) =>
    adminHttp.requestData<{
      courseId: string;
      courseTitle: string;
      teacherId: string;
    }>(`/users/${userId}/taught-courses`, {
      method: "POST",
      body: { courseId },
    }),

  unassignTaughtCourse: (userId: string, courseId: string) =>
    adminHttp.requestData<{ removed: boolean }>(
      `/users/${userId}/taught-courses/${encodeURIComponent(courseId)}`,
      { method: "DELETE" },
    ),

  authHistory: async (params: {
    page?: number;
    limit?: number;
    type?: "LOGIN" | "LOGOUT" | "LOGIN_FAILED";
    role?: "STUDENT" | "TEACHER" | "ADMIN";
    userId?: string;
    search?: string;
  } = {}) => {
    const query = qs({
      page: params.page,
      limit: params.limit,
      type: params.type,
      role: params.role,
      userId: params.userId,
      search: params.search,
    });
    const { data, meta } = await adminHttp.request<{
      events: import("@/lib/api/auth-history").AuthHistoryEvent[];
    }>(`/auth/admin/history${query}`);
    return {
      events: data.events,
      meta: meta as PaginationMeta | undefined,
    };
  },
};
