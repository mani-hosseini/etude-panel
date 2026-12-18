import { adminHttp } from "@/lib/api/admin-tokens";
import type { PaginationMeta } from "@/lib/api/http";
import { qs } from "./qs";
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

export const adminExamApi = {
  exams: async (params: ListExamsParams = {}) => {
    const query = qs({
      page: params.page,
      limit: params.limit,
      search: params.search,
      status: params.status,
    });
    const { data, meta } = await adminHttp.request<{ exams: AdminExam[] }>(
      `/admin/exams${query}`,
    );
    return {
      exams: data.exams,
      meta: meta as PaginationMeta | undefined,
    };
  },

  exam: (id: string) =>
    adminHttp.requestData<AdminExamDetail>(`/admin/exams/${id}`),

  createExam: (body: UpsertExamBody) =>
    adminHttp.requestData<AdminExam>("/admin/exams", {
      method: "POST",
      body,
    }),

  updateExam: (id: string, body: UpsertExamBody) =>
    adminHttp.requestData<AdminExam>(`/admin/exams/${id}`, {
      method: "PATCH",
      body,
    }),

  deleteExam: (id: string) =>
    adminHttp.requestData<{ deleted: boolean }>(`/admin/exams/${id}`, {
      method: "DELETE",
    }),

  uploadExamFile: (id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return adminHttp.upload<AdminExam>(`/admin/exams/${id}/exam-file`, formData);
  },

  uploadExamAnswerFile: (id: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return adminHttp.upload<AdminExam>(
      `/admin/exams/${id}/answer-file`,
      formData,
    );
  },

  downloadExamFile: (id: string) =>
    adminHttp.download(`/admin/exams/${id}/exam-file`),

  downloadExamAnswerFile: (id: string) =>
    adminHttp.download(`/admin/exams/${id}/answer-file`),

  downloadExamSubmission: (examId: string, submissionId: string) =>
    adminHttp.download(
      `/admin/exams/${examId}/submissions/${submissionId}/file`,
    ),

  updateExamGrade: (
    examId: string,
    body: { userId: string; score: number | null },
  ) =>
    adminHttp.requestData<{
      examId: string;
      userId: string;
      score: number | null;
      gradedAt: string | null;
    }>(`/admin/exams/${examId}/grades`, { method: "PATCH", body }),
};
