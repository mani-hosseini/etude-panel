import { adminHttp } from "@/lib/api/admin-tokens";
import type { PaginationMeta } from "@/lib/api/http";
import { qs } from "./qs";
import { fileUploadFormData } from "@/lib/api/upload-form";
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

export const adminCourseApi = {
  courses: async (params: ListCoursesParams = {}) => {
    const query = qs({
      page: params.page,
      limit: params.limit,
      search: params.search,
      status: params.status,
      isActive: params.isActive,
    });
    const { data, meta } = await adminHttp.request<{ courses: AdminCourse[] }>(
      `/admin/courses${query}`,
    );
    return {
      courses: data.courses,
      meta: meta as PaginationMeta | undefined,
    };
  },

  course: (id: string) =>
    adminHttp.requestData<AdminCourseDetail>(`/admin/courses/${id}`),

  createCourse: (body: UpsertCourseBody) =>
    adminHttp.requestData<AdminCourseDetail>("/admin/courses", {
      method: "POST",
      body,
    }),

  updateCourse: (id: string, body: UpsertCourseBody) =>
    adminHttp.requestData<AdminCourseDetail>(`/admin/courses/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteCourse: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/courses/${id}`, {
      method: "DELETE",
    }),

  sessions: (courseId: string) =>
    adminHttp.requestData<{ sessions: AdminSession[] }>(
      `/admin/courses/${courseId}/sessions`,
    ),

  createSession: (
    courseId: string,
    body: {
      number: number;
      title?: string;
      summary?: string;
      topics?: string[];
      status?: SessionStatus;
      durationLabel?: string;
      dateLabel?: string;
      timeStart?: string | null;
      timeEnd?: string | null;
    },
  ) =>
    adminHttp.requestData<AdminSession>(
      `/admin/courses/${courseId}/sessions`,
      { method: "POST", body },
    ),

  updateSession: (
    id: string,
    body: Partial<{
      number: number;
      title: string;
      summary: string;
      topics: string[];
      status: SessionStatus;
      durationLabel: string;
      dateLabel: string;
      timeStart?: string | null;
      timeEnd?: string | null;
    }>,
  ) =>
    adminHttp.requestData<AdminSession>(`/admin/sessions/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteSession: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/sessions/${id}`, {
      method: "DELETE",
    }),

  slides: (sessionId: string) =>
    adminHttp.requestData<{ slides: AdminSlide[] }>(
      `/admin/sessions/${sessionId}/slides`,
    ),

  createSlide: (
    sessionId: string,
    body: {
      sourceId?: string;
      sortOrder?: number;
      chapter: string;
      title: string;
      goal?: string;
      body: string;
      bullets?: string[];
      terms?: AdminSlideTerm[];
      mistakes?: string[];
      imageHint?: string;
      imageId?: string;
      funFact?: string;
      kind?: SlideKind;
    },
  ) =>
    adminHttp.requestData<AdminSlide>(
      `/admin/sessions/${sessionId}/slides`,
      { method: "POST", body },
    ),

  updateSlide: (
    id: string,
    body: Partial<{
      sourceId: string;
      sortOrder: number;
      chapter: string;
      title: string;
      goal: string;
      body: string;
      bullets: string[];
      terms: AdminSlideTerm[];
      mistakes: string[];
      imageHint: string | null;
      imageId: string | null;
      funFact: string | null;
      kind: SlideKind;
    }>,
  ) =>
    adminHttp.requestData<AdminSlide>(`/admin/slides/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteSlide: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/slides/${id}`, {
      method: "DELETE",
    }),

  reorderSlides: (sessionId: string, slideIds: string[]) =>
    adminHttp.requestData<{ slides: AdminSlide[] }>(
      `/admin/sessions/${sessionId}/slides/reorder`,
      { method: "POST", body: { slideIds } },
    ),

  attachments: (sessionId: string) =>
    adminHttp.requestData<{ attachments: AdminAttachment[] }>(
      `/admin/sessions/${sessionId}/attachments`,
    ),

  uploadAttachment: (sessionId: string, file: File, caption?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (caption?.trim()) formData.append("caption", caption.trim());
    return adminHttp.upload<AdminAttachment>(
      `/admin/sessions/${sessionId}/attachments`,
      formData,
    );
  },

  updateAttachment: (id: string, body: { caption?: string }) =>
    adminHttp.requestData<AdminAttachment>(`/admin/attachments/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteAttachment: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/attachments/${id}`, {
      method: "DELETE",
    }),

  reorderAttachments: (sessionId: string, attachmentIds: string[]) =>
    adminHttp.requestData<{ attachments: AdminAttachment[] }>(
      `/admin/sessions/${sessionId}/attachments/reorder`,
      { method: "POST", body: { attachmentIds } },
    ),

  exercises: (sessionId: string) =>
    adminHttp.requestData<{ exercises: AdminExercise[] }>(
      `/admin/sessions/${sessionId}/exercises`,
    ),

  uploadExercise: (sessionId: string, file: File, caption?: string) =>
    adminHttp.upload<AdminExercise>(
      `/admin/sessions/${sessionId}/exercises`,
      fileUploadFormData(file, { caption }),
    ),

  updateExercise: (id: string, body: { caption?: string }) =>
    adminHttp.requestData<AdminExercise>(`/admin/exercises/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteExercise: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/exercises/${id}`, {
      method: "DELETE",
    }),

  reorderExercises: (sessionId: string, exerciseIds: string[]) =>
    adminHttp.requestData<{ exercises: AdminExercise[] }>(
      `/admin/sessions/${sessionId}/exercises/reorder`,
      { method: "POST", body: { exerciseIds } },
    ),

  schedule: (courseId: string) =>
    adminHttp.requestData<{ lessons: AdminScheduleLesson[] }>(
      `/admin/courses/${courseId}/schedule`,
    ),

  createSchedule: (
    courseId: string,
    body: {
      sessionId?: string | null;
      title: string;
      teacher: string;
      day: string;
      dateLabel: string;
      time: string;
      room: string;
      type?: LessonType;
      duration: string;
      note?: string;
      status?: LessonStatus;
      sortOrder?: number;
    },
  ) =>
    adminHttp.requestData<AdminScheduleLesson>(
      `/admin/courses/${courseId}/schedule`,
      { method: "POST", body },
    ),

  updateSchedule: (
    id: string,
    body: {
      sessionId?: string | null;
      title: string;
      teacher: string;
      day: string;
      dateLabel: string;
      time: string;
      room: string;
      type?: LessonType;
      duration: string;
      note?: string;
      status?: LessonStatus;
      sortOrder?: number;
    },
  ) =>
    adminHttp.requestData<AdminScheduleLesson>(`/admin/schedule/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteSchedule: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/schedule/${id}`, {
      method: "DELETE",
    }),

  tips: (courseId: string) =>
    adminHttp.requestData<{ tips: AdminPracticeTip[] }>(
      `/admin/courses/${courseId}/tips`,
    ),

  createTip: (courseId: string, body: { text: string; sortOrder?: number }) =>
    adminHttp.requestData<AdminPracticeTip>(
      `/admin/courses/${courseId}/tips`,
      { method: "POST", body },
    ),

  updateTip: (id: string, body: { text: string; sortOrder?: number }) =>
    adminHttp.requestData<AdminPracticeTip>(`/admin/tips/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteTip: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/tips/${id}`, {
      method: "DELETE",
    }),

  uploadSlideImage: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return adminHttp.upload<{
      path: string;
      filename: string;
      mimeType: string;
      size: number;
    }>("/admin/uploads/slide-image", formData);
  },
};
