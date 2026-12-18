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



export async function getProfile(this: CatalogService, userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        firstNameEn: true,
        lastNameEn: true,
        displayName: true,
        studentCode: true,
        level: true,
        avatarUrl: true,
        phone: true,
        nationalId: true,
        address: true,
        achievements: {
          include: { achievement: true },
          orderBy: { earnedAt: 'asc' },
        },
        enrollments: { include: { course: true } },
      },
    });

    const courseIds = user.enrollments.map((e) => e.courseId);
    const [homeworkByCourse, nextSessions, attendanceRate] = await Promise.all([
      this.lastHomeworkByCourse(userId, courseIds),
      this.nextSessionTimesByCourse(courseIds),
      this.studentAttendanceRate(userId),
    ]);
    const courses = await Promise.all(
      user.enrollments.map((e) =>
        this.mapCourseWithProgress(
          e.course,
          e.classDays,
          homeworkByCourse.get(e.courseId) ?? 0,
          nextSessions.get(e.courseId) ?? null,
        ),
      ),
    );
    const primary = courses.find((c) => c.status === 'active') ?? courses[0];
    const sessionsDone = courses.reduce((sum, c) => sum + c.sessionsDone, 0);

    return {
      student: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        firstNameEn: user.firstNameEn ?? null,
        lastNameEn: user.lastNameEn ?? null,
        displayName: user.displayName,
        studentCode: user.studentCode,
        level: normalizeStudentLevel(user.level),
        avatarUrl: user.avatarUrl,
        phone: user.phone,
        nationalId: user.nationalId,
        address: user.address,
        programTitle: primary?.title ?? 'هنرجوی اتود',
        attendanceRate: toPersianDigits(`${attendanceRate}٪`),
        totalHours: toPersianDigits(sessionsDone),
        activeCoursesCount: toPersianDigits(
          courses.filter((c) => c.status === 'active').length,
        ),
        stars: await this.studentStars(
          userId,
          user.enrollments.find((item) => item.course.slug === primary?.id)
            ?.course.teacherId,
        ),
      },
      courses,
      primaryCourse: primary
        ? {
            teacher: primary.teacher,
            timeShort: primary.timeShort,
            certificateReady: primary.certificateReady,
          }
        : null,
      achievements: user.achievements.map((item) => ({
        id: item.achievement.code,
        title: item.achievement.title,
        desc: item.achievement.description,
      })),
    };
  }


export async function updateProfile(this: CatalogService, userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    const firstName = dto.firstName
      ? normalizeName(dto.firstName)
      : existing.firstName;
    const lastName = dto.lastName
      ? normalizeName(dto.lastName)
      : existing.lastName;

    if (dto.firstName || dto.lastName) {
      const duplicate = await this.prisma.user.findFirst({
        where: {
          firstName,
          lastName,
          NOT: { id: userId },
        },
      });
      if (duplicate) {
        throw new ConflictException(
          'کاربر دیگری با این نام و نام خانوادگی وجود دارد.',
        );
      }
    }

    const passwordData = dto.password
      ? {
          passwordHash: await argon2.hash(dto.password),
          passwordPlain: dto.password,
        }
      : {};

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.firstName || dto.lastName
          ? {
              firstName,
              lastName,
              displayName: `${firstName} ${lastName}`,
            }
          : {}),
        ...(dto.phone !== undefined
          ? { phone: dto.phone.trim() || null }
          : {}),
        ...(dto.nationalId !== undefined
          ? { nationalId: dto.nationalId.trim() || null }
          : {}),
        ...(dto.address !== undefined
          ? { address: dto.address.trim() || null }
          : {}),
        ...passwordData,
      },
    });

    if (dto.password) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return this.getProfile(userId);
  }


export async function getCertificate(this: CatalogService, userId: string, courseId?: string) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findPrimaryCourse(userId);
    return {
      courseId: course.slug,
      ready: course.certificateReady,
      downloadUrl: course.certificateReady
        ? `/api/v1/courses/${course.slug}/certificate/download`
        : null,
    };
  }


  /** Updates avatar and returns previous path (if any). */
export async function setAvatarUrl(this: CatalogService, userId: string, avatarUrl: string | null) {
    const existing = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });
    return existing.avatarUrl;
  }


export async function downloadCertificate(this: CatalogService, userId: string, courseId: string) {
    const course = await this.findEnrolledCourse(userId, courseId);
    if (!course.certificateReady) {
      throw new ForbiddenException('مدرک این دوره هنوز آماده نیست.');
    }
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>گواهی ${course.title}</title>
  <style>
    body { font-family: Tahoma, sans-serif; background: #f3f5f9; margin: 0; padding: 40px; }
    .card { max-width: 720px; margin: 0 auto; background: #fff; border: 8px solid #0047ff; padding: 48px; text-align: center; }
    h1 { color: #0b1a3d; margin: 0 0 8px; }
    p { color: #334155; line-height: 2; }
    .name { font-size: 28px; color: #0047ff; font-weight: 700; }
  </style>
</head>
<body>
  <div class="card">
    <p>آکادمی تخصصی پیانو اتود</p>
    <h1>گواهی پایان دوره</h1>
    <p>این مدرک تأیید می‌کند که</p>
    <p class="name">${user.displayName}</p>
    <p>دورهٔ «${course.title}» را با موفقیت به پایان رسانده است.</p>
    <p>${course.teacher} · ${course.instrument}</p>
  </div>
</body>
</html>`;
    const buffer = Buffer.from(html, 'utf8');
    const filename = `etude-certificate-${course.slug}.html`;
    return new StreamableFile(buffer, {
      type: 'text/html; charset=utf-8',
      length: buffer.length,
      disposition: `attachment; filename="${filename}"`,
    });
  }


export async function updateSessionProgress(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    lastSlideIndex: number,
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

    const slideCount = await this.prisma.slide.count({
      where: { sessionId: session.id },
    });
    const clamped = Math.max(
      0,
      Math.min(lastSlideIndex, Math.max(slideCount - 1, 0)),
    );
    const existing = await this.prisma.sessionProgress.findUnique({
      where: {
        userId_sessionId: { userId, sessionId: session.id },
      },
    });
    const farthest = Math.max(existing?.lastSlideIndex ?? 0, clamped);
    const completed =
      existing?.completedAt ??
      (slideCount > 0 && farthest >= slideCount - 1 ? new Date() : null);

    const progress = await this.prisma.sessionProgress.upsert({
      where: {
        userId_sessionId: { userId, sessionId: session.id },
      },
      create: {
        userId,
        sessionId: session.id,
        lastSlideIndex: farthest,
        completedAt: completed,
      },
      update: {
        lastSlideIndex: farthest,
        ...(completed ? { completedAt: completed } : {}),
      },
    });

    return {
      sessionId: String(session.number),
      lastSlideIndex: progress.lastSlideIndex,
      slideCount,
      progressPercent: slideProgressPercent(
        progress.lastSlideIndex,
        slideCount,
        progress.completedAt,
      ),
      completedAt: progress.completedAt,
    };
  }


export async function getSessionProgress(this: CatalogService, 
    userId: string,
    idOrNumber: string,
    courseId?: string,
    _term?: number,
  ) {
    const course = courseId
      ? await this.findEnrolledCourse(userId, courseId)
      : await this.findCourseForSession(userId, idOrNumber);
    const session = await this.findSession(course.id, idOrNumber);
    const slideCount = await this.prisma.slide.count({
      where: { sessionId: session.id },
    });
    const row = await this.prisma.sessionProgress.findUnique({
      where: {
        userId_sessionId: { userId, sessionId: session.id },
      },
    });
    const lastSlideIndex = row?.lastSlideIndex ?? 0;
    return {
      sessionId: String(session.number),
      lastSlideIndex,
      slideCount,
      progressPercent: row
        ? slideProgressPercent(lastSlideIndex, slideCount, row.completedAt)
        : 0,
      completedAt: row?.completedAt ?? null,
    };
  }
