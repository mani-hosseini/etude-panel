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



export async function overview(this: StudioService, teacherId: string) {
    const [profile, classes, students, assignments] = await Promise.all([
      this.profile(teacherId),
      this.listClasses(teacherId),
      this.listStudents(teacherId),
      this.listAssignments(teacherId),
    ]);
    const attendanceAvg =
      students.length === 0
        ? 100
        : Math.round(
            students.reduce((sum, item) => sum + item.attendanceRate, 0) /
              students.length,
          );
    const uniqueStudents = new Set(students.map((item) => item.id)).size;
    const classSlots = this.expandClasses(classes);

    return {
      profile,
      stats: {
        students: uniqueStudents,
        classes: classSlots.length,
        activeAssignments: assignments.filter((item) => item.progress < 100)
          .length,
        avgAttendance: attendanceAvg,
      },
      nextClass: this.nextClass(classSlots),
      recentAssignments: assignments.slice(0, 4),
      students,
      classes,
    };
  }


export async function profile(this: StudioService, teacherId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        firstNameEn: true,
        lastNameEn: true,
        displayName: true,
        role: true,
        title: true,
        instrument: true,
        room: true,
        bio: true,
        phone: true,
        createdAt: true,
      },
    });
    if (!user || user.role !== Role.TEACHER) {
      throw new NotFoundException('استاد یافت نشد.');
    }
    const studentCount = await this.prisma.enrollment.count({
      where: { course: { teacherId } },
    });
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      firstNameEn: user.firstNameEn,
      lastNameEn: user.lastNameEn,
      displayName: user.displayName,
      title: user.title ?? 'استاد',
      instrument: user.instrument,
      room: user.room,
      bio: user.bio,
      phone: user.phone,
      since: user.createdAt.toISOString(),
      studentCount,
    };
  }


export async function updateProfile(this: StudioService, teacherId: string, dto: UpdateTeacherProfileDto) {
    await this.requireTeacher(teacherId);
    await this.prisma.user.update({
      where: { id: teacherId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() || null } : {}),
        ...(dto.instrument !== undefined
          ? { instrument: dto.instrument.trim() || null }
          : {}),
        ...(dto.room !== undefined ? { room: dto.room.trim() || null } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
      },
    });
    return this.profile(teacherId);
  }


export async function listClasses(this: StudioService, teacherId: string) {
    const courses = await this.prisma.course.findMany({
      where: { teacherId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: { _count: { select: { enrollments: true } } },
    });
    return courses.map((course) => this.mapClass(course));
  }


export async function listStudents(this: StudioService, teacherId: string) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { course: { teacherId }, user: { role: Role.STUDENT } },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            firstNameEn: true,
            lastNameEn: true,
            displayName: true,
            level: true,
            phone: true,
            avatarUrl: true,
            updatedAt: true,
          },
        },
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            day: true,
            days: true,
            timeShort: true,
          },
        },
      },
      orderBy: [
        { course: { sortOrder: 'asc' } },
        { course: { title: 'asc' } },
        { sortOrder: 'asc' },
        { joinedAt: 'asc' },
      ],
    });

    const students = enrollments;
    const ids = [...new Set(students.map((item) => item.userId))];
    const [rates, pieces, stars] = await Promise.all([
      this.attendanceRates(teacherId, ids),
      this.latestPieces(teacherId, ids),
      this.starRatings(teacherId, ids),
    ]);

    return students.map((row) =>
      this.mapStudent(
        row.user,
        row.course,
        rates,
        pieces,
        stars,
        row.classDays,
      ),
    );
  }


export async function getStudent(this: StudioService, 
    teacherId: string,
    studentId: string,
    term?: number,
    courseSlug?: string,
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        userId: studentId,
        user: { role: Role.STUDENT },
        course: {
          teacherId,
          ...(courseSlug ? courseIdentityWhere(courseSlug) : {}),
        },
      },
      orderBy: [{ course: { sortOrder: 'asc' } }, { joinedAt: 'asc' }],
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            firstNameEn: true,
            lastNameEn: true,
            displayName: true,
            level: true,
            phone: true,
            avatarUrl: true,
            updatedAt: true,
          },
        },
        course: {
          select: {
            id: true,
            slug: true,
            title: true,
            day: true,
            days: true,
            timeShort: true,
            sessionsTotal: true,
          },
        },
      },
    });
    if (!enrollment) {
      throw new NotFoundException(
        courseSlug
          ? 'این هنرجو در این دوره نیست.'
          : 'این هنرجو در کلاس‌های شما نیست.',
      );
    }
    await this.advanceIfCurrentTermComplete(
      studentId,
      enrollment.courseId,
      normalizeTerm(enrollment.currentTerm),
    );
    const latest = await this.prisma.enrollment.findUnique({
      where: { id: enrollment.id },
      select: { currentTerm: true },
    });
    const currentTerm = normalizeTerm(
      latest?.currentTerm ?? enrollment.currentTerm,
    );
    const selectedTerm = Math.min(normalizeTerm(term ?? currentTerm), currentTerm);
    const [rates, pieces, stars, assignments, sessions, memberships] =
      await Promise.all([
        this.attendanceRates(teacherId, [studentId]),
        this.latestPieces(teacherId, [studentId]),
        this.starRatings(teacherId, [studentId]),
        this.listAssignments(teacherId, studentId, enrollment.courseId),
        this.studentSessions(
          teacherId,
          studentId,
          selectedTerm,
          enrollment.courseId,
        ),
        this.prisma.enrollment.findMany({
          where: {
            userId: studentId,
            course: { teacherId },
            user: { role: Role.STUDENT },
          },
          orderBy: [
            { course: { sortOrder: 'asc' } },
            { course: { title: 'asc' } },
          ],
          select: {
            currentTerm: true,
            course: { select: { slug: true, title: true } },
          },
        }),
      ]);
    return {
      ...this.mapStudent(
        enrollment.user,
        enrollment.course,
        rates,
        pieces,
        stars,
        enrollment.classDays,
      ),
      currentTerm,
      selectedTerm,
      termCount: currentTerm,
      sessionsTotal: enrollment.course.sessionsTotal,
      courses: memberships.map((row) => ({
        id: row.course.slug,
        title: row.course.title,
        currentTerm: normalizeTerm(row.currentTerm),
      })),
      assignments,
      sessions,
    };
  }


export async function updateStars(this: StudioService, 
    teacherId: string,
    studentId: string,
    dto: UpdateStudentStarsDto,
  ) {
    await this.requireStudentOfTeacher(teacherId, studentId);
    const row = await this.prisma.studentStarRating.upsert({
      where: { teacherId_studentId: { teacherId, studentId } },
      create: { teacherId, studentId, stars: dto.stars },
      update: { stars: dto.stars },
    });
    return { studentId, stars: row.stars };
  }


export async function updateLevel(this: StudioService, 
    teacherId: string,
    studentId: string,
    dto: UpdateStudentLevelDto,
  ) {
    await this.requireStudentOfTeacher(teacherId, studentId);
    const level = normalizeStudentLevel(String(dto.level));
    await this.prisma.user.update({
      where: { id: studentId },
      data: { level },
    });
    return { studentId, level: Number(level) };
  }


export function mapClass(this: StudioService, course: {
    id: string;
    slug: string;
    title: string;
    day: string;
    days?: string[];
    timeShort: string;
    room: string;
    focus: string;
    _count?: { enrollments: number };
  }) {
    const time = this.splitTime(course.timeShort);
    const days = normalizeDays(course.days, course.day);
    return {
      id: course.slug,
      uuid: course.id,
      title: course.title,
      day: joinDays(days, course.day),
      days,
      start: time.start,
      end: time.end,
      room: course.room,
      focus: course.focus,
      studentCount: course._count?.enrollments ?? 0,
    };
  }


export function mapStudent(this: StudioService, 
    user: {
      id: string;
      firstName: string;
      lastName: string;
      firstNameEn?: string | null;
      lastNameEn?: string | null;
      displayName: string;
      level: string | null;
      phone: string | null;
      avatarUrl: string | null;
      updatedAt: Date;
    },
    course: {
      id: string;
      slug: string;
      title: string;
      day: string;
      days?: string[];
      timeShort: string;
    },
    rates: Map<string, number>,
    pieces: Map<string, string>,
    stars: Map<string, number>,
    classDays?: string[] | null,
  ) {
    const assigned = assignedDays(classDays, course.days, course.day);
    const courseKey = `${user.id}:${course.id}`;
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      firstNameEn: user.firstNameEn ?? null,
      lastNameEn: user.lastNameEn ?? null,
      displayName: user.displayName,
      level: Number(normalizeStudentLevel(user.level)),
      classId: course.slug,
      classTitle: course.title,
      classDays: assigned,
      piece: pieces.get(courseKey) ?? course.title,
      lastSeen: user.updatedAt.toISOString(),
      attendanceRate: rates.get(courseKey) ?? 100,
      stars: stars.get(user.id) ?? 0,
      phone: user.phone,
      avatarUrl: user.avatarUrl ?? null,
    };
  }


export async function requireTeacher(this: StudioService, teacherId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: teacherId } });
    if (!user || user.role !== Role.TEACHER) {
      throw new NotFoundException('استاد یافت نشد.');
    }
    return user;
  }


export async function requireStudentOfTeacher(this: StudioService, 
    teacherId: string,
    studentId: string,
    courseId?: string,
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        userId: studentId,
        ...(courseId ? { courseId } : { course: { teacherId } }),
      },
    });
    if (!enrollment) {
      throw new ForbiddenException('این هنرجو در کلاس‌های شما نیست.');
    }
    return enrollment;
  }


export async function attendanceRates(this: StudioService, teacherId: string, studentIds: string[]) {
    const result = new Map<string, number>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.attendanceRecord.findMany({
      where: { studentId: { in: studentIds }, course: { teacherId } },
      select: { studentId: true, courseId: true, status: true },
    });
    const grouped = new Map<string, AttendanceStatus[]>();
    for (const row of rows) {
      const key = `${row.studentId}:${row.courseId}`;
      const list = grouped.get(key) ?? [];
      list.push(row.status);
      grouped.set(key, list);
    }
    for (const [key, list] of grouped) {
      if (list.length === 0) {
        result.set(key, 100);
        continue;
      }
      const present = list.filter((status) => classWasHeld(status)).length;
      result.set(key, Math.round((present / list.length) * 100));
    }
    return result;
  }


export async function starRatings(this: StudioService, teacherId: string, studentIds: string[]) {
    const result = new Map<string, number>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.studentStarRating.findMany({
      where: { teacherId, studentId: { in: studentIds } },
      select: { studentId: true, stars: true },
    });
    for (const row of rows) result.set(row.studentId, row.stars);
    return result;
  }


export async function latestPieces(this: StudioService, teacherId: string, studentIds: string[]) {
    const result = new Map<string, string>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: {
        studentId: { in: studentIds },
        assignment: { teacherId, category: 'قطعه' },
      },
      select: {
        studentId: true,
        assignment: { select: { title: true, createdAt: true, courseId: true } },
      },
      orderBy: { assignment: { createdAt: 'desc' } },
    });
    for (const row of rows) {
      if (!row.assignment.courseId) continue;
      const key = `${row.studentId}:${row.assignment.courseId}`;
      if (!result.has(key)) {
        result.set(key, row.assignment.title);
      }
    }
    return result;
  }


export async function studentStars(this: StudioService, studentId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { userId: studentId, course: { isActive: true } },
      include: { course: { select: { teacherId: true } } },
      orderBy: { joinedAt: 'asc' },
    });
    if (enrollment?.course.teacherId) {
      const row = await this.prisma.studentStarRating.findUnique({
        where: {
          teacherId_studentId: {
            teacherId: enrollment.course.teacherId,
            studentId,
          },
        },
      });
      return row?.stars ?? 0;
    }
    const rows = await this.prisma.studentStarRating.findMany({
      where: { studentId },
    });
    return rows.reduce((max, row) => Math.max(max, row.stars), 0);
  }
