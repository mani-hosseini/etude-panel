import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildPaginationMeta } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import type { ListNotificationsQueryDto } from './dto/notifications.dto';
import type { UpdateNotificationFlagsDto } from './dto/notifications.dto';
import {
  effectiveNotificationFlags,
  ensureNotificationControl,
  NOTIFICATION_CONTROL_ID,
} from './notifications.policy';

@Injectable()
export class NotificationsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  flags() {
    return effectiveNotificationFlags(this.prisma, this.config);
  }

  async updateFlags(dto: UpdateNotificationFlagsDto) {
    const current = await this.flags();
    await ensureNotificationControl(this.prisma);
    await this.prisma.notificationControl.update({
      where: { id: NOTIFICATION_CONTROL_ID },
      data: {
        ...(dto.pushEnabled != null && !current.locks.pushEnabled
          ? { pushEnabled: dto.pushEnabled }
          : {}),
        ...(dto.schedulerEnabled != null && !current.locks.schedulerEnabled
          ? { schedulerEnabled: dto.schedulerEnabled }
          : {}),
        ...(dto.publicSendEnabled != null && !current.locks.publicSendEnabled
          ? { publicSendEnabled: dto.publicSendEnabled }
          : {}),
        ...(dto.testMode != null && !current.locks.testMode
          ? { testMode: dto.testMode }
          : {}),
      },
    });
    return this.flags();
  }

  async listDevices(query: ListNotificationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where = search
      ? {
          user: {
            displayName: { contains: search, mode: 'insensitive' as const },
          },
        }
      : {};
    const [total, items] = await this.prisma.$transaction([
      this.prisma.pushSubscription.count({ where }),
      this.prisma.pushSubscription.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              role: true,
              isActive: true,
            },
          },
        },
      }),
    ]);
    return {
      data: {
        devices: items.map((item) => ({
          id: item.id,
          userId: item.userId,
          userName: item.user.displayName,
          role: item.user.role,
          userActive: item.user.isActive,
          userAgent: item.userAgent,
          endpointHost: hostOf(item.endpoint),
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),
      },
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async removeDevice(id: string) {
    const existing = await this.prisma.pushSubscription.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('دستگاه پیدا نشد.');
    await this.prisma.pushSubscription.delete({ where: { id } });
    return { deleted: true };
  }

  async cleanupDevices() {
    const removed = await this.prisma.pushSubscription.deleteMany({
      where: { user: { isActive: false } },
    });
    return { removed: removed.count };
  }

  async listTesters() {
    const users = await this.prisma.user.findMany({
      where: { isNotificationTester: true },
      orderBy: { displayName: 'asc' },
      select: {
        id: true,
        displayName: true,
        role: true,
        isActive: true,
      },
    });
    return { users };
  }

  async setTester(userId: string, enabled: boolean) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('کاربر پیدا نشد.');
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isNotificationTester: enabled },
      select: {
        id: true,
        displayName: true,
        role: true,
        isActive: true,
        isNotificationTester: true,
      },
    });
    if (!updated.id) {
      throw new BadRequestException('به‌روزرسانی کاربر آزمایشی انجام نشد.');
    }
    return updated;
  }
}

function hostOf(endpoint: string) {
  try {
    return new URL(endpoint).host;
  } catch {
    return 'unknown';
  }
}
