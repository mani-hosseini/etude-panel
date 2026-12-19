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



export async function listAssignments(this: StudioService, 
    teacherId: string,
    studentId?: string,
    courseId?: string,
  ) {
    const rows = await this.prisma.practiceAssignment.findMany({
      where: {
        teacherId,
        ...(courseId ? { courseId } : {}),
        ...(studentId ? { targets: { some: { studentId } } } : {}),
      },
      include: {
        course: { select: { slug: true, title: true } },
        session: { select: { id: true, number: true, title: true } },
        targets: {
          where: studentId ? { studentId } : undefined,
          include: {
            student: {
              select: { displayName: true, firstNameEn: true, lastNameEn: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapAssignment(row));
  }


export async function createAssignment(this: StudioService, teacherId: string, dto: CreateAssignmentDto) {
    const classSession = dto.sessionId
      ? await this.prisma.courseSession.findFirst({
          where: { id: dto.sessionId, course: { teacherId } },
          include: { course: true },
        })
      : null;
    if (dto.sessionId && !classSession) {
      throw new NotFoundException('این جلسه برای شما ثبت نشده است.');
    }

    const homeworkSession = classSession;

    const course = homeworkSession
      ? homeworkSession.course
      : dto.courseId
        ? await this.requireTaughtCourse(teacherId, dto.courseId)
        : null;
    let studentIds = await this.resolveTargets(
      teacherId,
      course?.id ?? null,
      dto.studentIds,
    );
    const termByStudent = course
      ? await this.resolveStudentTerms(studentIds, course.id, dto.term)
      : new Map<string, number>();
    if (classSession && studentIds.length > 0) {
      const absent = await this.prisma.attendanceRecord.findMany({
        where: {
          meetingKey: classSession.id,
          studentId: { in: studentIds },
          status: AttendanceStatus.ABSENT,
          term: {
            in: [...new Set(termByStudent.values())],
          },
        },
        select: { studentId: true, term: true },
      });
      const absentIds = new Set(
        absent
          .filter(
            (row) => termByStudent.get(row.studentId) === row.term,
          )
          .map((row) => row.studentId),
      );
      studentIds = studentIds.filter((id) => !absentIds.has(id));
    }
    if (studentIds.length === 0) {
      throw new ForbiddenException(
        classSession
          ? 'این هنرجو برای این جلسه غایب است و تکلیف داده نمی‌شود.'
          : 'هنرجویی برای این تمرین پیدا نشد.',
      );
    }

    const assignmentTerm =
      (studentIds[0] ? termByStudent.get(studentIds[0]) : undefined) ??
      normalizeTerm(dto.term);
    const created = await this.prisma.practiceAssignment.create({
      data: {
        teacherId,
        courseId: course?.id ?? null,
        sessionId: homeworkSession?.id ?? null,
        term: assignmentTerm,
        category: dto.category.trim(),
        title: dto.title.trim(),
        source: isPieceCategory(dto.category)
          ? ''
          : joinAssignmentSource(dto.source, dto.sources),
        note: dto.note?.trim() ?? '',
        dueLabel: dto.dueLabel?.trim() || 'کلاس بعد',
        targets: {
          create: studentIds.map((studentId) => ({
            studentId,
            score: 0,
            progress: 0,
          })),
        },
      },
      include: {
        course: { select: { slug: true, title: true } },
        session: { select: { id: true, number: true, title: true } },
        targets: {
          include: {
            student: {
              select: { displayName: true, firstNameEn: true, lastNameEn: true },
            },
          },
        },
      },
    });
    if (homeworkSession) {
      await this.openSessionForStudents(
        homeworkSession,
        studentIds,
        true,
        assignmentTerm,
      );
      if (homeworkSession.id === classSession?.id) {
        await this.markPresentIfUnmarked(
          homeworkSession,
          studentIds,
          teacherId,
          assignmentTerm,
        );
      }
      await Promise.all(
        studentIds.map((id) =>
          this.syncEnrollmentCursor(
            id,
            homeworkSession.courseId,
            termByStudent.get(id) ?? assignmentTerm,
          ),
        ),
      );
      await Promise.all(
        studentIds.map((id) =>
          this.maybeAdvanceTerm(
            id,
            homeworkSession,
            termByStudent.get(id) ?? assignmentTerm,
          ),
        ),
      );
    }
    void this.notifications
      ?.notifyUsers({
        senderId: teacherId,
        userIds: studentIds,
        kind: 'ASSIGNMENT',
        title: 'تکلیف جدید',
        body: created.note?.trim()
          ? created.note
          : `استاد شما تمرین «${created.title}» را ثبت کرده است.`,
        url: created.course?.slug
          ? `/dashboard/courses/${created.course.slug}/sessions`
          : '/dashboard',
        dedupePrefix: `assignment:${created.id}`,
      })
      .catch(() => undefined);
    return this.mapAssignment(created);
  }


export async function createAssignments(this: StudioService, teacherId: string, dto: CreateAssignmentsBatchDto) {
    let term = dto.term;
    if (term == null && dto.studentIds?.[0] && dto.courseId) {
      const course = await this.requireTaughtCourse(teacherId, dto.courseId);
      term = await this.resolveStudentTerm(dto.studentIds[0], course.id);
    }
    const assignments = [];
    for (const item of dto.items) {
      assignments.push(
        await this.createAssignment(teacherId, {
          courseId: dto.courseId,
          studentIds: dto.studentIds,
          sessionId: dto.sessionId,
          dueLabel: dto.dueLabel,
          forNextSession: dto.forNextSession,
          term,
          category: item.category,
          title: item.title,
          source: item.source,
          sources: item.sources,
          note: item.note,
        }),
      );
    }
    return { saved: assignments.length, assignments };
  }


export async function repeatPreviousAssignments(this: StudioService, 
    teacherId: string,
    sessionId: string,
    dto: RepeatPreviousAssignmentsDto,
  ) {
    const session = await this.prisma.courseSession.findFirst({
      where: { id: sessionId, course: { teacherId } },
      select: { id: true, number: true, courseId: true },
    });
    if (!session) throw new NotFoundException('این جلسه برای شما ثبت نشده است.');
    await this.requireStudentOfTeacher(
      teacherId,
      dto.studentId,
      session.courseId,
    );
    const term = await this.resolveStudentTerm(
      dto.studentId,
      session.courseId,
      dto.term,
    );
    const [courseSessions, marks] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: { courseId: session.courseId },
        select: { id: true, number: true },
        orderBy: { number: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          courseId: session.courseId,
          studentId: dto.studentId,
          term,
        },
        select: { meetingKey: true, status: true },
      }),
    ]);
    const attendanceBySession = new Map(
      marks.map((item) => [item.meetingKey, item.status.toLowerCase()]),
    );
    const listed = courseSessions.map((item) => ({
      id: item.id,
      number: item.number,
      courseId: session.courseId,
      attendance: attendanceBySession.get(item.id) ?? null,
    }));
    const current = listed.find((item) => item.id === session.id) ?? null;
    const previous = previousSessionForReview(listed, current, term);
    if (!previous) {
      throw new BadRequestException('جلسه‌ای برای هفته گذشته پیدا نشد.');
    }
    const wrapped = session.number === 1 && previous.number > 1 && term > 1;
    const sourceTerm = wrapped ? term - 1 : term;
    const [previousRows, currentRows] = await Promise.all([
      this.prisma.practiceAssignment.findMany({
        where: {
          teacherId,
          sessionId: previous.id,
          term: sourceTerm,
          targets: { some: { studentId: dto.studentId } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.practiceAssignment.findMany({
        where: {
          teacherId,
          sessionId: session.id,
          term,
          targets: { some: { studentId: dto.studentId } },
        },
        select: { category: true, title: true, source: true },
      }),
    ]);
    if (previousRows.length === 0) {
      throw new BadRequestException('برای هفته گذشته تمرینی ثبت نشده است.');
    }
    const already = new Set(
      currentRows.map((item) =>
        `${item.category.trim()}\0${item.title.trim()}\0${item.source.trim()}`,
      ),
    );
    const items = previousRows.filter(
      (item) =>
        !already.has(
          `${item.category.trim()}\0${item.title.trim()}\0${item.source.trim()}`,
        ),
    );
    if (items.length === 0) {
      throw new BadRequestException(
        'تمرین‌های هفته گذشته قبلاً برای این جلسه ثبت شده‌اند.',
      );
    }
    const created = await this.createAssignments(teacherId, {
      courseId: session.courseId,
      studentIds: [dto.studentId],
      sessionId: session.id,
      dueLabel: dto.dueLabel?.trim() || 'کلاس بعد',
      term,
      items: items.map((item) => ({
        category: item.category,
        title: item.title,
        source: item.source,
        note: item.note,
      })),
    });
    try {
      await this.confirmSession(teacherId, dto.studentId, session.id);
    } catch {
      /* homework is already saved */
    }
    return created;
  }


export async function deleteAssignment(this: StudioService, teacherId: string, id: string) {
    const existing = await this.prisma.practiceAssignment.findFirst({
      where: { id, teacherId },
      include: { targets: { select: { studentId: true } } },
    });
    if (!existing) throw new NotFoundException('تمرین یافت نشد.');
    const studentIds = existing.targets.map((item) => item.studentId);
    const courseId = existing.courseId;
    await this.prisma.practiceAssignment.delete({ where: { id } });
    if (courseId) {
      await Promise.all(
        studentIds.map((studentId) =>
          this.syncEnrollmentCursor(studentId, courseId),
        ),
      );
    }
    return { deleted: true };
  }


export function mapAssignment(this: StudioService, row: {
    id: string;
    category: string;
    title: string;
    source: string;
    note: string;
    dueLabel: string;
    createdAt: Date;
    term?: number;
    sessionId?: string | null;
    session?: { id: string; number: number; title: string } | null;
    course: { slug: string; title: string } | null;
    targets: Array<{
      id: string;
      studentId: string;
      progress: number;
      score?: number;
      student: {
        displayName: string;
        firstNameEn?: string | null;
        lastNameEn?: string | null;
      };
    }>;
  }) {
    const progress =
      row.targets.length === 0
        ? 0
        : Math.round(
            row.targets.reduce(
              (sum, item) => sum + (item.score || item.progress),
              0,
            ) / row.targets.length,
          );
    return {
      id: row.id,
      category: row.category,
      title: row.title,
      source: row.source,
      note: row.note,
      dueLabel: row.dueLabel,
      progress,
      createdAt: row.createdAt.toISOString(),
      sessionId: row.sessionId ?? row.session?.id ?? null,
      sessionNumber: row.session?.number ?? null,
      sessionTitle: row.session?.title ?? null,
      classId: row.course?.slug ?? null,
      classTitle: row.course?.title ?? null,
      term: row.term ?? 1,
      studentIds: row.targets.map((item) => item.studentId),
      targets: row.targets.map((item) => ({
        id: item.id,
        studentId: item.studentId,
        displayName: item.student.displayName,
        firstNameEn: item.student.firstNameEn ?? null,
        lastNameEn: item.student.lastNameEn ?? null,
        progress: item.progress,
        score: item.score ?? 0,
      })),
    };
  }


export async function upsertSessionAssignment(this: StudioService, 
    teacherId: string,
    input: {
      sessionId: string;
      courseId: string;
      studentId: string;
      term?: number;
      title: string;
      source: string;
      note: string;
    },
  ) {
    const term = normalizeTerm(input.term);
    const existing = await this.prisma.practiceAssignment.findFirst({
      where: {
        teacherId,
        sessionId: input.sessionId,
        term,
        targets: { some: { studentId: input.studentId } },
      },
    });
    const category = this.inferAssignmentCategory(input.title, input.source);
    if (existing) {
      await this.prisma.practiceAssignment.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          source: input.source,
          note: input.note,
          category,
          term,
        },
      });
      return;
    }
    await this.prisma.practiceAssignment.create({
      data: {
        teacherId,
        courseId: input.courseId,
        sessionId: input.sessionId,
        term,
        category,
        title: input.title,
        source: input.source,
        note: input.note,
        dueLabel: 'کلاس بعد',
        targets: { create: { studentId: input.studentId } },
      },
    });
    void this.notifications
      ?.notifyUsers({
        senderId: teacherId,
        userIds: [input.studentId],
        kind: 'ASSIGNMENT',
        title: 'تکلیف جدید',
        body: input.note?.trim()
          ? input.note
          : `استاد شما تمرین «${input.title}» را ثبت کرده است.`,
        url: '/dashboard',
        dedupePrefix: `assignment-session:${input.sessionId}:${input.studentId}:${term}`,
      })
      .catch(() => undefined);
  }


export async function removeSessionAssignment(this: StudioService, 
    teacherId: string,
    sessionId: string,
    studentId: string,
    term = 1,
  ) {
    const existing = await this.prisma.practiceAssignment.findFirst({
      where: {
        teacherId,
        sessionId,
        term,
        targets: { some: { studentId } },
      },
      include: { _count: { select: { targets: true } } },
    });
    if (!existing) return;
    if (existing._count.targets <= 1) {
      await this.prisma.practiceAssignment.delete({ where: { id: existing.id } });
      return;
    }
    await this.prisma.practiceAssignmentTarget.deleteMany({
      where: { assignmentId: existing.id, studentId },
    });
  }


export function inferAssignmentCategory(this: StudioService, title: string, source: string) {
    const text = `${title} ${source}`;
    if (/هانون|hanon/i.test(text)) return 'هانون';
    if (/گام|scale/i.test(text)) return 'گام';
    if (/سلفژ|solfege/i.test(text)) return 'سلفژ';
    if (/تئوری|theory/i.test(text)) return 'تئوری';
    if (/قطعه|sonat|prelude|waltz/i.test(text)) return 'قطعه';
    return 'تکنیک';
  }


export async function lastHomeworkNumber(this: StudioService, 
    studentId: string,
    courseId: string,
    term = 1,
  ) {
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: {
        studentId,
        assignment: {
          term,
          OR: [{ courseId }, { session: { courseId } }],
          sessionId: { not: null },
        },
      },
      select: {
        assignment: {
          select: {
            session: { select: { id: true, number: true } },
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
          where: { studentId, meetingKey: { in: sessionIds }, term },
        })
      : [];
    const held = new Set(
      marks.filter((item) => classWasHeld(item.status)).map((item) => item.meetingKey),
    );
    return rows.reduce((max, row) => {
      const session = row.assignment.session;
      if (!session) return max;
      const number = held.has(session.id)
        ? session.number
        : Math.max(session.number - 1, 1);
      return Math.max(max, number);
    }, 0);
  }


export async function syncEnrollmentCursor(this: StudioService, 
    studentId: string,
    courseId: string,
    term?: number,
  ) {
    const resolved = await this.resolveStudentTerm(studentId, courseId, term);
    const homeworkCursor = await this.lastHomeworkNumber(
      studentId,
      courseId,
      resolved,
    );
    await this.prisma.enrollment.updateMany({
      where: { userId: studentId, courseId, currentTerm: resolved },
      data: { currentSessionNumber: Math.max(homeworkCursor, 1) },
    });
  }


export async function openSessionForStudents(this: StudioService, 
    session: {
      id: string;
      number: number;
      courseId: string;
      dateLabel: string;
    },
    studentIds: string[],
    advanceCursor = false,
    term?: number,
  ) {
    if (!advanceCursor || studentIds.length === 0) return;
    await this.prisma.enrollment.updateMany({
      where: {
        courseId: session.courseId,
        userId: { in: studentIds },
        ...(term ? { currentTerm: term } : {}),
        currentSessionNumber: { lt: session.number },
      },
      data: { currentSessionNumber: session.number },
    });
  }


export async function markPresentIfUnmarked(this: StudioService, 
    session: { id: string; courseId: string },
    studentIds: string[],
    teacherId: string,
    term = 1,
  ) {
    if (studentIds.length === 0) return;
    const terms = await this.resolveStudentTerms(
      studentIds,
      session.courseId,
      term,
    );
    const existing = await this.prisma.attendanceRecord.findMany({
      where: {
        courseId: session.courseId,
        meetingKey: session.id,
        studentId: { in: studentIds },
      },
      select: { studentId: true, term: true },
    });
    const existingKeys = new Set(
      existing.map((row) => `${row.studentId}:${row.term}`),
    );
    const data = studentIds.flatMap((studentId) => {
      const resolved = terms.get(studentId) ?? normalizeTerm(term);
      if (existingKeys.has(`${studentId}:${resolved}`)) return [];
      return [
        {
          courseId: session.courseId,
          studentId,
          meetingKey: session.id,
          term: resolved,
          status: AttendanceStatus.PRESENT,
          markedById: teacherId,
        },
      ];
    });
    if (data.length === 0) return;
    await this.prisma.attendanceRecord.createMany({ data, skipDuplicates: true });
  }


export async function resolveStudentTerms(this: StudioService, 
    studentIds: string[],
    courseId: string,
    requested?: number | null,
  ) {
    const result = new Map<string, number>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId, userId: { in: studentIds } },
      select: { userId: true, currentTerm: true },
    });
    const byUser = new Map(rows.map((row) => [row.userId, row.currentTerm]));
    for (const studentId of studentIds) {
      result.set(
        studentId,
        this.termFromCurrent(byUser.get(studentId), requested),
      );
    }
    return result;
  }


export function termFromCurrent(this: StudioService, 
    currentTerm: number | null | undefined,
    requested?: number | null,
  ) {
    const current = normalizeTerm(currentTerm);
    if (requested == null) return current;
    return Math.min(normalizeTerm(requested), current);
  }


export async function resolveStudentTerm(this: StudioService, 
    studentId: string,
    courseId: string,
    requested?: number | null,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: studentId, courseId } },
      select: { currentTerm: true },
    });
    return this.termFromCurrent(enrollment?.currentTerm, requested);
  }


export async function termLastSessionNumber(this: StudioService, courseId: string) {
    const existing =
      (
        await this.prisma.courseSession.aggregate({
          where: { courseId },
          _max: { number: true },
        })
      )._max.number ?? 0;
    if (existing > 0) return existing;
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { sessionsTotal: true },
    });
    return course?.sessionsTotal && course.sessionsTotal > 0
      ? course.sessionsTotal
      : 1;
  }


export async function maybeAdvanceTerm(this: StudioService, 
    studentId: string,
    session: { number: number; courseId: string },
    term: number,
  ) {
    const lastNumber = await this.termLastSessionNumber(session.courseId);
    if (session.number < lastNumber) return;
    await this.prisma.enrollment.updateMany({
      where: {
        userId: studentId,
        courseId: session.courseId,
        currentTerm: term,
      },
      data: {
        currentTerm: term + 1,
        currentSessionNumber: 1,
      },
    });
  }


export async function advanceIfCurrentTermComplete(this: StudioService, 
    studentId: string,
    courseId: string,
    term: number,
  ) {
    const lastNumber = await this.termLastSessionNumber(courseId);
    const lastHomework = await this.prisma.practiceAssignmentTarget.findFirst({
      where: {
        studentId,
        assignment: {
          term,
          session: { courseId, number: lastNumber },
        },
      },
      select: { id: true },
    });
    if (!lastHomework) return;
    await this.maybeAdvanceTerm(
      studentId,
      { number: lastNumber, courseId },
      term,
    );
  }


export async function requireTaughtCourse(this: StudioService, teacherId: string, idOrSlug: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        teacherId,
        ...courseIdentityWhere(idOrSlug),
      },
    });
    if (!course) throw new NotFoundException('این دوره برای شما ثبت نشده است.');
    return course;
  }


export async function resolveTargets(this: StudioService, 
    teacherId: string,
    courseId: string | null,
    studentIds?: string[],
  ) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        course: { teacherId },
        ...(courseId ? { courseId } : {}),
        user: { role: Role.STUDENT, isActive: true },
      },
      select: { userId: true },
    });
    const allowed = new Set(enrollments.map((item) => item.userId));
    if (!studentIds || studentIds.length === 0) return [...allowed];
    return studentIds.filter((id) => allowed.has(id));
  }
