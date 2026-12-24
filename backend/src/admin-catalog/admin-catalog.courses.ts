import { recordingPrefix } from '../uploads/recording-key';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  LessonStatus,
  LessonType,
  Prisma,
  Role,
  SessionStatus,
  SlideKind,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import { sanitizeUploadOriginalName } from '../uploads/original-filename';
import {
  formatTimeRange,
  normalizeClock,
} from '../common/utils/session-time';
import { joinDays, normalizeDays } from '../common/utils/weekdays';
import {
  courseIdentityWhere,
  isEnglishSlug,
  uniqueSlug,
} from '../common/utils/slug';
import {
  buildPaginationMeta,
} from '../common/dto/pagination-query.dto';
import {
  AdminListCoursesQueryDto,
  CreateSessionDto,
  CreateSlideDto,
  ReorderAttachmentsDto,
  ReorderExercisesDto,
  ReorderSlidesDto,
  UpdateAttachmentDto,
  UpdateExerciseDto,
  UpsertCourseDto,
  UpsertPracticeTipDto,
  UpsertScheduleDto,
  UpsertSessionDto,
  UpsertSlideDto,
} from './dto/admin-catalog.dto';
import type { AdminCatalogService } from './admin-catalog.service';

function isVarcharOverflow(error: unknown) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2000' || error.code === 'P2020')
  ) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return /too long|value too long|varchar/i.test(message);
}



export async function listCourses(this: AdminCatalogService, query: AdminListCoursesQueryDto) {
    const where: Prisma.CourseWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(typeof query.isActive === 'boolean'
        ? { isActive: query.isActive }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { teacher: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.course.count({ where }),
      this.prisma.course.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          _count: {
            select: { sessions: true, enrollments: true, lessons: true },
          },
        },
      }),
    ]);

    return {
      data: {
        courses: rows.map((course) => this.mapCourse(course)),
      },
      meta: buildPaginationMeta(total, query.page, query.limit),
    };
  }


export async function getCourse(this: AdminCatalogService, idOrSlug: string) {
    const course = await this.prisma.course.findFirst({
      where: courseIdentityWhere(idOrSlug),
      include: {
        _count: {
          select: { sessions: true, enrollments: true, lessons: true },
        },
        sessions: {
          orderBy: { number: 'asc' },
          include: {
            _count: { select: { slides: true, attachments: true, exercises: true } },
          },
        },
        enrollments: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                firstNameEn: true,
                lastNameEn: true,
                displayName: true,
                studentCode: true,
                nationalId: true,
                phone: true,
                level: true,
                isActive: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: [{ sortOrder: 'asc' }, { joinedAt: 'asc' }],
        },
      },
    });
    if (!course) throw new NotFoundException('دوره یافت نشد.');
    return {
      ...this.mapCourse(course),
      sessions: course.sessions.map((s) => this.mapSession(s)),
      enrollments: course.enrollments.map((item) => ({
        id: item.id,
        joinedAt: item.joinedAt,
        currentSessionNumber: item.currentSessionNumber,
        classDays: item.classDays ?? [],
        user: item.user,
      })),
    };
  }


export async function createCourse(this: AdminCatalogService, dto: UpsertCourseDto) {
    const title = dto.title.trim();
    const slug = await uniqueSlug(
      dto.slug?.trim() || title,
      async (value) =>
        Boolean(await this.prisma.course.findUnique({ where: { slug: value } })),
      `course-${Date.now().toString(36)}`,
    );

    const instructor = dto.teacherId
      ? await this.requireTeacher(dto.teacherId)
      : null;
    const days = this.resolveCourseDays(dto);

    const course = await this.prisma.course.create({
      data: {
        slug,
        title,
        subtitle: dto.subtitle,
        instrument: dto.instrument,
        teacher: instructor?.displayName ?? dto.teacher,
        teacherShort: instructor?.lastName ?? dto.teacherShort,
        day: joinDays(days),
        days,
        time: dto.time,
        timeShort: dto.timeShort,
        duration: dto.duration,
        room: dto.room,
        level: dto.level,
        focus: dto.focus,
        sessionsTotal: dto.sessionsTotal,
        weeklyHours: dto.weeklyHours ?? 2,
        status: dto.status ?? CourseStatus.ACTIVE,
        certificateReady: dto.certificateReady ?? false,
        accessNote: dto.accessNote,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
        ...(instructor ? { teacherId: instructor.id } : {}),
      },
      include: {
        _count: {
          select: { sessions: true, enrollments: true, lessons: true },
        },
      },
    });

    const sessionCreates = Array.from(
      { length: dto.sessionsTotal },
      (_, i) => ({
        courseId: course.id,
        number: i + 1,
        title: '',
        summary: 'محتوای این جلسه پس از برگزاری کلاس فعال می‌شود.',
        topics: [] as string[],
        status: SessionStatus.LOCKED,
        durationLabel: dto.duration,
        dateLabel: 'قفل',
      }),
    );
    if (sessionCreates.length > 0) {
      await this.prisma.courseSession.createMany({ data: sessionCreates });
    }

    return this.getCourse(course.id);
  }


export async function updateCourse(this: AdminCatalogService, id: string, dto: UpsertCourseDto) {
    const existing = await this.ensureCourse(id);
    const instructor =
      dto.teacherId !== undefined
        ? dto.teacherId
          ? await this.requireTeacher(dto.teacherId)
          : null
        : undefined;
    const slugSource = dto.slug?.trim() || dto.title.trim() || existing.title;
    const shouldRefreshSlug =
      Boolean(dto.slug?.trim()) || !isEnglishSlug(existing.slug);
    const nextSlug = shouldRefreshSlug
      ? await uniqueSlug(
          slugSource,
          async (value) =>
            Boolean(
              await this.prisma.course.findFirst({
                where: { slug: value, NOT: { id } },
              }),
            ),
        )
      : undefined;

    const days = this.resolveCourseDays(dto);
    const label = joinDays(days);
    const data: Prisma.CourseUpdateInput = {
      ...(nextSlug ? { slug: nextSlug } : {}),
      title: dto.title.trim(),
      subtitle: dto.subtitle,
      instrument: dto.instrument,
      teacher: instructor?.displayName ?? dto.teacher,
      teacherShort: instructor?.lastName ?? dto.teacherShort,
      day: label,
      days,
      time: dto.time,
      timeShort: dto.timeShort,
      duration: dto.duration,
      room: dto.room,
      level: dto.level,
      focus: dto.focus,
      sessionsTotal: dto.sessionsTotal,
      ...(dto.weeklyHours !== undefined
        ? { weeklyHours: dto.weeklyHours }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.certificateReady !== undefined
        ? { certificateReady: dto.certificateReady }
        : {}),
      ...(dto.accessNote !== undefined ? { accessNote: dto.accessNote } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      ...(instructor !== undefined
        ? { teacherId: instructor?.id ?? null }
        : {}),
    };

    try {
      await this.prisma.course.update({ where: { id }, data });
    } catch (error) {
      if (!isVarcharOverflow(error)) throw error;
      const { day: _day, ...withoutDay } = data;
      await this.prisma.course.update({ where: { id }, data: withoutDay });
    }

    await this.syncEnrollmentDays(id, days);

    return this.getCourse(id);
  }


export async function deleteCourse(this: AdminCatalogService, id: string) {
    await this.ensureCourse(id);
    await this.prisma.$transaction([
      this.prisma.course.delete({ where: { id } }),
      this.prisma.storedFile.deleteMany({
        where: { key: { startsWith: recordingPrefix(id) } },
      }),
    ]);
    return { deleted: true };
  }


export async function listSessions(this: AdminCatalogService, courseId: string) {
    await this.ensureCourse(courseId);
    const sessions = await this.prisma.courseSession.findMany({
      where: { courseId },
      orderBy: { number: 'asc' },
      include: {
            _count: { select: { slides: true, attachments: true, exercises: true } },
          },
    });
    return { sessions: sessions.map((s) => this.mapSession(s)) };
  }


export async function createSession(this: AdminCatalogService, courseId: string, dto: CreateSessionDto) {
    await this.ensureCourse(courseId);
    try {
      const session = await this.prisma.courseSession.create({
        data: {
          courseId,
          number: dto.number,
          title: dto.title ?? '',
          summary:
            dto.summary ??
            'محتوای این جلسه پس از برگزاری کلاس فعال می‌شود.',
          topics: dto.topics ?? [],
          status: dto.status ?? SessionStatus.LOCKED,
          durationLabel: dto.durationLabel ?? '۹۰ دقیقه',
          dateLabel: dto.dateLabel ?? 'قفل',
          timeStart: normalizeClock(dto.timeStart),
          timeEnd: normalizeClock(dto.timeEnd),
        },
        include: {
            _count: { select: { slides: true, attachments: true, exercises: true } },
          },
      });
      await this.syncSessionsTotal(courseId);
      await this.syncScheduleFromSessions(courseId);
      return this.mapSession(session);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('شماره جلسه در این دوره تکراری است.');
      }
      throw error;
    }
  }


export async function updateSession(this: AdminCatalogService, id: string, dto: UpsertSessionDto) {
    const existing = await this.prisma.courseSession.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('جلسه یافت نشد.');

    try {
      const session = await this.prisma.courseSession.update({
        where: { id },
        data: {
          ...(dto.number !== undefined ? { number: dto.number } : {}),
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
          ...(dto.topics !== undefined ? { topics: dto.topics } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.durationLabel !== undefined
            ? { durationLabel: dto.durationLabel }
            : {}),
          ...(dto.dateLabel !== undefined ? { dateLabel: dto.dateLabel } : {}),
          ...(dto.timeStart !== undefined
            ? { timeStart: normalizeClock(dto.timeStart) }
            : {}),
          ...(dto.timeEnd !== undefined
            ? { timeEnd: normalizeClock(dto.timeEnd) }
            : {}),
        },
        include: {
            _count: { select: { slides: true, attachments: true, exercises: true } },
          },
      });

      await this.syncScheduleFromSessions(existing.courseId);

      return this.mapSession(session);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('شماره جلسه در این دوره تکراری است.');
      }
      throw error;
    }
  }


export async function deleteSession(this: AdminCatalogService, id: string) {
    const existing = await this.prisma.courseSession.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('جلسه یافت نشد.');
    await this.prisma.$transaction([
      this.prisma.courseSession.delete({ where: { id } }),
      this.prisma.storedFile.deleteMany({
        where: { key: { startsWith: recordingPrefix(existing.courseId, id) } },
      }),
    ]);
    await this.syncSessionsTotal(existing.courseId);
    return { deleted: true };
  }


export async function syncSessionsTotal(this: AdminCatalogService, courseId: string) {
    const count = await this.prisma.courseSession.count({ where: { courseId } });
    await this.prisma.course.update({
      where: { id: courseId },
      data: { sessionsTotal: count },
    });
  }


  /**
   * Keep ScheduleLesson statuses in sync with CourseSession unlock state:
   * AVAILABLE → DONE, first after last available → NEXT, rest PLANNED.
   */
export async function syncScheduleFromSessions(this: AdminCatalogService, courseId: string) {
    const [course, sessions] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: courseId } }),
      this.prisma.courseSession.findMany({
        where: { courseId },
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
    ]);
    if (!course || sessions.length === 0) return;

    let lastAvailableNumber = 0;
    for (const session of sessions) {
      if (session.status === SessionStatus.AVAILABLE) {
        lastAvailableNumber = Math.max(lastAvailableNumber, session.number);
      }
    }

    const lessons = await this.prisma.scheduleLesson.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
    });

    for (let i = 0; i < lessons.length; i += 1) {
      const lesson = lessons[i];
      const linked = lesson.sessionId
        ? sessions.find((s) => s.id === lesson.sessionId)
        : sessions[i];
      const number = linked?.number ?? i + 1;

      let status: LessonStatus = LessonStatus.PLANNED;
      if (number <= lastAvailableNumber) {
        status = LessonStatus.DONE;
      } else if (number === lastAvailableNumber + 1) {
        status = LessonStatus.NEXT;
      }

      const time = formatTimeRange(
        linked?.timeStart,
        linked?.timeEnd,
        course.time,
      );
      const dateLabel =
        linked?.dateLabel &&
        linked.dateLabel !== 'قفل' &&
        linked.dateLabel !== '—'
          ? linked.dateLabel
          : lesson.dateLabel;

      await this.prisma.scheduleLesson.update({
        where: { id: lesson.id },
        data: {
          status,
          time,
          dateLabel,
        },
      });
    }
  }


export async function requireTeacher(this: AdminCatalogService, id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== Role.TEACHER) {
      throw new NotFoundException('استاد یافت نشد.');
    }
    return user;
  }


export async function ensureCourse(this: AdminCatalogService, id: string) {
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException('دوره یافت نشد.');
    return course;
  }


export async function ensureSession(this: AdminCatalogService, id: string) {
    const session = await this.prisma.courseSession.findUnique({
      where: { id },
    });
    if (!session) throw new NotFoundException('جلسه یافت نشد.');
    return session;
  }


export function resolveCourseDays(this: AdminCatalogService, dto: UpsertCourseDto): string[] {
    const days = normalizeDays(dto.days, dto.day);
    if (days.length === 0) {
      throw new BadRequestException('حداقل یک روز برگزاری انتخاب کنید.');
    }
    return days;
  }


export async function syncEnrollmentDays(this: AdminCatalogService, courseId: string, days: string[]) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { courseId },
      select: { id: true, classDays: true },
    });
    await Promise.all(
      enrollments.map((item) => {
        const kept = (item.classDays ?? []).filter((day) => days.includes(day));
        const classDays = kept.length > 0 ? kept : days;
        if (
          classDays.length === item.classDays.length &&
          classDays.every((day, index) => day === item.classDays[index])
        ) {
          return Promise.resolve();
        }
        return this.prisma.enrollment.update({
          where: { id: item.id },
          data: { classDays },
        });
      }),
    );
  }


export function mapCourse(this: AdminCatalogService, 
    course: Prisma.CourseGetPayload<{
      include: {
        _count: {
          select: { sessions: true; enrollments: true; lessons: true };
        };
      };
    }>,
  ) {
    return {
      id: course.id,
      slug: course.slug,
      title: course.title,
      subtitle: course.subtitle,
      instrument: course.instrument,
      teacher: course.teacher,
      teacherShort: course.teacherShort,
      day: course.day,
      days: course.days ?? [],
      time: course.time,
      timeShort: course.timeShort,
      duration: course.duration,
      room: course.room,
      level: course.level,
      focus: course.focus,
      sessionsTotal: course.sessionsTotal,
      weeklyHours: course.weeklyHours,
      status: course.status,
      certificateReady: course.certificateReady,
      accessNote: course.accessNote,
      isActive: course.isActive,
      sortOrder: course.sortOrder,
      teacherId: course.teacherId ?? null,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
      sessionsCount: course._count.sessions,
      enrollmentsCount: course._count.enrollments,
      scheduleCount: course._count.lessons,
    };
  }


export function mapSession(this: AdminCatalogService, 
    session: Prisma.CourseSessionGetPayload<{
      include: {
        _count: { select: { slides: true; attachments: true; exercises: true } };
      };
    }>,
  ) {
    return {
      id: session.id,
      courseId: session.courseId,
      number: session.number,
      title: session.title,
      summary: session.summary,
      topics: session.topics,
      status: session.status,
      durationLabel: session.durationLabel,
      dateLabel: session.dateLabel,
      timeStart: session.timeStart,
      timeEnd: session.timeEnd,
      timeLabel: formatTimeRange(session.timeStart, session.timeEnd),
      slideCount: session._count.slides,
      attachmentCount: session._count.attachments,
      exerciseCount: session._count.exercises,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }
