import { adminHttp } from "@/lib/api/admin-tokens";
import { qs } from "./qs";
import type { PianoSale } from "@/lib/piano-sales";
import type { LeadDraft, RegistrationLead } from "@/lib/registration-pipeline";
import type {
  AdminSupportListParams,
  AdminSupportStats,
  SupportTicket,
  TicketStatus,
} from "@/lib/support-tickets";
import type {
  AdminUserEnrollment,
  AdminUserExamGrade,
  AdminUserDetail,
  CreateStudentBody,
  CreateTeacherBody,
  AdminRole,
  AdminUser,
  AdminTaughtCourse,
  AdminUsersStats,
  AdminPublicUser,
  ListUsersParams,
  CourseStatus,
  SessionStatus,
  SlideKind,
  LessonType,
  LessonStatus,
  AdminCourse,
  AdminSession,
  AdminAttachment,
  AdminExercise,
  AdminSlideTerm,
  AdminSlide,
  AdminScheduleLesson,
  AdminPracticeTip,
  ExamStatus,
  AdminExam,
  AdminExamSubmission,
  AdminExamRosterRow,
  AdminExamDetail,
  UpsertExamBody,
  ListExamsParams,
  AdminCourseEnrollment,
  AdminCourseDetail,
  UpsertCourseBody,
  ListCoursesParams,
  LessonLogPerson,
  LessonLogLesson,
  LessonLogSession,
  LessonLogStudent,
  LessonLogGroup,
  LessonLogParams,
  LessonLogResponse,
  AdminPanelTask,
} from "./types";

export const adminOfficeApi = {
  leads: () => adminHttp.requestData<{ leads: RegistrationLead[] }>("/admin/leads"),

  lead: (id: string) =>
    adminHttp.requestData<RegistrationLead>(`/admin/leads/${id}`),

  createLead: (body: LeadDraft & { note?: string }) =>
    adminHttp.requestData<RegistrationLead>("/admin/leads", {
      method: "POST",
      body,
    }),

  updateLead: (id: string, body: Partial<LeadDraft>) =>
    adminHttp.requestData<RegistrationLead>(`/admin/leads/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteLead: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/leads/${id}`, {
      method: "DELETE",
    }),

  addLeadNote: (id: string, text: string) =>
    adminHttp.requestData<RegistrationLead>(`/admin/leads/${id}/notes`, {
      method: "POST",
      body: { text },
    }),

  tasks: () => adminHttp.requestData<{ tasks: AdminPanelTask[] }>("/admin/tasks"),

  createTask: (body: { title: string; body?: string; dueDate?: string }) =>
    adminHttp.requestData<AdminPanelTask>("/admin/tasks", {
      method: "POST",
      body,
    }),

  updateTask: (
    id: string,
    body: {
      status?: "open" | "done";
      title?: string;
      body?: string;
      dueDate?: string | null;
    },
  ) =>
    adminHttp.requestData<AdminPanelTask>(`/admin/tasks/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteTask: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/tasks/${id}`, {
      method: "DELETE",
    }),

  lessonLog: (params: LessonLogParams = {}) =>
    adminHttp.requestData<LessonLogResponse>(
      `/admin/lesson-log${qs({
        page: params.page,
        limit: params.limit,
        search: params.search,
        teacherId: params.teacherId,
        studentId: params.studentId,
        category: params.category,
      })}`,
    ),

  supportTickets: (params: AdminSupportListParams = {}) =>
    adminHttp.requestData<{ tickets: SupportTicket[] }>(
      `/admin/support/tickets${qs({
        unit: params.unit,
        status: params.status,
        search: params.search,
      })}`,
    ),

  supportStats: () =>
    adminHttp.requestData<AdminSupportStats>("/admin/support/stats"),

  supportTicket: (id: string) =>
    adminHttp.requestData<SupportTicket>(`/admin/support/tickets/${id}`),

  replySupportTicket: (id: string, body: string) =>
    adminHttp.requestData<SupportTicket>(
      `/admin/support/tickets/${id}/messages`,
      { method: "POST", body: { body } },
    ),

  updateSupportTicket: (id: string, status: TicketStatus) =>
    adminHttp.requestData<SupportTicket>(`/admin/support/tickets/${id}`, {
      method: "PATCH",
      body: { status },
    }),

  pianoSales: () =>
    adminHttp.requestData<{ sales: PianoSale[] }>("/admin/piano-sales"),

  createPianoSale: (
    body: Omit<PianoSale, "id" | "createdAt">,
  ) =>
    adminHttp.requestData<PianoSale>("/admin/piano-sales", {
      method: "POST",
      body,
    }),

  deletePianoSale: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/piano-sales/${id}`, {
      method: "DELETE",
    }),
};
