import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceStatus, Role } from '@prisma/client';
import { formatIsoAsJalali, tehranIsoDate } from '../calendar/calendar.engine';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeStudentLevel } from '../common/utils/mappers';
import { courseIdentityWhere } from '../common/utils/slug';
import {
  WEEKDAYS,
  assignedDays,
  daysOverlap,
  joinDays,
  normalizeDays,
} from '../common/utils/weekdays';
import {
  isPieceCategory,
  joinAssignmentSource,
} from './assignment-categories';
import {
  classWasHeld,
  previousSessionForReview,
  rollMark,
  studentFacingSessionStatus,
} from '../common/utils/session-unlock';
import { normalizeTerm } from '../common/utils/term';
import {
  CreateAssignmentDto,
  CreateAssignmentsBatchDto,
  CreatePracticeLogDto,
  MarkTodayAttendanceDto,
  RepeatPreviousAssignmentsDto,
  SaveScoresDto,
  SaveSessionWorkDto,
  UpdateAssignmentProgressDto,
  UpdateStudentLevelDto,
  UpdateStudentStarsDto,
  UpdateTeacherProfileDto,
  UpsertAttendanceDto,
} from './dto/studio.dto';
import type { StudioService } from './studio.service';

const JS_DAY_TO_WEEKDAY = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

type TrackKey = 'technique' | 'theory' | 'solfege' | 'piece';

const TRACK_KEYS: TrackKey[] = ['technique', 'theory', 'solfege', 'piece'];

const TRACK_LABELS: Record<TrackKey, string> = {
  technique: 'تکنیک',
  theory: 'تئوری موسیقی',
  solfege: 'سلفژ',
  piece: 'قطعه',
};

const TRACK_CATEGORIES: Record<string, TrackKey> = {
    تکنیک: 'technique',
    هانون: 'technique',
    گام: 'technique',
    تئوری: 'theory',
    'تئوری موسیقی': 'theory',
    سلفژ: 'solfege',
    قطعه: 'piece',
  };



export async function schedule(this: StudioService, teacherId: string) {
    const classes = await this.listClasses(teacherId);
    const students = await this.listStudents(teacherId);
    const lessons = await this.prisma.scheduleLesson.findMany({
      where: { course: { teacherId } },
      include: { course: true },
      orderBy: { sortOrder: 'asc' },
    });

    const byDay = WEEKDAYS.map((day) => {
      const fromLessons = lessons
        .filter((item) => item.day === day)
        .map((item) => ({
          id: item.id,
          courseId: item.course.slug,
          title: item.title,
          start: this.splitTime(item.time).start,
          end: this.splitTime(item.time).end,
          room: item.room,
          focus: item.note || item.course.focus,
          studentIds: students
            .filter(
              (student) =>
                student.classId === item.course.slug &&
                daysOverlap(student.classDays, day, item.course.days),
            )
            .map((student) => student.id),
        }));
      if (fromLessons.length > 0) {
        return { day, slots: fromLessons };
      }
      return {
        day,
        slots: classes.flatMap((item) =>
          (item.days.length > 0 ? item.days : [item.day])
            .filter((classDay) => classDay === day)
            .map((classDay) => ({
              id: `${item.id}:${classDay}`,
              courseId: item.id,
              title: item.title,
              start: item.start,
              end: item.end,
              room: item.room,
              focus: item.focus,
              studentIds: students
                .filter(
                  (student) =>
                    student.classId === item.id &&
                    daysOverlap(student.classDays, classDay, item.days),
                )
                .map((student) => student.id),
            })),
        ),
      };
    });

    return { today: this.weekdayToday(), days: byDay, students, classes };
  }


export async function todayRoster(this: StudioService, teacherId: string) {
    const schedule = await this.schedule(teacherId);
    const todaySlots = schedule.days.find((item) => item.day === schedule.today)
      ?.slots ?? [];
    const studentIds = [
      ...new Set(todaySlots.flatMap((slot) => slot.studentIds)),
    ];
    const studentsByCourse = new Map(
      schedule.students.map((item) => [`${item.id}:${item.classId}`, item]),
    );

    if (studentIds.length === 0) {
      return {
        today: schedule.today,
        classes: [],
        nextClass: this.nextClass(this.expandClasses(schedule.classes)),
      };
    }

    const [sessions, marks, homeworkRows] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: { course: { teacherId } },
        include: { course: { select: { id: true, slug: true } } },
        orderBy: { number: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { studentId: { in: studentIds }, course: { teacherId } },
      }),
      this.prisma.practiceAssignmentTarget.findMany({
        where: {
          studentId: { in: studentIds },
          assignment: { teacherId, sessionId: { not: null } },
        },
        select: {
          studentId: true,
          score: true,
          assignment: {
            select: {
              category: true,
              title: true,
              session: {
                select: {
                  id: true,
                  number: true,
                  courseId: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const sessionsBySlug = new Map<string, typeof sessions>();
    for (const session of sessions) {
      const slug = session.course.slug;
      const list = sessionsBySlug.get(slug) ?? [];
      list.push(session);
      sessionsBySlug.set(slug, list);
    }

    const markByKey = new Map(
      marks.map((item) => [
        `${item.studentId}:${item.meetingKey}`,
        item,
      ]),
    );

    const cursorByStudentCourse = new Map<string, number>();
    for (const row of homeworkRows) {
      const session = row.assignment.session;
      if (!session) continue;
      const key = `${row.studentId}:${session.courseId}`;
      cursorByStudentCourse.set(
        key,
        Math.max(cursorByStudentCourse.get(key) ?? 0, session.number),
      );
    }
    const sessionById = new Map(sessions.map((item) => [item.id, item]));
    for (const mark of marks) {
      if (mark.status !== AttendanceStatus.ABSENT) continue;
      const session = sessionById.get(mark.meetingKey);
      if (!session) continue;
      const key = `${mark.studentId}:${session.courseId}`;
      cursorByStudentCourse.set(
        key,
        Math.max(cursorByStudentCourse.get(key) ?? 0, session.number),
      );
    }

    const todayKey = tehranIsoDate(new Date());
    const classes = todaySlots.map((slot) => {
      const courseSessions = sessionsBySlug.get(slot.courseId) ?? [];
      const roster = slot.studentIds
        .map((id) => studentsByCourse.get(`${id}:${slot.courseId}`))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .map((student) => {
          const work = this.pickWorkSession(
            student.id,
            courseSessions,
            markByKey,
            cursorByStudentCourse,
          );
          const todayMarked = courseSessions
            .map((session) => ({
              session,
              mark: markByKey.get(`${student.id}:${session.id}`),
            }))
            .filter(
              (
                item,
              ): item is {
                session: (typeof courseSessions)[number];
                mark: NonNullable<(typeof item)['mark']>;
              } =>
                item.mark != null && this.markIsForClassDay(item.mark, todayKey),
            )
            .sort(
              (a, b) =>
                b.mark.updatedAt.getTime() - a.mark.updatedAt.getTime(),
            )[0];
          const shown = todayMarked?.session ?? work;
          const history =
            work ? markByKey.get(`${student.id}:${work.id}`) : undefined;
          const mark = todayMarked?.mark ?? history;
          const attendance = mark?.status.toLowerCase() ?? null;
          const todayAttendance = todayMarked
            ? todayMarked.mark.status.toLowerCase()
            : null;
          const sessionHeldOn = mark?.heldOn
            ? mark.heldOn.toISOString().slice(0, 10)
            : null;
          const next = work
            ? courseSessions.find((item) => item.number === work.number + 1)
            : null;
          const nextHomework = homeworkRows
            .filter(
              (row) =>
                row.studentId === student.id &&
                row.assignment.session?.id === next?.id,
            )
            .map((row) => ({
              category: row.assignment.category,
              title: row.assignment.title,
            }));
          return {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            firstNameEn: student.firstNameEn ?? null,
            lastNameEn: student.lastNameEn ?? null,
            displayName: student.displayName,
            level: student.level,
            piece: student.piece,
            stars: student.stars,
            avatarUrl: student.avatarUrl ?? null,
            sessionId: shown?.id ?? null,
            sessionNumber: shown?.number ?? null,
            sessionHeldOn,
            sessionDate: formatIsoAsJalali(sessionHeldOn),
            sessionTitle: shown?.title ?? '',
            attendance,
            rollMark: rollMark(todayAttendance),
            markedToday: Boolean(todayMarked),
            classDate: formatIsoAsJalali(todayKey),
            nextSessionNumber: next?.number ?? null,
            nextHomework,
          };
        });
      const marked = roster.filter((item) => item.rollMark !== 'open').length;
      const held = roster.filter((item) => item.rollMark === 'held').length;
      return {
        id: slot.id,
        courseId: slot.courseId,
        title: slot.title,
        start: slot.start,
        end: slot.end,
        room: slot.room,
        focus: slot.focus,
        held,
        marked,
        students: roster,
      };
    });

    return {
      today: schedule.today,
      classes,
      nextClass: this.nextClass(this.expandClasses(schedule.classes)),
    };
  }


export async function reorderTodayRoster(this: StudioService, 
    teacherId: string,
    dto: { courseId: string; studentIds: string[] },
  ) {
    const course = await this.requireTaughtCourse(teacherId, dto.courseId);
    const enrollments = await this.prisma.enrollment.findMany({
      where: { courseId: course.id },
      orderBy: [{ sortOrder: 'asc' }, { joinedAt: 'asc' }],
    });
    const byUser = new Map(enrollments.map((item) => [item.userId, item]));
    const incoming = [...new Set(dto.studentIds)];
    if (incoming.length === 0) {
      throw new BadRequestException('ترتیب هنرجوها خالی است.');
    }
    if (incoming.some((id) => !byUser.has(id))) {
      throw new BadRequestException('یکی از هنرجوها در این کلاس نیست.');
    }

    const incomingSet = new Set(incoming);
    const queue = [...incoming];
    const nextOrder = enrollments.map((item) =>
      incomingSet.has(item.userId) ? queue.shift()! : item.userId,
    );

    await this.prisma.$transaction(
      nextOrder.map((userId, index) =>
        this.prisma.enrollment.update({
          where: { id: byUser.get(userId)!.id },
          data: { sortOrder: index },
        }),
      ),
    );

    return this.todayRoster(teacherId);
  }


export async function markTodayAttendance(this: StudioService, teacherId: string, dto: MarkTodayAttendanceDto) {
    const heldOn = tehranIsoDate(new Date());
    for (const mark of dto.marks) {
      await this.saveSessionWork(teacherId, mark.sessionId, {
        studentId: mark.studentId,
        attendance: mark.status,
        heldOn,
        ...(mark.term != null ? { term: mark.term } : {}),
      });
    }
    return this.todayRoster(teacherId);
  }


export function pickWorkSession<
    T extends { id: string; number: number; title: string; courseId: string },
  >(this: StudioService, 
    studentId: string,
    sessions: T[],
    marks: Map<string, { status: AttendanceStatus; updatedAt: Date }>,
    cursorByStudentCourse: Map<string, number>,
  ): T | null {
    if (sessions.length === 0) return null;
    const courseId = sessions[0]!.courseId;
    const cursor = Math.max(
      cursorByStudentCourse.get(`${studentId}:${courseId}`) ?? 0,
      1,
    );
    let cursorSession =
      sessions.find((item) => item.number === cursor) ?? sessions[0]!;
    const prev = sessions.find((item) => item.number === cursor - 1);
    let cursorMark = marks.get(`${studentId}:${cursorSession.id}`);
    if (!cursorMark && prev) {
      const prevMark = marks.get(`${studentId}:${prev.id}`);
      if (!prevMark || this.isSameLocalDay(prevMark.updatedAt)) {
        cursorSession = prev;
        cursorMark = prevMark;
      }
    }
    while (cursorMark?.status === AttendanceStatus.ABSENT) {
      const next = sessions.find(
        (item) => item.number === cursorSession.number + 1,
      );
      if (!next) break;
      cursorSession = next;
      cursorMark = marks.get(`${studentId}:${cursorSession.id}`);
    }
    return cursorSession;
  }


  /** A roll mark belongs to this class day only after the teacher saves it that day. */
export function markIsForClassDay(this: StudioService, 
    mark: { heldOn: Date | null; updatedAt: Date },
    todayKey: string,
  ) {
    const heldKey = mark.heldOn ? mark.heldOn.toISOString().slice(0, 10) : null;
    return heldKey === todayKey || tehranIsoDate(mark.updatedAt) === todayKey;
  }


export function isSameLocalDay(this: StudioService, value: Date) {
    const now = new Date();
    return (
      value.getFullYear() === now.getFullYear() &&
      value.getMonth() === now.getMonth() &&
      value.getDate() === now.getDate()
    );
  }


export function expandClasses<T extends { day: string; days?: string[] }>(this: StudioService, 
    classes: T[],
  ): Array<T & { day: string }> {
    return classes.flatMap((item) => {
      const days =
        item.days && item.days.length > 0
          ? item.days
          : normalizeDays(undefined, item.day);
      return (days.length > 0 ? days : [item.day]).map((day) => ({
        ...item,
        day,
      }));
    });
  }


export function nextClass(this: StudioService, 
    classes: Array<{ day: string; start: string; title: string; id: string; room: string; end: string; focus: string }>,
  ) {
    if (classes.length === 0) return null;
    const today = this.weekdayToday();
    const todayIndex = WEEKDAYS.indexOf(today as (typeof WEEKDAYS)[number]);
    const ranked = [...classes].sort((a, b) => {
      const da = (WEEKDAYS.indexOf(a.day as (typeof WEEKDAYS)[number]) - todayIndex + 7) % 7;
      const db = (WEEKDAYS.indexOf(b.day as (typeof WEEKDAYS)[number]) - todayIndex + 7) % 7;
      return da - db;
    });
    return ranked[0] ?? null;
  }


export function weekdayToday(this: StudioService) {
    return JS_DAY_TO_WEEKDAY[new Date().getDay()] ?? 'شنبه';
  }


export function splitTime(this: StudioService, value: string) {
    const parts = value.split(/\s*(?:—|–|-|تا)\s*/).filter(Boolean);
    return { start: parts[0] ?? value, end: parts[1] ?? '' };
  }


export function parseHeldOn(this: StudioService, value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new BadRequestException('تاریخ برگزاری نامعتبر است.');
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new BadRequestException('تاریخ برگزاری نامعتبر است.');
    }
    return date;
  }


export function startOfDay(this: StudioService, date: Date) {
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  }


export async function studentSessions(this: StudioService, 
    teacherId: string,
    studentId: string,
    term = 1,
    courseId?: string,
  ) {
    const [sessions, marks, homeworkRows] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: {
          ...(courseId ? { courseId } : {}),
          course: {
            teacherId,
            enrollments: { some: { userId: studentId } },
          },
        },
        include: { course: { select: { slug: true, title: true } } },
        orderBy: [{ course: { sortOrder: 'asc' } }, { number: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          studentId,
          term,
          ...(courseId ? { courseId } : { course: { teacherId } }),
        },
      }),
      this.prisma.practiceAssignmentTarget.findMany({
        where: {
          studentId,
          assignment: {
            term,
            ...(courseId ? { courseId } : {}),
            session: { course: { teacherId } },
            sessionId: { not: null },
          },
        },
        select: {
          assignment: {
            select: {
              term: true,
              session: { select: { courseId: true, number: true } },
            },
          },
        },
      }),
    ]);
    const markBySession = new Map(
      marks.map((item) => [item.meetingKey, item]),
    );
    const cursorByCourse = new Map<string, number>();
    const homeworkOn = new Set<string>();
    for (const row of homeworkRows) {
      const session = row.assignment.session;
      if (!session) continue;
      homeworkOn.add(`${session.courseId}:${session.number}`);
      cursorByCourse.set(
        session.courseId,
        Math.max(cursorByCourse.get(session.courseId) ?? 0, session.number),
      );
    }
    for (const mark of marks) {
      if (mark.status !== AttendanceStatus.ABSENT) continue;
      const session = sessions.find((item) => item.id === mark.meetingKey);
      if (!session) continue;
      cursorByCourse.set(
        session.courseId,
        Math.max(cursorByCourse.get(session.courseId) ?? 0, session.number),
      );
    }
    const mapped = sessions.map((session) => {
      const cursor = cursorByCourse.get(session.courseId) ?? 0;
      const attendance = markBySession.get(session.id) ?? null;
      const status = studentFacingSessionStatus(attendance?.status ?? null);
      return {
        id: session.id,
        courseId: session.course.slug,
        courseTitle: session.course.title,
        number: session.number,
        title: session.title,
        status,
        dateLabel:
          (attendance?.heldOn
            ? formatIsoAsJalali(attendance.heldOn.toISOString().slice(0, 10))
            : null) ??
          (status === 'available' && session.dateLabel === 'قفل'
            ? 'امروز'
            : status === 'locked'
              ? 'قفل'
              : session.dateLabel),
        homeworkTitle: session.homeworkTitle,
        homeworkSource: session.homeworkSource,
        homeworkNote: session.homeworkNote,
        attendance: attendance?.status.toLowerCase() ?? null,
        heldOn: attendance?.heldOn
          ? attendance.heldOn.toISOString().slice(0, 10)
          : null,
        current: session.number === cursor,
        confirmed: homeworkOn.has(`${session.courseId}:${session.number}`),
      };
    });
    return mapped.map((session) => {
      const review = previousSessionForReview(mapped, session, term);
      return {
        ...session,
        reviewSessionId: review?.id ?? null,
        reviewSessionNumber: review?.number ?? null,
        reviewTerm:
          session.number === 1 && term > 1 ? term - 1 : term,
      };
    });
  }
