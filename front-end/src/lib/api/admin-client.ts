import type { PaginationMeta } from "@/lib/api/http";
import type { PianoSale } from "@/lib/piano-sales";
import { adminHttp } from "@/lib/api/admin-tokens";
import { fileUploadFormData } from "@/lib/api/upload-form";
import type {
  LeadDraft,
  RegistrationLead,
} from "@/lib/registration-pipeline";
import type {
  AdminSupportListParams,
  AdminSupportStats,
  SupportTicket,
  TicketStatus,
} from "@/lib/support-tickets";

export type AdminUserEnrollment = {
  id: string;
  joinedAt: string;
  progress?: number;
  sessionsDone?: number;
  sessionsTotal?: number;
  currentSessionNumber?: number;
  classDays?: string[];
  course: {
    id: string;
    uuid: string;
    title: string;
    teacher: string;
    status: string;
    instrument: string;
    day?: string;
    days?: string[];
  };
};

export type AdminUserExamGrade = {
  examId: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  score: number | null;
  gradedAt: string | null;
};

export type AdminUserDetail = AdminUser & {
  enrollments: AdminUserEnrollment[];
  taughtCourses?: AdminTaughtCourse[];
  achievements: {
    id: string;
    title: string;
    desc: string;
    earnedAt: string;
  }[];
  examGrades?: AdminUserExamGrade[];
};

export type CreateStudentBody = {
  firstName: string;
  lastName: string;
  nationalId: string;
  password?: string;
  level?: string;
};

export type CreateTeacherBody = {
  firstName: string;
  lastName: string;
  nationalId: string;
  password?: string;
  title?: string;
  instrument?: string;
  room?: string;
  bio?: string;
  phone?: string;
};

export type AdminRole = "STUDENT" | "TEACHER" | "ADMIN";

export type AdminUser = {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string | null;
  role: AdminRole;
  studentCode: string | null;
  level: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  nationalId?: string | null;
  address?: string | null;
  title?: string | null;
  instrument?: string | null;
  room?: string | null;
  bio?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  enrollmentsCount: number;
  taughtCoursesCount?: number;
  achievementsCount: number;
  avgProgress?: number;
};

export type AdminTaughtCourse = {
  id: string;
  uuid: string;
  title: string;
  teacher: string;
  status: string;
  instrument: string;
  day?: string;
  days?: string[];
  timeShort?: string;
};

export type AdminUsersStats = {
  total: number;
  students: number;
  teachers?: number;
  admins: number;
  active: number;
  inactive: number;
};

export type AdminPublicUser = {
  id: string;
  firstName: string;
  lastName: string;
  displayName: string;
  studentCode: string | null;
  email: string | null;
  role: AdminRole;
  level: string | null;
};

export type ListUsersParams = {
  page?: number;
  limit?: number;
  role?: AdminRole;
  isActive?: boolean;
  search?: string;
  sort?: string;
  level?: string;
  teacherId?: string;
};

export type CourseStatus = "ACTIVE" | "UPCOMING" | "COMPLETED";
export type SessionStatus = "AVAILABLE" | "UPCOMING" | "LOCKED";
export type SlideKind = "COVER" | "LESSON" | "VISUAL" | "OUTRO";
export type LessonType = "PRIVATE" | "GROUP" | "THEORY";
export type LessonStatus = "DONE" | "NEXT" | "PLANNED";

export type AdminCourse = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  instrument: string;
  teacher: string;
  teacherShort: string;
  day: string;
  days?: string[];
  time: string;
  timeShort: string;
  duration: string;
  room: string;
  level: string;
  focus: string;
  sessionsTotal: number;
  weeklyHours: number;
  status: CourseStatus;
  certificateReady: boolean;
  accessNote: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  sessionsCount: number;
  enrollmentsCount: number;
  scheduleCount: number;
  teacherId?: string | null;
};

export type AdminSession = {
  id: string;
  courseId: string;
  number: number;
  title: string;
  summary: string;
  topics: string[];
  status: SessionStatus;
  durationLabel: string;
  dateLabel: string;
  timeStart?: string | null;
  timeEnd?: string | null;
  timeLabel?: string;
  slideCount: number;
  attachmentCount?: number;
  exerciseCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminAttachment = {
  id: string;
  sessionId: string;
  path: string;
  filename: string;
  mimeType: string;
  size: number;
  caption: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminExercise = AdminAttachment;

export type AdminSlideTerm = { en: string; fa: string };

export type AdminSlide = {
  id: string;
  sessionId: string;
  sourceId: string;
  sortOrder: number;
  chapter: string;
  title: string;
  goal: string;
  body: string;
  bullets: string[];
  terms: AdminSlideTerm[] | unknown;
  mistakes: string[];
  imageHint: string | null;
  imageId: string | null;
  funFact: string | null;
  kind: SlideKind;
  createdAt: string;
  updatedAt: string;
};

export type AdminScheduleLesson = {
  id: string;
  courseId: string;
  sessionId: string | null;
  title: string;
  teacher: string;
  day: string;
  dateLabel: string;
  time: string;
  room: string;
  type: LessonType;
  duration: string;
  note: string | null;
  status: LessonStatus;
  sortOrder: number;
};

export type AdminPracticeTip = {
  id: string;
  text: string;
  sortOrder: number;
};

export type ExamStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type AdminExam = {
  id: string;
  title: string;
  description: string;
  hasExamFile: boolean;
  examFileName: string | null;
  examFileSize: number | null;
  hasAnswerFile: boolean;
  answerFileName: string | null;
  answerFileSize: number | null;
  status: ExamStatus;
  sortOrder: number;
  submissionsCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminExamSubmission = {
  id: string;
  examId: string;
  submittedAt: string;
  updatedAt: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    displayName: string;
    studentCode: string | null;
  };
};

export type AdminExamRosterRow = {
  student: AdminExamSubmission["student"];
  submitted: boolean;
  submission: AdminExamSubmission | null;
  score: number | null;
  gradedAt: string | null;
};

export type AdminExamDetail = AdminExam & {
  submissions: AdminExamSubmission[];
  roster: AdminExamRosterRow[];
};

export type UpsertExamBody = {
  title: string;
  description?: string;
  status?: ExamStatus;
  sortOrder?: number;
};

export type ListExamsParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: ExamStatus;
};

export type AdminCourseEnrollment = {
  id: string;
  joinedAt: string;
  currentSessionNumber?: number;
  classDays?: string[];
  user: {
    id: string;
    firstName: string;
    lastName: string;
    displayName: string;
    studentCode: string | null;
    nationalId?: string | null;
    phone?: string | null;
    level: string | null;
    isActive: boolean;
    avatarUrl?: string | null;
  };
};

export type AdminCourseDetail = AdminCourse & {
  sessions: AdminSession[];
  enrollments?: AdminCourseEnrollment[];
};

export type UpsertCourseBody = {
  slug?: string;
  title: string;
  subtitle: string;
  instrument: string;
  teacher: string;
  teacherShort: string;
  day: string;
  days?: string[];
  time: string;
  timeShort: string;
  duration: string;
  room: string;
  level: string;
  focus: string;
  sessionsTotal: number;
  weeklyHours?: number;
  status?: CourseStatus;
  certificateReady?: boolean;
  accessNote?: string;
  isActive?: boolean;
  sortOrder?: number;
  teacherId?: string;
};

export type ListCoursesParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: CourseStatus;
  isActive?: boolean;
};

function qs(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const adminApi = {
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

export type LessonLogPerson = {
  id: string;
  displayName: string;
};

export type LessonLogLesson = {
  id: string;
  category: string;
  title: string;
  lessons: string;
  note: string;
  enteredAt: string;
  updatedAt: string;
};

export type LessonLogSession = {
  id: string;
  courseTitle: string | null;
  sessionNumber: number | null;
  heldOn?: string | null;
  term: number;
  lessons: LessonLogLesson[];
};

export type LessonLogStudent = {
  id: string;
  student: LessonLogPerson;
  lessonCount: number;
  latestAt: string;
  sessions: LessonLogSession[];
};

export type LessonLogGroup = {
  teacher: LessonLogPerson;
  students: LessonLogStudent[];
};

export type LessonLogParams = {
  page?: number;
  limit?: number;
  search?: string;
  teacherId?: string;
  studentId?: string;
  category?: string;
};

export type LessonLogResponse = {
  groups: LessonLogGroup[];
  meta: PaginationMeta;
  lessonCount: number;
  teachers: LessonLogPerson[];
  students: LessonLogPerson[];
  categories: string[];
};

export type AdminPanelTask = {
  id: string;
  kind: "manual" | "enrollment";
  status: "open" | "done";
  title: string;
  body: string;
  dueDate: string;
  phone?: string;
  leadId?: string;
  createdAt: string;
  doneAt?: string;
};
