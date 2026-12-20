import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  NotificationCampaignStatus,
  NotificationKind,
  NotificationPushStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { buildPaginationMeta } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ListNotificationsQueryDto,
  SendNotificationDto,
  SubscribePushDto,
  UpdateNotificationPreferenceDto,
} from './dto/notifications.dto';
import {
  effectiveNotificationFlags,
  PUBLIC_NOTIFICATION_AUDIENCES,
} from './notifications.policy';

type PreferenceKey =
  | 'assignments'
  | 'teacherFeedback'
  | 'classReminders'
  | 'dailyPractice'
  | 'academyAnnouncements';

const KIND_PREFERENCE: Partial<Record<NotificationKind, PreferenceKey>> = {
  ASSIGNMENT: 'assignments',
  FEEDBACK: 'teacherFeedback',
  CLASS_REMINDER: 'classReminders',
  PRACTICE: 'dailyPractice',
  ANNOUNCEMENT: 'academyAnnouncements',
};

export type NotifyInput = {
  userIds: string[];
  senderId?: string | null;
  campaignId?: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  url?: string | null;
  dedupePrefix?: string;
};

@Injectable()
export class NotificationsService {
  private webpushLoader?: Promise<typeof import('web-push')>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private loadWebPush() {
    this.webpushLoader ??= import('web-push');
    return this.webpushLoader;
  }

  vapidPublicKey() {
    const publicKey = this.config.get<string>('vapid.publicKey') ?? '';
    if (!publicKey) {
      throw new ServiceUnavailableException('کلید اعلان پوش پیکربندی نشده است.');
    }
    return { publicKey };
  }

  async subscribe(userId: string, dto: SubscribePushDto, userAgent?: string) {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent?.slice(0, 512) || null,
      },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
        userAgent: userAgent?.slice(0, 512) || null,
      },
    });
    await this.ensurePreferences(userId);
    const [deviceCount, inboxCount] = await Promise.all([
      this.prisma.pushSubscription.count({ where: { userId } }),
      this.prisma.appNotification.count({ where: { userId } }),
    ]);
    return { subscribed: true, deviceCount, inboxCount };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    return { unsubscribed: true };
  }

  async list(userId: string, query: ListNotificationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.AppNotificationWhereInput = { userId };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.appNotification.count({ where }),
      this.prisma.appNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const meta = buildPaginationMeta(total, page, limit);
    return {
      data: {
        notifications: items.map((item) => this.toPublic(item)),
        page: meta.page,
        limit: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
      meta,
    };
  }

  async schedulerEnabled() {
    const flags = await effectiveNotificationFlags(this.prisma, this.config);
    return flags.schedulerEnabled;
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.appNotification.count({
      where: { userId, readAt: null },
    });
    return { count };
  }

  async status(userId: string, endpoint?: string) {
    const [deviceCount, inboxCount, unreadCount, current] = await Promise.all([
      this.prisma.pushSubscription.count({ where: { userId } }),
      this.prisma.appNotification.count({ where: { userId } }),
      this.prisma.appNotification.count({
        where: { userId, readAt: null },
      }),
      endpoint
        ? this.prisma.pushSubscription.findFirst({
            where: { userId, endpoint },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);
    return {
      deviceCount,
      inboxCount,
      unreadCount,
      currentDeviceSubscribed: Boolean(current),
    };
  }

  async markRead(userId: string, id: string) {
    const existing = await this.requireOwn(userId, id);
    const updated =
      existing.readAt
        ? existing
        : await this.prisma.appNotification.update({
            where: { id },
            data: { readAt: new Date() },
          });
    return this.toPublic(updated);
  }

  async markClicked(userId: string, id: string) {
    const existing = await this.requireOwn(userId, id);
    const now = new Date();
    const updated = await this.prisma.appNotification.update({
      where: { id },
      data: {
        clickedAt: existing.clickedAt ?? now,
        readAt: existing.readAt ?? now,
      },
    });
    return this.toPublic(updated);
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.appNotification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  async getPreferences(userId: string) {
    return this.ensurePreferences(userId);
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferenceDto,
  ) {
    await this.ensurePreferences(userId);
    const updated = await this.prisma.notificationPreference.update({
      where: { userId },
      data: {
        ...(dto.assignments != null ? { assignments: dto.assignments } : {}),
        ...(dto.teacherFeedback != null
          ? { teacherFeedback: dto.teacherFeedback }
          : {}),
        ...(dto.classReminders != null
          ? { classReminders: dto.classReminders }
          : {}),
        ...(dto.dailyPractice != null
          ? { dailyPractice: dto.dailyPractice }
          : {}),
        ...(dto.academyAnnouncements != null
          ? { academyAnnouncements: dto.academyAnnouncements }
          : {}),
        ...(dto.practiceHour != null ? { practiceHour: dto.practiceHour } : {}),
      },
    });
    return this.toPreference(updated);
  }

  async sendTest(userId: string) {
    return this.notifyUsers({
      senderId: userId,
      userIds: [userId],
      kind: NotificationKind.TEST,
      title: 'اعلان آزمایشی اتود',
      body: 'اگر این پیام را می‌بینید، اعلان پوش روی این دستگاه فعال است.',
      url: '/',
    });
  }

  async sendAdmin(senderId: string, dto: SendNotificationDto) {
    const flags = await effectiveNotificationFlags(this.prisma, this.config);
    const isPublic = PUBLIC_NOTIFICATION_AUDIENCES.has(dto.audience);
    if (isPublic && !flags.publicSendEnabled) {
      throw new ForbiddenException('ارسال عمومی اعلان خاموش است.');
    }
    if (isPublic && dto.confirmPublic !== true) {
      throw new BadRequestException('ارسال عمومی را تأیید کنید.');
    }
    const userIds = await this.resolveAudience(dto);
    if (userIds.length === 0) {
      throw new BadRequestException('گیرنده‌ای برای این اعلان پیدا نشد.');
    }

    const scheduledAt = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
    if (scheduledAt && Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('زمان ارسال نامعتبر است.');
    }
    const later = Boolean(scheduledAt && scheduledAt.getTime() > Date.now() + 15_000);
    const audienceId =
      dto.audience === 'USER'
        ? dto.userId
        : dto.audience === 'TEACHER_STUDENTS'
          ? dto.teacherId
          : dto.audience === 'COURSE'
            ? dto.courseId
            : null;

    const campaign = await this.prisma.notificationCampaign.create({
      data: {
        senderId,
        title: dto.title,
        body: dto.body,
        url: dto.url?.trim() || null,
        kind: NotificationKind.ANNOUNCEMENT,
        audience: dto.audience,
        audienceId: audienceId ?? null,
        scheduledAt,
        status: later
          ? NotificationCampaignStatus.SCHEDULED
          : NotificationCampaignStatus.SENT,
      },
    });

    if (later) {
      return {
        campaignId: campaign.id,
        scheduled: true,
        scheduledAt: campaign.scheduledAt,
        recipients: userIds.length,
        pushed: 0,
      };
    }

    return this.dispatchCampaign(campaign.id, userIds);
  }

  async dispatchDueCampaigns() {
    const due = await this.prisma.notificationCampaign.findMany({
      where: {
        status: NotificationCampaignStatus.SCHEDULED,
        scheduledAt: { lte: new Date() },
        sentAt: null,
      },
      orderBy: { scheduledAt: 'asc' },
      take: 20,
    });
    for (const campaign of due) {
      const claimed = await this.prisma.notificationCampaign.updateMany({
        where: {
          id: campaign.id,
          status: NotificationCampaignStatus.SCHEDULED,
          sentAt: null,
        },
        data: { sentAt: new Date() },
      });
      if (claimed.count === 0) continue;
      try {
        const flags = await effectiveNotificationFlags(this.prisma, this.config);
        if (
          PUBLIC_NOTIFICATION_AUDIENCES.has(campaign.audience) &&
          !flags.publicSendEnabled
        ) {
          await this.prisma.notificationCampaign.update({
            where: { id: campaign.id },
            data: {
              status: NotificationCampaignStatus.FAILED,
              error: 'ارسال عمومی اعلان خاموش است.',
            },
          });
          continue;
        }
        const userIds = await this.resolveAudience({
          audience: campaign.audience as SendNotificationDto['audience'],
          userId: campaign.audience === 'USER' ? campaign.audienceId ?? undefined : undefined,
          teacherId:
            campaign.audience === 'TEACHER_STUDENTS'
              ? campaign.audienceId ?? undefined
              : undefined,
          courseId:
            campaign.audience === 'COURSE'
              ? campaign.audienceId ?? undefined
              : undefined,
          title: campaign.title,
          body: campaign.body,
        });
        await this.dispatchCampaign(campaign.id, userIds);
      } catch (error) {
        await this.prisma.notificationCampaign.update({
          where: { id: campaign.id },
          data: {
            status: NotificationCampaignStatus.FAILED,
            error:
              error instanceof Error
                ? error.message.slice(0, 1000)
                : 'ارسال اعلان ناموفق بود.',
          },
        });
      }
    }
    return { processed: due.length };
  }

  async overview() {
    const [activeDevices, activeUserRows, totals, campaigns, errors] =
      await Promise.all([
      this.prisma.pushSubscription.count(),
      this.prisma.pushSubscription.groupBy({
        by: ['userId'],
      }),
      this.prisma.appNotification.aggregate({
        _count: { _all: true },
      }),
      this.prisma.notificationCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          sender: { select: { displayName: true } },
        },
      }),
      this.prisma.appNotification.findMany({
        where: { pushStatus: NotificationPushStatus.FAILED },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          title: true,
          pushError: true,
          createdAt: true,
          user: { select: { displayName: true } },
        },
      }),
    ]);
    const [readCount, clickCount] = await Promise.all([
      this.prisma.appNotification.count({ where: { readAt: { not: null } } }),
      this.prisma.appNotification.count({ where: { clickedAt: { not: null } } }),
    ]);
    const total = totals._count._all;
    return {
      activeDevices,
      activeUsers: activeUserRows.length,
      totalNotifications: total,
      readRate: total === 0 ? 0 : Math.round((readCount / total) * 100),
      clickRate: total === 0 ? 0 : Math.round((clickCount / total) * 100),
      campaigns: campaigns.map((item) => this.toCampaign(item)),
      errors: errors.map((item) => ({
        id: item.id,
        title: item.title,
        userName: item.user.displayName,
        error: item.pushError,
        createdAt: item.createdAt,
      })),
    };
  }

  async history(query: ListNotificationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [total, items] = await this.prisma.$transaction([
      this.prisma.notificationCampaign.count(),
      this.prisma.notificationCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { sender: { select: { displayName: true } } },
      }),
    ]);
    return {
      data: { campaigns: items.map((item) => this.toCampaign(item)) },
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async notifyUsers(input: NotifyInput) {
    const flags = await effectiveNotificationFlags(this.prisma, this.config);
    let uniqueIds = [...new Set(input.userIds)];
    if (flags.testMode && uniqueIds.length > 0) {
      const testers = await this.prisma.user.findMany({
        where: { id: { in: uniqueIds }, isNotificationTester: true },
        select: { id: true },
      });
      const testerIds = new Set(testers.map((item) => item.id));
      uniqueIds = uniqueIds.filter((id) => testerIds.has(id));
    }
    if (uniqueIds.length === 0) {
      return { recipients: 0, pushed: 0, skipped: 0 };
    }

    const allowed = await this.filterByPreference(uniqueIds, input.kind);
    let created = 0;
    let pushed = 0;
    let skipped = uniqueIds.length - allowed.length;

    for (const userId of allowed) {
      const dedupeKey = input.dedupePrefix
        ? `${input.dedupePrefix}:${userId}`.slice(0, 191)
        : null;
      try {
        const notification = await this.prisma.appNotification.create({
          data: {
            userId,
            senderId: input.senderId ?? null,
            campaignId: input.campaignId ?? null,
            kind: input.kind,
            title: input.title.slice(0, 160),
            body: input.body.slice(0, 1000),
            url: input.url?.trim() || null,
            dedupeKey,
            pushStatus: NotificationPushStatus.PENDING,
          },
        });
        created += 1;
        const result = await this.pushToUser(
          notification.id,
          userId,
          {
            title: notification.title,
            body: notification.body,
            url: notification.url,
            notificationId: notification.id,
          },
          flags.pushEnabled,
        );
        pushed += result.sent;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          skipped += 1;
          continue;
        }
        throw error;
      }
    }

    return { recipients: created, pushed, skipped };
  }

  private async dispatchCampaign(campaignId: string, userIds: string[]) {
    const campaign = await this.prisma.notificationCampaign.findUnique({
      where: { id: campaignId },
    });
    if (!campaign) throw new NotFoundException('کمپین اعلان پیدا نشد.');

    try {
      const result = await this.notifyUsers({
        senderId: campaign.senderId,
        campaignId: campaign.id,
        userIds,
        kind: campaign.kind,
        title: campaign.title,
        body: campaign.body,
        url: campaign.url,
        dedupePrefix: `campaign:${campaign.id}`,
      });
      const failed = await this.prisma.appNotification.count({
        where: {
          campaignId: campaign.id,
          pushStatus: NotificationPushStatus.FAILED,
        },
      });
      const status =
        result.recipients === 0
          ? NotificationCampaignStatus.FAILED
          : failed > 0
            ? NotificationCampaignStatus.PARTIAL
            : NotificationCampaignStatus.SENT;
      await this.prisma.notificationCampaign.update({
        where: { id: campaign.id },
        data: {
          status,
          sentAt: new Date(),
          recipientCount: result.recipients,
          pushedCount: result.pushed,
          failedCount: failed,
          error: result.recipients === 0 ? 'گیرنده‌ای ارسال نشد.' : null,
        },
      });
      return {
        campaignId: campaign.id,
        scheduled: false,
        recipients: result.recipients,
        pushed: result.pushed,
        skipped: result.skipped,
      };
    } catch (error) {
      await this.prisma.notificationCampaign.update({
        where: { id: campaign.id },
        data: {
          status: NotificationCampaignStatus.FAILED,
          error:
            error instanceof Error
              ? error.message.slice(0, 1000)
              : 'ارسال اعلان ناموفق بود.',
        },
      });
      throw error;
    }
  }

  private async resolveAudience(dto: {
    audience: SendNotificationDto['audience'];
    userId?: string;
    teacherId?: string;
    courseId?: string;
    title: string;
    body: string;
  }) {
    if (dto.audience === 'USER') {
      if (!dto.userId) {
        throw new BadRequestException('کاربر گیرنده را انتخاب کنید.');
      }
      const user = await this.prisma.user.findFirst({
        where: { id: dto.userId, isActive: true },
        select: { id: true },
      });
      if (!user) throw new NotFoundException('کاربر پیدا نشد.');
      return [user.id];
    }

    if (dto.audience === 'TEACHER_STUDENTS') {
      if (!dto.teacherId) {
        throw new BadRequestException('استاد را انتخاب کنید.');
      }
      const enrollments = await this.prisma.enrollment.findMany({
        where: {
          course: { teacherId: dto.teacherId, isActive: true },
          user: { isActive: true, role: Role.STUDENT },
        },
        select: { userId: true },
      });
      return [...new Set(enrollments.map((item) => item.userId))];
    }

    if (dto.audience === 'COURSE') {
      if (!dto.courseId) {
        throw new BadRequestException('دوره را انتخاب کنید.');
      }
      const course = await this.prisma.course.findFirst({
        where: { id: dto.courseId },
        select: { id: true },
      });
      if (!course) throw new NotFoundException('دوره پیدا نشد.');
      const enrollments = await this.prisma.enrollment.findMany({
        where: {
          courseId: dto.courseId,
          user: { isActive: true, role: Role.STUDENT },
        },
        select: { userId: true },
      });
      return enrollments.map((item) => item.userId);
    }

    const role =
      dto.audience === 'STUDENTS'
        ? Role.STUDENT
        : dto.audience === 'TEACHERS'
          ? Role.TEACHER
          : dto.audience === 'ADMINS'
            ? Role.ADMIN
            : undefined;

    const users = await this.prisma.user.findMany({
      where: { isActive: true, ...(role ? { role } : {}) },
      select: { id: true },
    });
    return users.map((user) => user.id);
  }

  private async filterByPreference(userIds: string[], kind: NotificationKind) {
    const key = KIND_PREFERENCE[kind];
    if (!key) return userIds;
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        role: true,
        notificationPreference: true,
      },
    });
    return users
      .filter((user) => {
        if (user.role !== Role.STUDENT) return true;
        const prefs = user.notificationPreference;
        return prefs ? prefs[key] : true;
      })
      .map((user) => user.id);
  }

  private async ensurePreferences(userId: string) {
    const existing = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });
    if (existing) return this.toPreference(existing);
    const created = await this.prisma.notificationPreference.create({
      data: { userId },
    });
    return this.toPreference(created);
  }

  private async requireOwn(userId: string, id: string) {
    const existing = await this.prisma.appNotification.findFirst({
      where: { id, userId },
    });
    if (!existing) throw new NotFoundException('اعلان پیدا نشد.');
    return existing;
  }

  private async pushToUser(
    notificationId: string,
    userId: string,
    payload: {
      title: string;
      body: string;
      url?: string | null;
      notificationId?: string;
    },
    pushEnabled: boolean,
  ) {
    if (!pushEnabled) {
      await this.prisma.appNotification.update({
        where: { id: notificationId },
        data: { pushStatus: NotificationPushStatus.SKIPPED },
      });
      return { sent: 0 };
    }
    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });
    if (subscriptions.length === 0) {
      await this.prisma.appNotification.update({
        where: { id: notificationId },
        data: { pushStatus: NotificationPushStatus.SKIPPED },
      });
      return { sent: 0 };
    }

    let webpush: typeof import('web-push');
    try {
      webpush = await this.ensureVapid();
    } catch (error) {
      await this.prisma.appNotification.update({
        where: { id: notificationId },
        data: {
          pushStatus: NotificationPushStatus.FAILED,
          pushError:
            error instanceof Error
              ? error.message.slice(0, 500)
              : 'کلید پوش در دسترس نیست.',
        },
      });
      return { sent: 0 };
    }

    let sent = 0;
    let lastError: string | null = null;
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify(payload),
        );
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        lastError =
          error instanceof Error
            ? error.message.slice(0, 500)
            : `ارسال پوش ناموفق بود (${status ?? 'unknown'}).`;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.delete({
            where: { id: subscription.id },
          });
        }
      }
    }

    await this.prisma.appNotification.update({
      where: { id: notificationId },
      data: {
        pushStatus:
          sent > 0
            ? NotificationPushStatus.SENT
            : NotificationPushStatus.FAILED,
        pushError: sent > 0 ? null : lastError,
      },
    });
    return { sent };
  }

  private async ensureVapid() {
    const publicKey = this.config.get<string>('vapid.publicKey') ?? '';
    const privateKey = this.config.get<string>('vapid.privateKey') ?? '';
    const subject =
      this.config.get<string>('vapid.subject') ?? 'mailto:admin@etude.academy';
    if (!publicKey || !privateKey) {
      throw new ServiceUnavailableException('کلید اعلان پوش پیکربندی نشده است.');
    }
    const webpush = await this.loadWebPush();
    webpush.setVapidDetails(subject, publicKey, privateKey);
    return webpush;
  }

  private toPreference(item: {
    assignments: boolean;
    teacherFeedback: boolean;
    classReminders: boolean;
    dailyPractice: boolean;
    academyAnnouncements: boolean;
    practiceHour: number;
  }) {
    return {
      assignments: item.assignments,
      teacherFeedback: item.teacherFeedback,
      classReminders: item.classReminders,
      dailyPractice: item.dailyPractice,
      academyAnnouncements: item.academyAnnouncements,
      practiceHour: item.practiceHour,
    };
  }

  private toCampaign(item: {
    id: string;
    title: string;
    body: string;
    audience: string;
    status: NotificationCampaignStatus;
    scheduledAt: Date | null;
    sentAt: Date | null;
    recipientCount: number;
    pushedCount: number;
    failedCount: number;
    error: string | null;
    createdAt: Date;
    sender: { displayName: string };
  }) {
    return {
      id: item.id,
      title: item.title,
      body: item.body,
      audience: item.audience,
      status: item.status,
      scheduledAt: item.scheduledAt,
      sentAt: item.sentAt,
      recipientCount: item.recipientCount,
      pushedCount: item.pushedCount,
      failedCount: item.failedCount,
      error: item.error,
      createdAt: item.createdAt,
      senderName: item.sender.displayName,
    };
  }

  private toPublic(item: {
    id: string;
    kind: NotificationKind;
    title: string;
    body: string;
    url: string | null;
    readAt: Date | null;
    clickedAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      url: item.url,
      readAt: item.readAt,
      clickedAt: item.clickedAt,
      createdAt: item.createdAt,
    };
  }
}
