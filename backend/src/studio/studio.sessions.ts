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



export async function meetings(this: StudioService, teacherId: string) {
    const classes = await this.listClasses(teacherId);
    const students = await this.listStudents(teacherId);
    const [sessions, marks] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: { course: { teacherId } },
        include: {
          course: {
            select: {
              slug: true,
              title: true,
              day: true,
              timeShort: true,
              room: true,
            },
          },
        },
        orderBy: [{ course: { sortOrder: 'asc' } }, { number: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: { course: { teacherId } },
      }),
    ]);
    const meetings = sessions.map((session) => {
      const time = this.splitTime(session.course.timeShort);
      return {
        id: session.id,
        courseId: session.course.slug,
        sessionNumber: session.number,
        label: session.title
          ? `${session.title} · ${session.course.title}`
          : session.course.title,
        day: session.course.day,
        title: session.title || session.course.title,
        start: time.start,
        end: time.end,
        room: session.course.room,
        status: session.status.toLowerCase(),
        homeworkTitle: session.homeworkTitle,
        homeworkSource: session.homeworkSource,
        homeworkNote: session.homeworkNote,
      };
    });
    return {
      meetings,
      students,
      attendance: marks.map((item) => ({
        courseId: classes.find((cls) => cls.uuid === item.courseId)?.id,
        meetingKey: item.meetingKey,
        studentId: item.studentId,
        status: item.status.toLowerCase(),
      })),
    };
  }


export async function saveSessionWork(this: StudioService, 
    teacherId: string,
    sessionId: string,
    dto: SaveSessionWorkDto,
  ) {
    const session = await this.prisma.courseSession.findFirst({
      where: { id: sessionId, course: { teacherId } },
      include: { course: true },
    });
    if (!session) throw new NotFoundException('این جلسه برای شما ثبت نشده است.');

    const studentIds = dto.studentId
      ? [
          (
            await this.requireStudentOfTeacher(
              teacherId,
              dto.studentId,
              session.courseId,
            )
          ).userId,
        ]
      : await this.resolveTargets(teacherId, session.courseId);

    const term = dto.studentId
      ? await this.resolveStudentTerm(
          dto.studentId,
          session.courseId,
          dto.term,
        )
      : 1;
    if (dto.attendance) {
      if (!dto.studentId) {
        throw new ForbiddenException(
          'برای ثبت حضور باید هنرجو مشخص باشد.',
        );
      }
      const held = classWasHeld(dto.attendance);
      const recordsDate =
        held || dto.attendance === AttendanceStatus.ABSENT;
      if (recordsDate && !dto.heldOn) {
        throw new BadRequestException('تاریخ این کلاس را وارد کنید.');
      }
      const heldOn = dto.heldOn ? this.parseHeldOn(dto.heldOn) : null;
      await this.prisma.attendanceRecord.upsert({
        where: {
          courseId_studentId_meetingKey_term: {
            courseId: session.courseId,
            studentId: dto.studentId,
            meetingKey: session.id,
            term,
          },
        },
        create: {
          courseId: session.courseId,
          studentId: dto.studentId,
          meetingKey: session.id,
          term,
          status: dto.attendance,
          markedById: teacherId,
          heldOn,
        },
        update: {
          status: dto.attendance,
          markedById: teacherId,
          heldOn,
        },
      });
      if (dto.attendance === AttendanceStatus.ABSENT) {
        await this.removeSessionAssignment(
          teacherId,
          session.id,
          dto.studentId,
          term,
        );
      }
      if (
        dto.attendance === AttendanceStatus.ABSENT ||
        classWasHeld(dto.attendance)
      ) {
        await this.prisma.enrollment.updateMany({
          where: {
            courseId: session.courseId,
            userId: dto.studentId,
            currentTerm: term,
            currentSessionNumber: { lt: session.number },
          },
          data: { currentSessionNumber: session.number },
        });
      }
    }

    const marks = await this.prisma.attendanceRecord.findMany({
      where: {
        meetingKey: session.id,
        studentId: { in: studentIds },
        term,
      },
    });
    const statusByStudent = new Map(
      marks.map((item) => [item.studentId, item.status]),
    );

    const nextTitle =
      dto.homeworkTitle !== undefined
        ? dto.homeworkTitle.trim()
        : session.homeworkTitle;
    const nextSource =
      dto.homeworkSource !== undefined
        ? dto.homeworkSource.trim()
        : session.homeworkSource;
    const nextNote =
      dto.homeworkNote !== undefined
        ? dto.homeworkNote.trim()
        : session.homeworkNote;
    const unlock = nextTitle.length > 0 || nextNote.length > 0;
    const homeworkTouched =
      dto.homeworkTitle !== undefined ||
      dto.homeworkSource !== undefined ||
      dto.homeworkNote !== undefined;

    if (homeworkTouched) {
      await this.prisma.courseSession.update({
        where: { id: session.id },
        data: {
          homeworkTitle: nextTitle,
          homeworkSource: nextSource,
          homeworkNote: nextNote,
        },
      });
    }

    const presentIds = studentIds.filter(
      (id) => statusByStudent.get(id) !== AttendanceStatus.ABSENT,
    );
    if (unlock) {
      await this.openSessionForStudents(session, presentIds, true, term);
    }

    if (homeworkTouched && nextTitle.length > 0) {
      for (const studentId of presentIds) {
        await this.upsertSessionAssignment(teacherId, {
          sessionId: session.id,
          courseId: session.courseId,
          studentId,
          term,
          title: nextTitle,
          source: nextSource,
          note: nextNote,
        });
        await this.syncEnrollmentCursor(studentId, session.courseId, term);
        await this.maybeAdvanceTerm(studentId, session, term);
      }
    }

    const updated = await this.prisma.courseSession.findUniqueOrThrow({
      where: { id: session.id },
    });
    const attendance = dto.studentId
      ? await this.prisma.attendanceRecord.findUnique({
          where: {
            courseId_studentId_meetingKey_term: {
              courseId: session.courseId,
              studentId: dto.studentId,
              meetingKey: session.id,
              term,
            },
          },
        })
      : null;

    const studentStatus = studentFacingSessionStatus(attendance?.status);
    return {
      sessionId: updated.id,
      courseId: session.course.slug,
      number: updated.number,
      status: studentStatus,
      homeworkTitle: updated.homeworkTitle,
      homeworkSource: updated.homeworkSource,
      homeworkNote: updated.homeworkNote,
      unlocked: studentStatus === 'available',
      attendance: attendance?.status.toLowerCase() ?? null,
    };
  }


export async function confirmSession(this: StudioService, 
    teacherId: string,
    studentId: string,
    sessionId: string,
  ) {
    const session = await this.prisma.courseSession.findFirst({
      where: { id: sessionId, course: { teacherId } },
      include: { course: true },
    });
    if (!session) throw new NotFoundException('این جلسه برای شما ثبت نشده است.');
    await this.requireStudentOfTeacher(teacherId, studentId, session.courseId);

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: studentId, courseId: session.courseId } },
    });
    if (!enrollment) {
      throw new ForbiddenException('این هنرجو در این کلاس نیست.');
    }
    const lastNumber = await this.prisma.courseSession.aggregate({
      where: { courseId: session.courseId },
      _max: { number: true },
    });
    const maxNumber = lastNumber._max.number ?? session.number;
    const nextNumber = Math.min(session.number + 1, maxNumber);
    const isLast = nextNumber === session.number;

    const term = normalizeTerm(enrollment.currentTerm);
    const homeworkCursor = await this.lastHomeworkNumber(
      studentId,
      session.courseId,
      term,
    );
    const currentSessionNumber = homeworkCursor;
    await this.prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        currentSessionNumber: Math.max(homeworkCursor, 1),
      },
    });

    const next = isLast
      ? session
      : await this.prisma.courseSession.findFirst({
          where: { courseId: session.courseId, number: nextNumber },
        });

    return {
      studentId,
      confirmedSessionId: session.id,
      confirmedNumber: session.number,
      currentSessionNumber,
      isLast,
      nextSession: next
        ? {
            id: next.id,
            number: next.number,
            title: next.title,
            courseId: session.course.slug,
          }
        : null,
    };
  }


export async function upsertAttendance(this: StudioService, teacherId: string, dto: UpsertAttendanceDto) {
    const course = await this.requireTaughtCourse(teacherId, dto.courseId);
    await this.requireStudentOfTeacher(teacherId, dto.studentId, course.id);
    const term = await this.resolveStudentTerm(
      dto.studentId,
      course.id,
      dto.term,
    );
    const row = await this.prisma.attendanceRecord.upsert({
      where: {
        courseId_studentId_meetingKey_term: {
          courseId: course.id,
          studentId: dto.studentId,
          meetingKey: dto.meetingKey,
          term,
        },
      },
      create: {
        courseId: course.id,
        studentId: dto.studentId,
        meetingKey: dto.meetingKey,
        term,
        status: dto.status,
        markedById: teacherId,
      },
      update: { status: dto.status, markedById: teacherId },
    });
    return {
      courseId: course.slug,
      meetingKey: row.meetingKey,
      studentId: row.studentId,
      status: row.status.toLowerCase(),
    };
  }
