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

@Injectable()
export class StudioService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(teacherId: string) {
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
    const classSlots = this.expandClasses(classes);

    return {
      profile,
      stats: {
        students: students.length,
        classes: classSlots.length,
        activeAssignments: assignments.filter((item) => item.progress < 100)
          .length,
        avgAttendance: attendanceAvg,
      },
      nextClass: this.nextClass(classSlots),
      recentAssignments: assignments.slice(0, 4),
      students: students.slice(0, 8),
      classes,
    };
  }

  async profile(teacherId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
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

  async updateProfile(teacherId: string, dto: UpdateTeacherProfileDto) {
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

  async listClasses(teacherId: string) {
    const courses = await this.prisma.course.findMany({
      where: { teacherId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: { _count: { select: { enrollments: true } } },
    });
    return courses.map((course) => this.mapClass(course));
  }

  async listStudents(teacherId: string) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { course: { teacherId }, user: { role: Role.STUDENT } },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            displayName: true,
            level: true,
            phone: true,
            avatarUrl: true,
            updatedAt: true,
          },
        },
        course: {
          select: {
            slug: true,
            title: true,
            day: true,
            days: true,
            timeShort: true,
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { joinedAt: 'asc' }],
    });

    const unique = new Map<string, (typeof enrollments)[number]>();
    for (const row of enrollments) {
      if (!unique.has(row.userId)) unique.set(row.userId, row);
    }

    const students = [...unique.values()];
    const ids = students.map((item) => item.userId);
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

  async getStudent(teacherId: string, studentId: string, term?: number) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        userId: studentId,
        course: { teacherId },
        user: { role: Role.STUDENT },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            displayName: true,
            level: true,
            phone: true,
            avatarUrl: true,
            updatedAt: true,
          },
        },
        course: {
          select: {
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
      throw new NotFoundException('این هنرجو در کلاس‌های شما نیست.');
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
    const [rates, pieces, stars, assignments, sessions] = await Promise.all([
      this.attendanceRates(teacherId, [studentId]),
      this.latestPieces(teacherId, [studentId]),
      this.starRatings(teacherId, [studentId]),
      this.listAssignments(teacherId, studentId),
      this.studentSessions(teacherId, studentId, selectedTerm),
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
      assignments,
      sessions,
    };
  }

  async updateStars(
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

  async updateLevel(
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

  async schedule(teacherId: string) {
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

  async todayRoster(teacherId: string) {
    const schedule = await this.schedule(teacherId);
    const todaySlots = schedule.days.find((item) => item.day === schedule.today)
      ?.slots ?? [];
    const studentIds = [
      ...new Set(todaySlots.flatMap((slot) => slot.studentIds)),
    ];
    const studentsById = new Map(
      schedule.students.map((item) => [item.id, item]),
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
        .map((id) => studentsById.get(id))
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

  async reorderTodayRoster(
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

  async markTodayAttendance(teacherId: string, dto: MarkTodayAttendanceDto) {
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

  async listAssignments(teacherId: string, studentId?: string) {
    const rows = await this.prisma.practiceAssignment.findMany({
      where: {
        teacherId,
        ...(studentId ? { targets: { some: { studentId } } } : {}),
      },
      include: {
        course: { select: { slug: true, title: true } },
        session: { select: { id: true, number: true, title: true } },
        targets: {
          where: studentId ? { studentId } : undefined,
          include: { student: { select: { displayName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapAssignment(row));
  }

  async createAssignment(teacherId: string, dto: CreateAssignmentDto) {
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
        targets: { include: { student: { select: { displayName: true } } } },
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
    return this.mapAssignment(created);
  }

  async createAssignments(teacherId: string, dto: CreateAssignmentsBatchDto) {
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

  async repeatPreviousAssignments(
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

  async deleteAssignment(teacherId: string, id: string) {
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

  async meetings(teacherId: string) {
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

  async saveSessionWork(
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

  async confirmSession(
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

  async upsertAttendance(teacherId: string, dto: UpsertAttendanceDto) {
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

  async studentAssignments(studentId: string) {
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

  async updateTargetProgress(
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
    return {
      id: updated.id,
      progress: updated.progress,
      score: updated.score,
    };
  }

  async saveScores(teacherId: string, dto: SaveScoresDto) {
    const ids = dto.scores.map((item) => item.targetId);
    const targets = await this.prisma.practiceAssignmentTarget.findMany({
      where: { id: { in: ids } },
      include: { assignment: { select: { teacherId: true } } },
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
    return {
      saved: targets.length,
      scores: dto.scores,
    };
  }

  async practiceSeries(studentId: string, range: '7d' | '30d' | '90d' = '7d') {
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

  async logPractice(studentId: string, dto: CreatePracticeLogDto) {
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

  async pathProgress(studentId: string) {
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

  private mapClass(course: {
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

  private mapStudent(
    user: {
      id: string;
      firstName: string;
      lastName: string;
      displayName: string;
      level: string | null;
      phone: string | null;
      avatarUrl: string | null;
      updatedAt: Date;
    },
    course: {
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
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      displayName: user.displayName,
      level: Number(normalizeStudentLevel(user.level)),
      classId: course.slug,
      classTitle: course.title,
      classDays: assigned,
      piece: pieces.get(user.id) ?? course.title,
      lastSeen: user.updatedAt.toISOString(),
      attendanceRate: rates.get(user.id) ?? 100,
      stars: stars.get(user.id) ?? 0,
      phone: user.phone,
      avatarUrl: user.avatarUrl ?? null,
    };
  }

  private mapAssignment(row: {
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
      student: { displayName: string };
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
        progress: item.progress,
        score: item.score ?? 0,
      })),
    };
  }

  private pickWorkSession<
    T extends { id: string; number: number; title: string; courseId: string },
  >(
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
  private markIsForClassDay(
    mark: { heldOn: Date | null; updatedAt: Date },
    todayKey: string,
  ) {
    const heldKey = mark.heldOn ? mark.heldOn.toISOString().slice(0, 10) : null;
    return heldKey === todayKey || tehranIsoDate(mark.updatedAt) === todayKey;
  }

  private isSameLocalDay(value: Date) {
    const now = new Date();
    return (
      value.getFullYear() === now.getFullYear() &&
      value.getMonth() === now.getMonth() &&
      value.getDate() === now.getDate()
    );
  }

  private expandClasses<T extends { day: string; days?: string[] }>(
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

  private nextClass(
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

  private weekdayToday() {
    return JS_DAY_TO_WEEKDAY[new Date().getDay()] ?? 'شنبه';
  }

  private splitTime(value: string) {
    const parts = value.split(/\s*(?:—|–|-|تا)\s*/).filter(Boolean);
    return { start: parts[0] ?? value, end: parts[1] ?? '' };
  }

  private parseHeldOn(value: string) {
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

  private startOfDay(date: Date) {
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  }

  private async studentStars(studentId: string) {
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

  private async studentSessions(
    teacherId: string,
    studentId: string,
    term = 1,
  ) {
    const [sessions, marks, homeworkRows] = await Promise.all([
      this.prisma.courseSession.findMany({
        where: {
          course: {
            teacherId,
            enrollments: { some: { userId: studentId } },
          },
        },
        include: { course: { select: { slug: true, title: true } } },
        orderBy: [{ course: { sortOrder: 'asc' } }, { number: 'asc' }],
      }),
      this.prisma.attendanceRecord.findMany({
        where: { studentId, course: { teacherId }, term },
      }),
      this.prisma.practiceAssignmentTarget.findMany({
        where: {
          studentId,
          assignment: {
            term,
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

  private async upsertSessionAssignment(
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
  }

  private async removeSessionAssignment(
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

  private inferAssignmentCategory(title: string, source: string) {
    const text = `${title} ${source}`;
    if (/هانون|hanon/i.test(text)) return 'هانون';
    if (/گام|scale/i.test(text)) return 'گام';
    if (/سلفژ|solfege/i.test(text)) return 'سلفژ';
    if (/تئوری|theory/i.test(text)) return 'تئوری';
    if (/قطعه|sonat|prelude|waltz/i.test(text)) return 'قطعه';
    return 'تکنیک';
  }

  private async requireTeacher(teacherId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: teacherId } });
    if (!user || user.role !== Role.TEACHER) {
      throw new NotFoundException('استاد یافت نشد.');
    }
    return user;
  }

  private async lastHomeworkNumber(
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

  private async syncEnrollmentCursor(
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

  private async openSessionForStudents(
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

  private async markPresentIfUnmarked(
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

  private async resolveStudentTerms(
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

  private termFromCurrent(
    currentTerm: number | null | undefined,
    requested?: number | null,
  ) {
    const current = normalizeTerm(currentTerm);
    if (requested == null) return current;
    return Math.min(normalizeTerm(requested), current);
  }

  private async resolveStudentTerm(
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

  private async termLastSessionNumber(courseId: string) {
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

  private async maybeAdvanceTerm(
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

  private async advanceIfCurrentTermComplete(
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

  private async requireTaughtCourse(teacherId: string, idOrSlug: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        teacherId,
        ...courseIdentityWhere(idOrSlug),
      },
    });
    if (!course) throw new NotFoundException('این دوره برای شما ثبت نشده است.');
    return course;
  }

  private async requireStudentOfTeacher(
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

  private async resolveTargets(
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

  private async attendanceRates(teacherId: string, studentIds: string[]) {
    const result = new Map<string, number>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.attendanceRecord.findMany({
      where: { studentId: { in: studentIds }, course: { teacherId } },
      select: { studentId: true, status: true },
    });
    const grouped = new Map<string, AttendanceStatus[]>();
    for (const row of rows) {
      const list = grouped.get(row.studentId) ?? [];
      list.push(row.status);
      grouped.set(row.studentId, list);
    }
    for (const studentId of studentIds) {
      const list = grouped.get(studentId) ?? [];
      if (list.length === 0) {
        result.set(studentId, 100);
        continue;
      }
      const present = list.filter((status) => classWasHeld(status)).length;
      result.set(studentId, Math.round((present / list.length) * 100));
    }
    return result;
  }

  private async starRatings(teacherId: string, studentIds: string[]) {
    const result = new Map<string, number>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.studentStarRating.findMany({
      where: { teacherId, studentId: { in: studentIds } },
      select: { studentId: true, stars: true },
    });
    for (const row of rows) result.set(row.studentId, row.stars);
    return result;
  }

  private async latestPieces(teacherId: string, studentIds: string[]) {
    const result = new Map<string, string>();
    if (studentIds.length === 0) return result;
    const rows = await this.prisma.practiceAssignmentTarget.findMany({
      where: {
        studentId: { in: studentIds },
        assignment: { teacherId, category: 'قطعه' },
      },
      select: {
        studentId: true,
        assignment: { select: { title: true, createdAt: true } },
      },
      orderBy: { assignment: { createdAt: 'desc' } },
    });
    for (const row of rows) {
      if (!result.has(row.studentId)) {
        result.set(row.studentId, row.assignment.title);
      }
    }
    return result;
  }

}
