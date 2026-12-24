import { RECORDING_MIME, recordingPrefix } from '../uploads/recording-key';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import {
  AttendanceStatus,
  CourseStatus,
  SessionStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { formatIsoAsJalali, tehranIsoDate } from '../calendar/calendar.engine';
import { PrismaService } from '../prisma/prisma.service';
import {
  SESSION_STATUS_API,
  SLIDE_KIND_API,
  isUuid,
  normalizeName,
  normalizeStudentLevel,
  slideProgressPercent,
  toPersianDigits,
} from '../common/utils/mappers';
import { formatTimeRange } from '../common/utils/session-time';
import { courseIdentityWhere } from '../common/utils/slug';
import { assignedDays, joinDays, normalizeDays } from '../common/utils/weekdays';
import {
  classWasHeld,
  courseUnlocksByClassHeld,
} from '../common/utils/session-unlock';
import { normalizeTerm } from '../common/utils/term';
import {
  buildPaginationMeta,
  PaginationQueryDto,
} from '../common/dto/pagination-query.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import type { CatalogService } from './catalog.service';

type ScheduleWindowItem = {
  id: string;
  title: string;
  day: string;
  time: string;
  dateLabel: string;
  room: string;
  teacher: string;
  duration: string;
  note?: string;
  status: 'done' | 'next' | 'planned';
  sessionId?: string;
};

const COURSE_STATUS_API = {
  ACTIVE: 'active',
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
} as const;



export async function listCourses(this: CatalogService, userId: string, query: PaginationQueryDto) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId },
      select: { courseId: true },
    });
    const enrolledIds = enrollments.map((e) => e.courseId);

    const where = {
      isActive: true,
      ...(enrolledIds.length > 0
        ? { id: { in: enrolledIds } }
        : { id: { in: [] as string[] } }),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' as const } },
              {
                teacher: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    const courseIds = rows.map((course) => course.id);
    const [homeworkByCourse, nextSessions] = await Promise.all([
      this.lastHomeworkByCourse(userId, courseIds),
      this.nextSessionTimesByCourse(courseIds),
    ]);
    const courses = await Promise.all(
      rows.map((course) =>
        this.mapCourseWithProgress(
          course,
          undefined,
          homeworkByCourse.get(course.id) ?? 0,
          nextSessions.get(course.id) ?? null,
        ),
      ),
    );

    return {
      data: { courses },
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }


export async function getCourse(this: CatalogService, userId: string, idOrSlug: string) {
    const course = await this.findEnrolledCourse(userId, idOrSlug);
    const classDays = await this.enrollmentClassDays(userId, course.id);
    const sessionsDone = await this.lastHomeworkNumber(userId, course.id);
    return this.mapCourseWithProgress(course, classDays, sessionsDone);
  }


export async function listSessions(this: CatalogService, 
    userId: string,
    query: PaginationQueryDto & { courseId?: string; term?: number },
  ) {
    const course = query.courseId
      ? await this.findEnrolledCourse(userId, query.courseId)
      : await this.findPrimaryCourse(userId);

    const where = {
      courseId: course.id,
      ...(query.search
        ? {
            OR: [
              {
                title: { contains: query.search, mode: 'insensitive' as const },
              },
              {
                summary: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.courseSession.count({ where }),
      this.prisma.courseSession.findMany({
        where,
        orderBy: { number: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          _count: { select: { slides: true, attachments: true, exercises: true } },
        },
      }),
    ]);

    const progressRows = await this.prisma.sessionProgress.findMany({
      where: {
        userId,
        sessionId: { in: rows.map((r) => r.id) },
      },
    });
    const progressBySession = new Map(
      progressRows.map((p) => [p.sessionId, p]),
    );
    const sessionIds = rows.map((r) => r.id);
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });
    const { currentTerm, selectedTerm } = this.pickTerm(
      enrollment?.currentTerm,
      query.term,
    );
    const [homeworkBySession, attendanceBySession, cursor, nextSessions] =
      await Promise.all([
        this.sessionHomeworkForStudent(userId, sessionIds, selectedTerm),
        this.sessionAttendanceForStudent(userId, sessionIds, selectedTerm),
        this.lastHomeworkNumber(userId, course.id, selectedTerm),
        this.nextSessionTimesByCourse([course.id]),
      ]);

    return {
      data: {
        course: await this.mapCourseWithProgress(
          course,
          enrollment?.classDays,
          cursor,
          nextSessions.get(course.id) ?? null,
        ),
        currentSessionNumber: cursor,
        currentTerm,
        selectedTerm,
        termCount: currentTerm,
        sessions: rows.map((session) => {
          const progress = progressBySession.get(session.id);
          const slideCount = session._count.slides;
          const percent = progress
            ? slideProgressPercent(
                progress.lastSlideIndex,
                slideCount,
                progress.completedAt,
              )
            : 0;
          return {
            ...this.mapSession(
              session,
              slideCount,
              percent,
              session._count.attachments,
              course.timeShort,
              homeworkBySession.get(session.id),
              attendanceBySession.get(session.id)?.status,
              cursor,
              session._count.exercises,
              courseUnlocksByClassHeld(course),
              attendanceBySession.get(session.id)?.heldOn ?? null,
            ),
            term: selectedTerm,
          };
        }),
      },
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }


export async function getSession(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    courseId?: string,
    term?: number,
  ) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findCourseForSession(userId, idOrNumber);
    const session = await this.findSession(course.id, idOrNumber);
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
    });
    const { currentTerm, selectedTerm } = this.pickTerm(
      enrollment?.currentTerm,
      term,
    );
    const [slideCount, attachmentCount, exerciseCount, homeworkBySession, attendanceBySession, cursor] =
      await Promise.all([
        this.prisma.slide.count({ where: { sessionId: session.id } }),
        this.prisma.sessionAttachment.count({
          where: { sessionId: session.id },
        }),
        this.prisma.sessionExercise.count({
          where: { sessionId: session.id },
        }),
        this.sessionHomeworkForStudent(userId, [session.id], selectedTerm),
        this.sessionAttendanceForStudent(userId, [session.id], selectedTerm),
        this.lastHomeworkNumber(userId, course.id, selectedTerm),
      ]);
    return {
      ...this.mapSession(
        session,
        slideCount,
        0,
        attachmentCount,
        course.timeShort,
        homeworkBySession.get(session.id),
        attendanceBySession.get(session.id)?.status,
        cursor,
        exerciseCount,
        courseUnlocksByClassHeld(course),
        attendanceBySession.get(session.id)?.heldOn ?? null,
      ),
      courseId: course.slug,
      courseTitle: course.title,
      term: selectedTerm,
      currentTerm,
    };
  }


export async function getSessionSlides(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    courseId?: string,
    term?: number,
  ) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findCourseForSession(userId, idOrNumber);
    const session = await this.findSession(course.id, idOrNumber);
    const selectedTerm = await this.resolveCourseTerm(
      userId,
      course.id,
      term,
    );

    await this.assertSessionVisible(userId, session, course, selectedTerm);

    const slides = await this.prisma.slide.findMany({
      where: { sessionId: session.id },
      orderBy: { sortOrder: 'asc' },
    });

    return {
      courseId: course.slug,
      courseTitle: course.title,
      sessionId: session.id,
      sessionNumber: session.number,
      total: slides.length,
      slides: slides.map((slide) => ({
        id: slide.sourceId,
        chapter: slide.chapter,
        title: slide.title,
        goal: slide.goal,
        body: slide.body,
        bullets: slide.bullets,
        terms: slide.terms,
        mistakes: slide.mistakes,
        imageHint: slide.imageHint ?? undefined,
        imageId: slide.imageId ?? undefined,
        funFact: slide.funFact ?? undefined,
        kind: SLIDE_KIND_API[slide.kind],
      })),
    };
  }


export async function getRecordingPart(this: CatalogService,
    userId: string, sessionId: string, attachmentId: string, part: number, term?: number,
  ) {
    const course = await this.findCourseForSession(userId, sessionId);
    if (!course.isActive) throw new NotFoundException();
    const session = await this.findSession(course.id, sessionId);
    const selected = await this.resolveCourseTerm(userId, course.id, term);
    if (courseUnlocksByClassHeld(course)) {
      const attendance = await this.sessionAttendanceForStudent(userId, [session.id], selected);
      if (!classWasHeld(attendance.get(session.id)?.status)) throw new NotFoundException();
    } else {
      await this.assertSessionVisible(userId, session, course, selected);
    }
    const attachment = await this.prisma.sessionAttachment.findFirst({
      where: { id: attachmentId, sessionId, mimeType: RECORDING_MIME },
      select: { path: true },
    });
    if (!attachment?.path.startsWith(recordingPrefix(course.id, sessionId) + attachmentId + '/')) {
      throw new NotFoundException();
    }
    const row = await this.prisma.storedFile.findUnique({
      where: { key: attachment.path + part }, select: { data: true },
    });
    if (!row) throw new NotFoundException();
    return new StreamableFile(Buffer.from(row.data), { type: RECORDING_MIME, disposition: 'inline' });
  }

export async function getSessionAttachments(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    courseId?: string,
    term?: number,
  ) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findCourseForSession(userId, idOrNumber);
    const session = await this.findSession(course.id, idOrNumber);
    const selectedTerm = await this.resolveCourseTerm(
      userId,
      course.id,
      term,
    );

    await this.assertSessionVisible(userId, session, course, selectedTerm);

    const attachments = await this.prisma.sessionAttachment.findMany({
      where: { sessionId: session.id },
      orderBy: { sortOrder: 'asc' },
    });

    return {
      courseId: course.slug,
      courseTitle: course.title,
      sessionId: session.id,
      sessionNumber: session.number,
      total: attachments.length,
      attachments: attachments.map((attachment) => ({
        id: attachment.id,
        path: attachment.mimeType === RECORDING_MIME ? '' : attachment.path,
        recording: attachment.mimeType === RECORDING_MIME ? {
          sessionId: session.id, term: selectedTerm,
          parts: Number(attachment.path.split('/').slice(-2)[0]),
        } : undefined,
        caption: attachment.caption ?? undefined,
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        sortOrder: attachment.sortOrder,
      })),
    };
  }


export async function getSessionExercises(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    courseId?: string,
    term?: number,
  ) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findCourseForSession(userId, idOrNumber);
    const session = await this.findSession(course.id, idOrNumber);
    const selectedTerm = await this.resolveCourseTerm(
      userId,
      course.id,
      term,
    );

    await this.assertSessionVisible(userId, session, course, selectedTerm);

    const exercises = await this.prisma.sessionExercise.findMany({
      where: { sessionId: session.id },
      orderBy: { sortOrder: 'asc' },
    });

    return {
      courseId: course.slug,
      courseTitle: course.title,
      sessionId: session.id,
      sessionNumber: session.number,
      total: exercises.length,
      exercises: exercises.map((exercise) => ({
        id: exercise.id,
        path: exercise.path,
        caption: exercise.caption ?? undefined,
        filename: exercise.filename,
        mimeType: exercise.mimeType,
        size: exercise.size,
        sortOrder: exercise.sortOrder,
      })),
    };
  }


export async function findPrimaryCourse(this: CatalogService, userId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        userId,
        course: { isActive: true, status: CourseStatus.ACTIVE },
      },
      include: { course: true },
      orderBy: { joinedAt: 'asc' },
    });
    if (enrollment) return enrollment.course;

    const any = await this.prisma.enrollment.findFirst({
      where: { userId, course: { isActive: true } },
      include: { course: true },
      orderBy: { joinedAt: 'asc' },
    });
    if (!any) {
      throw new NotFoundException('دوره‌ای برای این هنرجو یافت نشد.');
    }
    return any.course;
  }


export async function findEnrolledCourse(this: CatalogService, userId: string, idOrSlug: string) {
    // API returns course.id as slug; Postgres UUID columns reject non-UUID in OR
    const course = await this.prisma.course.findFirst({
      where: {
        ...courseIdentityWhere(idOrSlug),
        isActive: true,
        enrollments: { some: { userId } },
      },
    });
    if (!course) {
      throw new NotFoundException('دوره یافت نشد یا دسترسی ندارید.');
    }
    return course;
  }


export async function findCourseForSession(this: CatalogService, userId: string, idOrNumber: string) {
    if (/^\d+$/.test(idOrNumber)) {
      return this.findPrimaryCourse(userId);
    }
    if (!isUuid(idOrNumber)) {
      throw new NotFoundException('جلسه یافت نشد.');
    }
    const session = await this.prisma.courseSession.findFirst({
      where: {
        id: idOrNumber,
        course: { enrollments: { some: { userId } } },
      },
      include: { course: true },
    });
    if (!session) {
      throw new NotFoundException('جلسه یافت نشد.');
    }
    return session.course;
  }


export async function findSession(this: CatalogService, courseId: string, idOrNumber: string) {
    if (/^\d+$/.test(idOrNumber)) {
      const byNumber = await this.prisma.courseSession.findFirst({
        where: { courseId, number: Number(idOrNumber) },
      });
      if (!byNumber) {
        throw new NotFoundException('جلسه یافت نشد.');
      }
      return byNumber;
    }

    if (!isUuid(idOrNumber)) {
      throw new NotFoundException('جلسه یافت نشد.');
    }

    const session = await this.prisma.courseSession.findFirst({
      where: { courseId, id: idOrNumber },
    });

    if (!session) {
      throw new NotFoundException('جلسه یافت نشد.');
    }
    return session;
  }


export async function enrollmentClassDays(this: CatalogService, userId: string, courseId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { classDays: true, course: { select: { days: true, day: true } } },
    });
    if (!enrollment) return [];
    return assignedDays(
      enrollment.classDays,
      enrollment.course.days,
      enrollment.course.day,
    );
  }


export async function sessionHasPublishedContent(this: CatalogService, sessionId: string) {
    const [slides, attachments, exercises] = await Promise.all([
      this.prisma.slide.count({ where: { sessionId } }),
      this.prisma.sessionAttachment.count({ where: { sessionId } }),
      this.prisma.sessionExercise.count({ where: { sessionId } }),
    ]);
    return slides + attachments + exercises > 0;
  }


export function pickTerm(this: CatalogService, currentTerm?: number | null, requested?: number) {
    const current = normalizeTerm(currentTerm);
    const selected =
      requested == null ? current : Math.min(normalizeTerm(requested), current);
    return { currentTerm: current, selectedTerm: selected };
  }


export async function resolveCourseTerm(this: CatalogService, 
    userId: string,
    courseId: string,
    requested?: number,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { currentTerm: true },
    });
    return this.pickTerm(enrollment?.currentTerm, requested).selectedTerm;
  }


export async function assertSessionVisible(this: CatalogService, 
    userId: string,
    session: {
      id: string;
      status: SessionStatus;
      number: number;
      courseId: string;
    },
    course: { slug?: string | null; instrument?: string | null; title?: string | null },
    term?: number,
  ) {
    const selectedTerm =
      term ?? (await this.resolveCourseTerm(userId, session.courseId));
    const attendance = await this.sessionAttendanceForStudent(
      userId,
      [session.id],
      selectedTerm,
    );
    if (courseUnlocksByClassHeld(course)) {
      if (attendance.has(session.id)) {
        return;
      }
      throw new NotFoundException('محتوای این جلسه هنوز در دسترس نیست.');
    }
    if (session.status === SessionStatus.AVAILABLE) {
      return;
    }
    const cursor = await this.lastHomeworkNumber(
      userId,
      session.courseId,
      selectedTerm,
    );
    if (cursor > 0 && session.number <= cursor) {
      return;
    }
    const homework = await this.sessionHomeworkForStudent(
      userId,
      [session.id],
      selectedTerm,
    );
    if ((homework.get(session.id)?.length ?? 0) > 0) {
      return;
    }
    if (attendance.has(session.id)) {
      return;
    }
    if (await this.sessionHasPublishedContent(session.id)) {
      return;
    }
    throw new NotFoundException('محتوای این جلسه هنوز در دسترس نیست.');
  }


export function mapSession(this: CatalogService, 
    session: {
      id: string;
      number: number;
      title: string;
      summary: string;
      topics: string[];
      status: SessionStatus;
      durationLabel: string;
      dateLabel: string;
      timeStart?: string | null;
      timeEnd?: string | null;
      homeworkTitle?: string;
      homeworkSource?: string;
      homeworkNote?: string;
    },
    slideCount: number,
    progressPercent = 0,
    attachmentCount = 0,
    fallbackTime = '',
    personalHomework?: Array<{
      id: string;
      category: string;
      title: string;
      source: string;
      note: string;
      score: number;
      dueLabel?: string | null;
      registeredOn?: string | null;
    }>,
    attendance?: AttendanceStatus,
    cursor = 0,
    exerciseCount = 0,
    unlockByClassHeld = false,
    heldOn: string | null = null,
  ) {
    const absent = attendance === AttendanceStatus.ABSENT;
    const hasHomework = !absent && (personalHomework?.length ?? 0) > 0;
    const attendanceMarked = Boolean(attendance);
    const hasContent =
      slideCount > 0 || attachmentCount > 0 || exerciseCount > 0;
    const unlocked = unlockByClassHeld
      ? classWasHeld(attendance)
      : session.status === SessionStatus.AVAILABLE ||
        (cursor > 0 && session.number <= cursor) ||
        hasHomework ||
        attendanceMarked ||
        hasContent;
    const status = unlocked
      ? SESSION_STATUS_API.AVAILABLE
      : SESSION_STATUS_API.LOCKED;
    const homework = absent ? [] : personalHomework ?? [];
    const registeredDates = [
      ...new Set(
        homework
          .map((item) => item.registeredOn)
          .filter((value): value is string => Boolean(value)),
      ),
    ];
    const registeredOn = registeredDates.length === 1 ? registeredDates[0] : null;
    const first = homework[0];
    const homeworkTitle = first?.title || session.homeworkTitle || '';
    const homeworkSource = first?.source || session.homeworkSource || '';
    const homeworkNote = first?.note || session.homeworkNote || '';
    return {
      id: String(session.number),
      uuid: session.id,
      number: session.number,
      title: session.title,
      summary: session.summary,
      topics: session.topics,
      status,
      slideCount,
      attachmentCount,
      durationLabel: session.durationLabel,
      dateLabel: formatIsoAsJalali(heldOn) ?? session.dateLabel,
      timeLabel: formatTimeRange(
        session.timeStart,
        session.timeEnd,
        fallbackTime,
      ),
      progressPercent,
      homeworkTitle,
      homeworkSource,
      homeworkNote,
      homework,
      attendanceStatus: attendance ? attendance.toLowerCase() : null,
      heldOn,
      sessionDate: formatIsoAsJalali(heldOn),
      registeredOn,
      registeredOnLabel: formatIsoAsJalali(registeredOn),
      current: session.number === cursor,
    };
  }
