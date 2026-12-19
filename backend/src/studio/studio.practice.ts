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



export async function studentAssignments(this: StudioService, studentId: string) {
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: { studentId },
      include: {
        assignment: {
          include: {
            course: { select: { slug: true, title: true } },
            teacher: { select: { displayName: true } },
            session: { select: { id: true, number: true } },
          },
        },
      },
      orderBy: { assignment: { createdAt: 'desc' } },
    });
    const sessionIds = rows
      .map((row) => row.assignment.sessionId)
      .filter((id): id is string => Boolean(id));
    const absentKeys = new Set<string>();
    if (sessionIds.length > 0) {
      const marks = await this.prisma.attendanceRecord.findMany({
        where: {
          studentId,
          meetingKey: { in: sessionIds },
          status: AttendanceStatus.ABSENT,
        },
        select: { meetingKey: true, term: true },
      });
      for (const mark of marks) {
        absentKeys.add(`${mark.meetingKey}:${mark.term}`);
      }
    }

    const heldMarks = await this.prisma.attendanceRecord.findMany({
      where: { studentId, heldOn: { not: null } },
      select: { meetingKey: true, term: true, heldOn: true },
    });
    const heldOnBySession = new Map(
      heldMarks
        .filter((mark) => mark.heldOn)
        .map((mark) => [
          `${mark.meetingKey}:${mark.term}`,
          mark.heldOn!.toISOString().slice(0, 10),
        ]),
    );
    return rows
      .filter(
        (row) =>
          !row.assignment.sessionId ||
          !absentKeys.has(
            `${row.assignment.sessionId}:${row.assignment.term ?? 1}`,
          ),
      )
      .map((row) => {
        const sessionHeldOn = row.assignment.sessionId
          ? heldOnBySession.get(
              `${row.assignment.sessionId}:${row.assignment.term ?? 1}`,
            ) ?? null
          : null;
        return {
          id: row.id,
          assignmentId: row.assignmentId,
          category: row.assignment.category,
          title: row.assignment.title,
          source: row.assignment.source,
          note: row.assignment.note,
          dueLabel: sessionHeldOn
            ? formatIsoAsJalali(sessionHeldOn) ?? row.assignment.dueLabel
            : row.assignment.dueLabel,
          progress: row.progress,
          score: row.score,
          short: row.assignment.title.slice(0, 18),
          teacher: row.assignment.teacher.displayName,
          courseTitle: row.assignment.course?.title ?? null,
          sessionId: row.assignment.sessionId,
          sessionNumber: row.assignment.session?.number ?? null,
          sessionHeldOn,
          registeredOn: tehranIsoDate(row.assignment.createdAt),
          term: row.assignment.term ?? 1,
        };
      });
  }


export async function updateTargetProgress(this: StudioService, 
    userId: string,
    targetId: string,
    dto: UpdateAssignmentProgressDto,
    asTeacher: boolean,
  ) {
    const target = await this.prisma.practiceAssignmentTarget.findUnique({
      where: { id: targetId },
      include: { assignment: true },
    });
    if (!target) throw new NotFoundException('تمرین یافت نشد.');
    const allowed = asTeacher
      ? target.assignment.teacherId === userId
      : target.studentId === userId;
    if (!allowed) throw new ForbiddenException('اجازه ویرایش این تمرین را ندارید.');
    if (!asTeacher && dto.score != null) {
      throw new ForbiddenException('فقط استاد می‌تواند نمره اجرا را ثبت کند.');
    }
    const updated = await this.prisma.practiceAssignmentTarget.update({
      where: { id: targetId },
      data: {
        ...(dto.progress != null ? { progress: dto.progress } : {}),
        ...(dto.score != null ? { score: dto.score, progress: dto.score } : {}),
      },
    });
    if (asTeacher && dto.score != null) {
      void this.notifications
        ?.notifyUsers({
          senderId: userId,
          userIds: [target.studentId],
          kind: 'FEEDBACK',
          title: 'بازخورد استاد',
          body: `استاد برای «${target.assignment.title}» نمره ${dto.score} ثبت کرد.`,
          url: '/dashboard',
          dedupePrefix: `feedback-score:${target.id}:${dto.score}`,
        })
        .catch(() => undefined);
    }
    return {
      id: updated.id,
      progress: updated.progress,
      score: updated.score,
    };
  }


export async function saveScores(this: StudioService, teacherId: string, dto: SaveScoresDto) {
    const ids = dto.scores.map((item) => item.targetId);
    const targets = await this.prisma.practiceAssignmentTarget.findMany({
      where: { id: { in: ids } },
      include: { assignment: { select: { teacherId: true, title: true } } },
    });
    if (targets.length !== ids.length) {
      throw new NotFoundException('یکی از تمرین‌ها یافت نشد.');
    }
    if (targets.some((item) => item.assignment.teacherId !== teacherId)) {
      throw new ForbiddenException('اجازه ثبت این نمره‌ها را ندارید.');
    }
    const scoreById = new Map(
      dto.scores.map((item) => [item.targetId, item.score]),
    );
    await this.prisma.$transaction(
      targets.map((target) => {
        const score = scoreById.get(target.id) ?? 0;
        return this.prisma.practiceAssignmentTarget.update({
          where: { id: target.id },
          data: { score, progress: score },
        });
      }),
    );
    void Promise.all(
      targets.map((target) =>
        this.notifications?.notifyUsers({
          senderId: teacherId,
          userIds: [target.studentId],
          kind: 'FEEDBACK',
          title: 'بازخورد استاد',
          body: `استاد نمره تمرین شما را ثبت کرد.`,
          url: '/dashboard',
          dedupePrefix: `feedback-score:${target.id}:${scoreById.get(target.id) ?? 0}`,
        }),
      ),
    ).catch(() => undefined);
    return {
      saved: targets.length,
      scores: dto.scores,
    };
  }


export async function practiceSeries(this: StudioService, studentId: string, range: '7d' | '30d' | '90d' = '7d') {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { userId: studentId },
      include: { course: true },
      orderBy: { joinedAt: 'asc' },
    });
    const plannedPerDay = Math.max(
      20,
      Math.round(((enrollment?.course.weeklyHours ?? 2) * 60) / 7),
    );
    const today = this.startOfDay(new Date());
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 84;
    const from = new Date(today);
    from.setDate(from.getDate() - (days - 1));

    const logs = await this.prisma.practiceLog.findMany({
      where: { userId: studentId, date: { gte: from, lte: today } },
    });
    const byDay = new Map(
      logs.map((row) => [row.date.toISOString().slice(0, 10), row.minutes]),
    );

    if (range === '90d') {
      const points = [];
      for (let w = 0; w < 12; w += 1) {
        let planned = 0;
        let done = 0;
        for (let d = 0; d < 7; d += 1) {
          const date = new Date(from);
          date.setUTCDate(from.getUTCDate() + w * 7 + d);
          const key = date.toISOString().slice(0, 10);
          planned += plannedPerDay;
          done += byDay.get(key) ?? 0;
        }
        points.push({
          label: `هفته ${w + 1}`,
          planned,
          done,
        });
      }
      return { range, points, todayMinutes: byDay.get(today.toISOString().slice(0, 10)) ?? 0 };
    }

    const points = Array.from({ length: days }, (_, i) => {
      const date = new Date(from);
      date.setUTCDate(from.getUTCDate() + i);
      const key = date.toISOString().slice(0, 10);
      return {
        label:
          range === '7d'
            ? JS_DAY_TO_WEEKDAY[date.getDay()] ?? key
            : String(i + 1),
        planned: plannedPerDay,
        done: byDay.get(key) ?? 0,
      };
    });
    return {
      range,
      points,
      todayMinutes: byDay.get(today.toISOString().slice(0, 10)) ?? 0,
    };
  }


export async function logPractice(this: StudioService, studentId: string, dto: CreatePracticeLogDto) {
    const date = dto.date
      ? this.startOfDay(new Date(dto.date))
      : this.startOfDay(new Date());
    if (Number.isNaN(date.getTime())) {
      throw new ForbiddenException('تاریخ نامعتبر است.');
    }
    const row = await this.prisma.practiceLog.upsert({
      where: { userId_date: { userId: studentId, date } },
      create: { userId: studentId, date, minutes: dto.minutes },
      update: { minutes: dto.minutes },
    });
    return {
      date: row.date.toISOString().slice(0, 10),
      minutes: row.minutes,
    };
  }


export async function pathProgress(this: StudioService, studentId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: studentId } });
    if (!user) throw new NotFoundException('هنرجو یافت نشد.');
    const currentLevel = Number(normalizeStudentLevel(user.level));
    const [assignments, series, stars] = await Promise.all([
      this.studentAssignments(studentId),
      this.practiceSeries(studentId, '7d'),
      this.studentStars(studentId),
    ]);
    const sessionBuckets: Record<
      TrackKey,
      Map<number, { scores: number[]; heldOn: string | null }>
    > = {
      technique: new Map(),
      theory: new Map(),
      solfege: new Map(),
      piece: new Map(),
    };
    let orphan = 0;
    for (const item of assignments) {
      if (!(item.score > 0)) continue;
      const key = TRACK_CATEGORIES[item.category] ?? 'technique';
      const sessionNumber =
        item.sessionNumber && item.sessionNumber > 0
          ? item.sessionNumber
          : -(++orphan);
      const bucket = sessionBuckets[key].get(sessionNumber) ?? {
        scores: [],
        heldOn: null,
      };
      bucket.scores.push(item.score);
      if (item.sessionHeldOn) bucket.heldOn = item.sessionHeldOn;
      sessionBuckets[key].set(sessionNumber, bucket);
    }
    const avg = (values: number[]) =>
      values.length === 0
        ? 0
        : Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
    const trackStats = TRACK_KEYS.map((key) => {
      const sessions = [...sessionBuckets[key].entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([sessionNumber, bucket]) => ({
          sessionNumber: sessionNumber > 0 ? sessionNumber : null,
          heldOn: bucket.heldOn,
          sessionDate: formatIsoAsJalali(bucket.heldOn),
          score: avg(bucket.scores),
        }));
      return {
        key,
        label: TRACK_LABELS[key],
        average: avg(sessions.map((item) => item.score)),
        count: sessions.length,
        sessions,
      };
    });
    const tracks = {
      technique: trackStats[0]!.average,
      theory: trackStats[1]!.average,
      solfege: trackStats[2]!.average,
      piece: trackStats[3]!.average,
    };
    const scoredAverages = trackStats
      .filter((item) => item.count > 0)
      .map((item) => item.average);
    const currentAvg = avg(scoredAverages);
    const open = assignments.filter((item) => item.progress < 100);
    const focus =
      [...open].sort((a, b) => a.progress - b.progress)[0] ?? null;
    let streak = 0;
    for (let i = series.points.length - 1; i >= 0; i -= 1) {
      const point = series.points[i];
      if ((point?.done ?? 0) > 0) {
        streak += 1;
        continue;
      }
      if (i === series.points.length - 1) continue;
      break;
    }
    const fullTracks = {
      technique: 100,
      theory: 100,
      solfege: 100,
      piece: 100,
    };
    const emptyTracks = {
      technique: 0,
      theory: 0,
      solfege: 0,
      piece: 0,
    };
    const levels = Array.from({ length: 10 }, (_, index) => {
      const level = index + 1;
      if (level < currentLevel) {
        return {
          level,
          progress: 100,
          state: 'done' as const,
          tracks: fullTracks,
        };
      }
      if (level > currentLevel) {
        return {
          level,
          progress: 0,
          state: 'locked' as const,
          tracks: emptyTracks,
        };
      }
      return {
        level,
        progress: currentAvg,
        state: 'current' as const,
        tracks,
      };
    });
    return {
      currentLevel,
      tracks,
      overallPercent: Math.round(
        ((currentLevel - 1 + currentAvg / 100) / 10) * 100,
      ),
      stars,
      todayMinutes: series.todayMinutes,
      week: series.points,
      streak,
      assignments,
      focus,
      levels,
      trackStats,
    };
  }
