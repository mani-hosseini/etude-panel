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



export async function getSchedule(this: CatalogService, userId: string, courseId?: string) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findPrimaryCourse(userId);

    const classDays = await this.enrollmentClassDays(userId, course.id);
    const courseMeta = {
      teacher: course.teacher,
      day: joinDays(classDays, course.day),
      time: course.timeShort,
      room: course.room,
      duration: course.duration,
    };

    const currentTerm = await this.resolveCourseTerm(userId, course.id);
    const [lessons, sessions, sessionsDone, marks, nextSessions] =
      await Promise.all([
        this.buildFullScheduleFromSessions(course.id, courseMeta, userId),
        this.prisma.courseSession.findMany({
          where: { courseId: course.id },
          orderBy: { number: 'asc' },
          select: {
            id: true,
            number: true,
            status: true,
            title: true,
            dateLabel: true,
            timeStart: true,
            timeEnd: true,
          },
        }),
        this.lastHomeworkNumber(userId, course.id, currentTerm),
        this.prisma.attendanceRecord.findMany({
          where: {
            studentId: userId,
            courseId: course.id,
            term: currentTerm,
          },
          select: { meetingKey: true, status: true, heldOn: true },
        }),
        this.nextSessionTimesByCourse([course.id]),
      ]);
    const mapped = await this.mapCourseWithProgress(
      course,
      classDays,
      sessionsDone,
      nextSessions.get(course.id) ?? null,
    );
    const attendanceBySession = new Map(
      marks.map((row) => [
        row.meetingKey,
        {
          status: row.status.toLowerCase(),
          heldOn: row.heldOn ? row.heldOn.toISOString().slice(0, 10) : null,
        },
      ]),
    );

    return {
      course: mapped,
      lessons: lessons.map((lesson) => ({
        ...lesson,
        attendanceStatus: lesson.sessionId
          ? (attendanceBySession.get(lesson.sessionId)?.status ?? null)
          : null,
      })),
      sessions: sessions.map((s) => ({
        id: s.id,
        number: s.number,
        status: SESSION_STATUS_API[s.status],
        title: s.title,
        dateLabel:
          formatIsoAsJalali(attendanceBySession.get(s.id)?.heldOn) ??
          s.dateLabel,
        heldOn: attendanceBySession.get(s.id)?.heldOn ?? null,
        timeLabel: formatTimeRange(s.timeStart, s.timeEnd, course.timeShort),
        attendanceStatus: attendanceBySession.get(s.id)?.status ?? null,
      })),
    };
  }


export async function getDashboard(this: CatalogService, userId: string) {
    const [user, enrollments] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          displayName: true,
          studentCode: true,
          level: true,
          avatarUrl: true,
        },
      }),
      this.prisma.enrollment.findMany({
        where: { userId },
        include: { course: true },
        orderBy: { joinedAt: 'asc' },
      }),
    ]);

    const courseIds = enrollments.map((e) => e.courseId);
    const [homeworkByCourse, nextSessions] = await Promise.all([
      this.lastHomeworkByCourse(userId, courseIds),
      this.nextSessionTimesByCourse(courseIds),
    ]);
    const courses = await Promise.all(
      enrollments.map((e) =>
        this.mapCourseWithProgress(
          e.course,
          e.classDays,
          homeworkByCourse.get(e.courseId) ?? 0,
          nextSessions.get(e.courseId) ?? null,
        ),
      ),
    );

    const activeCourses = courses.filter((c) => c.status === 'active');
    const primary = activeCourses[0] ?? courses[0];

    const primaryEnrollment = enrollments.find(
      (e) => e.course.slug === primary?.id,
    );

    const homeworkCursor = primaryEnrollment
      ? (homeworkByCourse.get(primaryEnrollment.courseId) ?? 0)
      : 0;
    const [tips, scheduleWindow, currentSession, stars] = await Promise.all([
      primaryEnrollment
        ? this.prisma.practiceTip.findMany({
            where: { courseId: primaryEnrollment.courseId },
            orderBy: { sortOrder: 'asc' },
          })
        : Promise.resolve([]),
      primaryEnrollment
        ? this.buildScheduleWindow(primaryEnrollment.courseId, userId, {
            teacher: primaryEnrollment.course.teacher,
            day: joinDays(
              assignedDays(
                primaryEnrollment.classDays,
                primaryEnrollment.course.days,
                primaryEnrollment.course.day,
              ),
              primaryEnrollment.course.day,
            ),
            time: primaryEnrollment.course.timeShort,
            room: primaryEnrollment.course.room,
            duration: primaryEnrollment.course.duration,
          })
        : Promise.resolve([]),
      primaryEnrollment && homeworkCursor > 0
        ? this.prisma.courseSession.findFirst({
            where: {
              courseId: primaryEnrollment.courseId,
              number: homeworkCursor,
            },
            include: {
              _count: {
                select: { slides: true, attachments: true, exercises: true },
              },
            },
          })
        : Promise.resolve(null),
      this.studentStars(userId, primaryEnrollment?.course.teacherId),
    ]);
    const currentAttendance =
      currentSession && primaryEnrollment
        ? (
            await this.sessionAttendanceForStudent(
              userId,
              [currentSession.id],
              normalizeTerm(primaryEnrollment.currentTerm),
            )
          ).get(currentSession.id)
        : undefined;

    const avgProgress =
      activeCourses.length > 0
        ? Math.round(
            activeCourses.reduce((sum, c) => sum + c.progress, 0) /
              activeCourses.length,
          )
        : 0;

    const lastHeld =
      scheduleWindow.find((l) => l.status === 'done') ?? null;
    const nextLesson =
      scheduleWindow.find((l) => l.status === 'next') ??
      scheduleWindow.find((l) => l.status === 'planned') ??
      null;

    return {
      student: {
        displayName: user.displayName,
        studentCode: user.studentCode,
        level: normalizeStudentLevel(user.level),
        avatarUrl: user.avatarUrl,
        stars,
      },
      courses,
      primaryCourse: primary ?? null,
      stats: [
        {
          id: 'courses',
          label: 'دوره‌های فعال',
          value: toPersianDigits(activeCourses.length),
          hint: `${toPersianDigits(courses.length)} دوره ثبت‌شده`,
        },
        {
          id: 'schedule',
          label: 'زمان کلاس',
          value: primary?.day ?? '—',
          hint: primary
            ? `${primary.timeShort} · ${primary.teacherShort}`
            : 'دوره‌ای انتخاب نشده',
        },
        {
          id: 'session',
          label: 'جلسات برگزارشده',
          value: toPersianDigits(primary?.sessionsDone ?? 0),
          hint: primary
            ? `از ${toPersianDigits(primary.sessionsTotal)} جلسه`
            : '—',
        },
        {
          id: 'progress',
          label: 'میانگین پیشرفت',
          value: `${toPersianDigits(avgProgress)}٪`,
          hint: `${toPersianDigits(activeCourses.length)} دوره فعال`,
        },
      ],
      nextLesson: nextLesson
        ? {
            id: nextLesson.id,
            title: nextLesson.title,
            day: nextLesson.day,
            time: nextLesson.time,
            dateLabel: nextLesson.dateLabel,
            status: nextLesson.status,
          }
        : null,
      lastLesson: lastHeld
        ? {
            id: lastHeld.id,
            title: lastHeld.title,
            day: lastHeld.day,
            time: lastHeld.time,
            dateLabel: lastHeld.dateLabel,
            status: lastHeld.status,
          }
        : null,
      currentSession: currentSession
        ? this.mapSession(
            currentSession,
            currentSession._count.slides,
            0,
            currentSession._count.attachments,
            primaryEnrollment?.course.timeShort ?? '',
            undefined,
            currentAttendance?.status,
            homeworkCursor,
            currentSession._count.exercises,
            courseUnlocksByClassHeld(primaryEnrollment?.course ?? {}),
            currentAttendance?.heldOn ?? null,
          )
        : null,
      schedulePreview: scheduleWindow.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        day: lesson.day,
        time: lesson.time,
        dateLabel: lesson.dateLabel,
        status: lesson.status,
      })),
      practiceTips: tips.map((tip) => tip.text),
      slideCount: currentSession?._count.slides ?? 0,
    };
  }


  /**
   * Sliding window from CourseSessions: last AVAILABLE + next upcoming.
   * Falls back to ScheduleLesson metadata for title/date when present.
   */
export async function buildScheduleWindow(this: CatalogService, 
    courseId: string,
    userId: string,
    courseMeta: {
      teacher: string;
      day: string;
      time: string;
      room: string;
      duration: string;
    },
  ): Promise<ScheduleWindowItem[]> {
    const all = await this.buildFullScheduleFromSessions(
      courseId,
      courseMeta,
      userId,
    );
    if (all.length === 0) return [];

    let lastDoneIdx = -1;
    for (let i = 0; i < all.length; i += 1) {
      if (all[i].status === 'done') lastDoneIdx = i;
    }
    const nextIdx = all.findIndex((l) => l.status === 'next');

    if (lastDoneIdx >= 0 && nextIdx >= 0) {
      return [all[lastDoneIdx], all[nextIdx]];
    }
    if (lastDoneIdx >= 0) {
      const following = all[lastDoneIdx + 1];
      return following ? [all[lastDoneIdx], following] : [all[lastDoneIdx]];
    }
    if (nextIdx >= 0) {
      const following = all[nextIdx + 1];
      return following ? [all[nextIdx], following] : [all[nextIdx]];
    }
    return all.slice(0, 2);
  }


export async function buildFullScheduleFromSessions(this: CatalogService, 
    courseId: string,
    courseMeta: {
      teacher: string;
      day: string;
      time: string;
      room: string;
      duration: string;
    },
    userId?: string,
  ): Promise<ScheduleWindowItem[]> {
    const [sessions, lessons] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: { courseId },
        orderBy: { number: 'asc' },
      }),
      this.prisma.scheduleLesson.findMany({
        where: { courseId },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    let lastAvailableNumber = 0;
    for (const session of sessions) {
      if (session.status === SessionStatus.AVAILABLE) {
        lastAvailableNumber = Math.max(lastAvailableNumber, session.number);
      }
    }
    const heldOnBySession = new Map<string, string>();
    if (userId && sessions.length > 0) {
      const marks = await this.prisma.attendanceRecord.findMany({
        where: {
          studentId: userId,
          meetingKey: { in: sessions.map((session) => session.id) },
          heldOn: { not: null },
        },
        select: { meetingKey: true, term: true, heldOn: true },
        orderBy: { term: 'asc' },
      });
      for (const mark of marks) {
        if (mark.heldOn) {
          heldOnBySession.set(mark.meetingKey, mark.heldOn.toISOString().slice(0, 10));
        }
      }
    }

    return sessions.map((session, index) => {
      const linked =
        lessons.find((l) => l.sessionId === session.id) ??
        lessons.find((l) => l.sortOrder === session.number) ??
        lessons[index];

      let status: 'done' | 'next' | 'planned' = 'planned';
      if (session.number <= lastAvailableNumber) {
        status = 'done';
      } else if (session.number === lastAvailableNumber + 1) {
        status = 'next';
      } else if (lastAvailableNumber === 0 && session.number === 1) {
        status = 'next';
      }

      const heldDate = formatIsoAsJalali(heldOnBySession.get(session.id));
      const title = heldDate || linked?.title || session.title || 'تاریخ ثبت نشده';

      const dateLabel =
        heldDate ??
        (session.dateLabel &&
        session.dateLabel !== 'قفل' &&
        session.dateLabel !== '—'
          ? session.dateLabel
          : linked?.dateLabel && linked.dateLabel !== 'جلسهٔ بعدی'
            ? linked.dateLabel
            : '—');

      const time =
        formatTimeRange(session.timeStart, session.timeEnd) ||
        linked?.time ||
        courseMeta.time;

      return {
        id: linked?.id ?? session.id,
        title,
        day: linked?.day ?? courseMeta.day,
        time,
        dateLabel,
        room: linked?.room ?? courseMeta.room,
        teacher: linked?.teacher ?? courseMeta.teacher,
        duration: linked?.duration ?? courseMeta.duration,
        note:
          status === 'done'
            ? linked?.note ?? 'برگزار شده · اسلایدها آماده است'
            : status === 'next'
              ? 'کلاس بعدی'
              : 'برنامه آینده',
        status,
        sessionId: session.id,
      };
    });
  }


export async function nextSessionTimesByCourse(this: CatalogService, courseIds: string[]) {
    const map = new Map<
      string,
      { timeStart: string | null; timeEnd: string | null }
    >();
    if (courseIds.length === 0) return map;
    const rows = await this.prisma.courseSession.findMany({
      where: {
        courseId: { in: courseIds },
        status: { in: [SessionStatus.UPCOMING, SessionStatus.LOCKED] },
      },
      orderBy: { number: 'asc' },
      select: { courseId: true, timeStart: true, timeEnd: true },
    });
    for (const row of rows) {
      if (!map.has(row.courseId)) {
        map.set(row.courseId, {
          timeStart: row.timeStart,
          timeEnd: row.timeEnd,
        });
      }
    }
    return map;
  }


export async function mapCourseWithProgress(this: CatalogService, 
    course: {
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
    },
    classDays?: string[] | null,
    sessionsDone = 0,
    nextSession?: { timeStart: string | null; timeEnd: string | null } | null,
  ) {
    const resolvedNext =
      nextSession !== undefined
        ? nextSession
        : await this.prisma.courseSession.findFirst({
            where: {
              courseId: course.id,
              status: { in: [SessionStatus.UPCOMING, SessionStatus.LOCKED] },
            },
            orderBy: { number: 'asc' },
            select: { timeStart: true, timeEnd: true },
          });
    const progress =
      course.sessionsTotal > 0
        ? Math.round((sessionsDone / course.sessionsTotal) * 100)
        : 0;
    const nextTime = formatTimeRange(
      resolvedNext?.timeStart,
      resolvedNext?.timeEnd,
      course.timeShort,
    );
    const courseDays = normalizeDays(course.days, course.day);
    const assigned = assignedDays(classDays, course.days, course.day);
    const dayLabel = joinDays(assigned, course.day);

    return {
      id: course.slug,
      uuid: course.id,
      title: course.title,
      subtitle: course.subtitle,
      instrument: course.instrument,
      teacher: course.teacher,
      teacherShort: course.teacherShort,
      day: dayLabel,
      days: courseDays,
      classDays: assigned,
      time: course.time,
      timeShort: course.timeShort,
      duration: course.duration,
      room: course.room,
      level: course.level,
      focus: course.focus,
      sessionsTotal: course.sessionsTotal,
      sessionsDone,
      progress,
      weeklyHours: course.weeklyHours,
      status: COURSE_STATUS_API[course.status],
      nextLesson: `${dayLabel} ${nextTime}`,
      accessNote: course.accessNote ?? undefined,
      certificateReady: course.certificateReady,
    };
  }


export async function lastHomeworkNumber(this: CatalogService, 
    userId: string,
    courseId: string,
    term?: number,
  ) {
    const map = await this.lastHomeworkByCourse(
      userId,
      [courseId],
      term == null ? undefined : new Map([[courseId, term]]),
    );
    return map.get(courseId) ?? 0;
  }


export async function lastHomeworkByCourse(this: CatalogService, 
    userId: string,
    courseIds: string[],
    termByCourse?: Map<string, number>,
  ) {
    const result = new Map(courseIds.map((id) => [id, 0]));
    if (courseIds.length === 0) return result;
    const enrollments = await this.prisma.enrollment.findMany({
      where: { userId, courseId: { in: courseIds } },
      select: { courseId: true, currentTerm: true },
    });
    const terms = new Map(
      enrollments.map((item) => [
        item.courseId,
        termByCourse?.get(item.courseId) ?? normalizeTerm(item.currentTerm),
      ]),
    );
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: {
        studentId: userId,
        assignment: {
          OR: [
            { courseId: { in: courseIds } },
            { session: { courseId: { in: courseIds } } },
          ],
          sessionId: { not: null },
        },
      },
      select: {
        assignment: {
          select: {
            courseId: true,
            term: true,
            session: { select: { id: true, number: true, courseId: true } },
          },
        },
      },
    });
    const sessionIds = [
      ...new Set(
        rows
          .map((row) => row.assignment.session?.id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const marks = sessionIds.length
      ? await this.prisma.attendanceRecord.findMany({
          where: { studentId: userId, meetingKey: { in: sessionIds } },
          select: { meetingKey: true, term: true, status: true },
        })
      : [];
    const held = new Set(
      marks
        .filter((item) => classWasHeld(item.status))
        .map((item) => `${item.meetingKey}:${item.term}`),
    );
    for (const row of rows) {
      const session = row.assignment.session;
      const courseId = row.assignment.courseId ?? session?.courseId ?? null;
      if (!courseId || !session) continue;
      const term = terms.get(courseId) ?? 1;
      if ((row.assignment.term ?? 1) !== term) continue;
      const number = held.has(`${session.id}:${term}`)
        ? session.number
        : Math.max(session.number - 1, 1);
      result.set(courseId, Math.max(result.get(courseId) ?? 0, number));
    }
    return result;
  }


export async function sessionAttendanceForStudent(this: CatalogService, 
    userId: string,
    sessionIds: string[],
    term = 1,
  ) {
    const result = new Map<
      string,
      { status: AttendanceStatus; heldOn: string | null }
    >();
    if (sessionIds.length === 0) return result;
    const rows = await this.prisma.attendanceRecord.findMany({
      where: {
        studentId: userId,
        meetingKey: { in: sessionIds },
        term,
      },
      select: { meetingKey: true, status: true, heldOn: true },
    });
    for (const row of rows) {
      result.set(row.meetingKey, {
        status: row.status,
        heldOn: row.heldOn ? row.heldOn.toISOString().slice(0, 10) : null,
      });
    }
    return result;
  }


export async function sessionHomeworkForStudent(this: CatalogService, 
    userId: string,
    sessionIds: string[],
    term = 1,
  ) {
    const result = new Map<
      string,
      Array<{
        id: string;
        category: string;
        title: string;
        source: string;
        note: string;
        score: number;
        dueLabel: string;
        registeredOn: string;
      }>
    >();
    if (sessionIds.length === 0) return result;
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: {
        studentId: userId,
        assignment: { sessionId: { in: sessionIds }, term },
      },
      include: {
        assignment: {
          select: {
            sessionId: true,
            category: true,
            title: true,
            source: true,
            note: true,
            dueLabel: true,
            createdAt: true,
          },
        },
      },
      orderBy: { assignment: { createdAt: 'asc' } },
    });
    for (const row of rows) {
      const storedId = row.assignment.sessionId;
      if (!storedId || !sessionIds.includes(storedId)) continue;
      const list = result.get(storedId) ?? [];
      list.push({
        id: row.id,
        category: row.assignment.category,
        title: row.assignment.title,
        source: row.assignment.source,
        note: row.assignment.note,
        score: row.score,
        dueLabel: row.assignment.dueLabel,
        registeredOn: tehranIsoDate(row.assignment.createdAt),
      });
      result.set(storedId, list);
    }
    return result;
  }


export async function studentStars(this: CatalogService, studentId: string, teacherId?: string | null) {
    if (teacherId) {
      const row = await this.prisma.studentStarRating.findUnique({
        where: { teacherId_studentId: { teacherId, studentId } },
      });
      return row?.stars ?? 0;
    }
    const rows = await this.prisma.studentStarRating.findMany({
      where: { studentId },
    });
    return rows.reduce((max, row) => Math.max(max, row.stars), 0);
  }


export async function studentAttendanceRate(this: CatalogService, userId: string) {
    const [total, present] = await Promise.all([
      this.prisma.attendanceRecord.count({ where: { studentId: userId } }),
      this.prisma.attendanceRecord.count({
        where: {
          studentId: userId,
          status: {
            in: [
              AttendanceStatus.PRESENT,
              AttendanceStatus.LATE,
              AttendanceStatus.OFFLINE,
            ],
          },
        },
      }),
    ]);
    if (total === 0) return 100;
    return Math.round((present / total) * 100);
  }
