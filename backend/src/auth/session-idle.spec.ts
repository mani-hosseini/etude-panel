import { Role } from '@prisma/client';
import { isIdleExpired, sessionIdleForRole } from './session-idle';

describe('session idle policy', () => {
  it('keeps students for 30 days, teachers for 14 days, and admins for 24 hours', () => {
    expect(sessionIdleForRole(Role.STUDENT).expiresIn).toBe('30d');
    expect(sessionIdleForRole(Role.TEACHER).expiresIn).toBe('14d');
    expect(sessionIdleForRole(Role.ADMIN).expiresIn).toBe('24h');
  });

  it('expires only after the role idle window', () => {
    const now = new Date('2026-12-21T12:00:00.000Z');
    expect(
      isIdleExpired(new Date('2026-11-22T12:00:00.000Z'), Role.STUDENT, now),
    ).toBe(false);
    expect(
      isIdleExpired(new Date('2026-11-21T11:59:00.000Z'), Role.STUDENT, now),
    ).toBe(true);
    expect(
      isIdleExpired(new Date('2026-12-07T12:00:00.000Z'), Role.TEACHER, now),
    ).toBe(false);
    expect(
      isIdleExpired(new Date('2026-12-07T11:59:00.000Z'), Role.TEACHER, now),
    ).toBe(true);
    expect(
      isIdleExpired(new Date('2026-12-20T12:00:00.000Z'), Role.ADMIN, now),
    ).toBe(false);
    expect(
      isIdleExpired(new Date('2026-12-20T11:59:00.000Z'), Role.ADMIN, now),
    ).toBe(true);
  });
});
