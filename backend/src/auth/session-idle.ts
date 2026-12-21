import { Role } from '@prisma/client';

export type SessionIdlePolicy = {
  expiresIn: '30d' | '14d' | '24h';
  idleMs: number;
  idleLabelFa: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const SESSION_IDLE_BY_ROLE: Record<Role, SessionIdlePolicy> = {
  [Role.STUDENT]: {
    expiresIn: '30d',
    idleMs: 30 * DAY_MS,
    idleLabelFa: '۳۰ روز بدون فعالیت',
  },
  [Role.TEACHER]: {
    expiresIn: '14d',
    idleMs: 14 * DAY_MS,
    idleLabelFa: '۱۴ روز بدون فعالیت',
  },
  [Role.ADMIN]: {
    expiresIn: '24h',
    idleMs: DAY_MS,
    idleLabelFa: '۲۴ ساعت بدون فعالیت',
  },
};

export function sessionIdleForRole(role: Role): SessionIdlePolicy {
  return SESSION_IDLE_BY_ROLE[role] ?? SESSION_IDLE_BY_ROLE[Role.STUDENT];
}

export function isIdleExpired(
  lastActivityAt: Date,
  role: Role,
  now = new Date(),
) {
  return now.getTime() - lastActivityAt.getTime() > sessionIdleForRole(role).idleMs;
}
