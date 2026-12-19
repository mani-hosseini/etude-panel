import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationKind, Role } from '@prisma/client';
import {
  JALALI_WEEKDAYS,
  tehranDateTime,
  tehranIsoDate,
} from '../calendar/calendar.engine';
import { normalizeDays } from '../common/utils/weekdays';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsScheduler {
  private readonly logger = new Logger(NotificationsScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('* * * * *')
  async flushScheduled() {
    try {
      if (!(await this.notifications.schedulerEnabled())) return;
      await this.notifications.dispatchDueCampaigns();
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'scheduled dispatch failed',
      );
    }
  }

  @Cron('0 8 * * *', { timeZone: 'Asia/Tehran' })
  async classReminders() {
    if (!(await this.notifications.schedulerEnabled())) return;
    const now = new Date();
    const today = JALALI_WEEKDAYS[tehranDateTime(now).weekday];
    const dateKey = tehranIsoDate(now);
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        user: { isActive: true, role: Role.STUDENT },
        course: { isActive: true },
      },
      select: {
        userId: true,
        classDays: true,
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            days: true,
            day: true,
            time: true,
            timeShort: true,
          },
        },
      },
    });

    const reminders: {
      userId: string;
      courseId: string;
      title: string;
      slug: string;
      time: string;
    }[] = [];
    const seen = new Set<string>();
    for (const row of enrollments) {
      const days = normalizeDays(
        row.classDays.length > 0 ? row.classDays : row.course.days,
        row.course.day,
      );
      if (!days.includes(today)) continue;
      const key = `${row.userId}:${row.course.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      reminders.push({
        userId: row.userId,
        courseId: row.course.id,
        title: row.course.title,
        slug: row.course.slug,
        time: row.course.timeShort || row.course.time,
      });
    }

    for (const course of reminders) {
      await this.notifications.notifyUsers({
        userIds: [course.userId],
        kind: NotificationKind.CLASS_REMINDER,
        title: 'یادآوری کلاس امروز',
        body: `امروز کلاس ${course.title} ساعت ${course.time} برگزار می‌شود.`,
        url: `/dashboard/courses/${course.slug}/sessions`,
        dedupePrefix: `class:${dateKey}:${course.courseId}`,
      });
    }
  }

  @Cron('0 * * * *', { timeZone: 'Asia/Tehran' })
  async practiceReminders() {
    if (!(await this.notifications.schedulerEnabled())) return;
    const now = new Date();
    const hour = tehranDateTime(now).hour;
    const dateKey = tehranIsoDate(now);
    const dayStart = new Date(`${dateKey}T00:00:00.000Z`);
    const students = await this.prisma.user.findMany({
      where: { isActive: true, role: Role.STUDENT },
      select: {
        id: true,
        notificationPreference: {
          select: { dailyPractice: true, practiceHour: true },
        },
      },
    });
    const dueIds = students
      .filter((student) => {
        const enabled = student.notificationPreference?.dailyPractice ?? true;
        const preferredHour = student.notificationPreference?.practiceHour ?? 20;
        return enabled && preferredHour === hour;
      })
      .map((student) => student.id);
    const logged = await this.prisma.practiceLog.findMany({
      where: { date: dayStart },
      select: { userId: true },
    });
    const loggedIds = new Set(logged.map((row) => row.userId));
    const missing = dueIds.filter((id) => !loggedIds.has(id));

    if (missing.length === 0) return;
    await this.notifications.notifyUsers({
      userIds: missing,
      kind: NotificationKind.PRACTICE,
      title: 'ثبت تمرین روزانه',
      body: 'تمرین امروز خود را ثبت کنید.',
      url: '/dashboard',
      dedupePrefix: `practice:${dateKey}`,
    });
  }
}
