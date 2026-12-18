import type { PaginationMeta } from "@/lib/api/http";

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
  firstNameEn: string;
  lastNameEn: string;
  nationalId: string;
  password?: string;
  level?: string;
};

export type CreateTeacherBody = {
  firstName: string;
  lastName: string;
  firstNameEn: string;
  lastNameEn: string;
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
  firstNameEn?: string | null;
  lastNameEn?: string | null;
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
  firstNameEn?: string | null;
  lastNameEn?: string | null;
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
    firstNameEn?: string | null;
    lastNameEn?: string | null;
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
    firstNameEn?: string | null;
    lastNameEn?: string | null;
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

export type LessonLogPerson = {
  id: string;
  displayName: string;
  firstNameEn?: string | null;
  lastNameEn?: string | null;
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
