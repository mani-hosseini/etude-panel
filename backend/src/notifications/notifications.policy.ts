import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export const NOTIFICATION_CONTROL_ID = 'default';

export type NotificationFlags = {
  pushEnabled: boolean;
  schedulerEnabled: boolean;
  publicSendEnabled: boolean;
  testMode: boolean;
  locks: {
    pushEnabled: boolean;
    schedulerEnabled: boolean;
    publicSendEnabled: boolean;
    testMode: boolean;
  };
};

export const PUBLIC_NOTIFICATION_AUDIENCES = new Set([
  'ALL',
  'STUDENTS',
  'TEACHERS',
  'ADMINS',
]);

function envFlags(config: ConfigService) {
  return {
    pushEnabled: config.get<boolean>('notifications.pushEnabled') ?? true,
    schedulerEnabled:
      config.get<boolean>('notifications.schedulerEnabled') ?? true,
    publicSendEnabled:
      config.get<boolean>('notifications.publicSendEnabled') ?? true,
    testMode: config.get<boolean>('notifications.testMode') ?? false,
  };
}

export async function ensureNotificationControl(prisma: PrismaService) {
  return prisma.notificationControl.upsert({
    where: { id: NOTIFICATION_CONTROL_ID },
    create: { id: NOTIFICATION_CONTROL_ID },
    update: {},
  });
}

export async function effectiveNotificationFlags(
  prisma: PrismaService,
  config: ConfigService,
): Promise<NotificationFlags> {
  const env = envFlags(config);
  const row = await ensureNotificationControl(prisma);
  return {
    pushEnabled: env.pushEnabled && row.pushEnabled,
    schedulerEnabled: env.schedulerEnabled && row.schedulerEnabled,
    publicSendEnabled: env.publicSendEnabled && row.publicSendEnabled,
    testMode: env.testMode || row.testMode,
    locks: {
      pushEnabled: !env.pushEnabled,
      schedulerEnabled: !env.schedulerEnabled,
      publicSendEnabled: !env.publicSendEnabled,
      testMode: env.testMode,
    },
  };
}
