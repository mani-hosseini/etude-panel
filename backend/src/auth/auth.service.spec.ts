import { UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
import { normalizeName } from '../common/utils/mappers';
import { AuthService } from './auth.service';

describe('Auth helpers', () => {
  it('normalizes Persian names', () => {
    expect(normalizeName('  آوا  ')).toBe('آوا');
    expect(normalizeName('محمدی   رضایی')).toBe('محمدی رضایی');
  });
});

describe('AuthService password hashing contract', () => {
  it('verifies argon2 hashes used by AuthService', async () => {
    const password = 'etudepiano123';
    const hash = await argon2.hash(password);
    await expect(argon2.verify(hash, password)).resolves.toBe(true);
    await expect(argon2.verify(hash, 'wrong')).resolves.toBe(false);
  });
});

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

describe('AuthService refresh rotation', () => {
  const user = {
    id: 'user-1',
    role: Role.STUDENT,
    isActive: true,
  };

  function createService(options?: {
    updateCount?: number;
    stored?: boolean;
  }) {
    const stored =
      options?.stored === false
        ? null
        : {
            id: 'rt-1',
            userId: user.id,
            tokenHash: hashToken('refresh-old'),
            lastActivityAt: new Date(),
            createdAt: new Date(),
            user,
          };
    const tx = {
      refreshToken: {
        findFirst: jest.fn().mockResolvedValue(stored),
        updateMany: jest.fn().mockResolvedValue({
          count: options?.updateCount ?? 1,
        }),
        create: jest.fn().mockResolvedValue({ id: 'rt-2' }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
      refreshToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: user.id,
          role: user.role,
          displayName: 'هنرجو',
          email: null,
          nationalId: '2130697941',
        }),
      },
      authEvent: {
        create: jest.fn().mockResolvedValue({ id: 'evt-1' }),
      },
    };
    const jwt = {
      verifyAsync: jest.fn().mockResolvedValue({ sub: user.id, type: 'refresh' }),
      signAsync: jest
        .fn()
        .mockResolvedValueOnce('access-new')
        .mockResolvedValueOnce('refresh-new'),
    };
    const config = {
      getOrThrow: jest.fn((key: string) => {
        if (key === 'jwt.refreshSecret') return 'refresh-secret';
        if (key === 'jwt.accessSecret') return 'access-secret';
        if (key === 'jwt.accessExpiresIn') return '15m';
        if (key === 'jwt.refreshExpiresIn') return '7d';
        return 'x';
      }),
    };
    return {
      service: new AuthService(prisma as never, jwt as never, config as never),
      prisma,
      tx,
      jwt,
      config,
    };
  }

  it('keeps access tokens at 15 minutes and student refresh idle at 30 days', async () => {
    const { service, jwt, config } = createService();
    await service.refresh('refresh-old');
    expect(config.getOrThrow).toHaveBeenCalledWith('jwt.accessExpiresIn');
    expect(jwt.signAsync).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: 'access' }),
      expect.objectContaining({ expiresIn: '15m' }),
    );
    expect(jwt.signAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ type: 'refresh' }),
      expect.objectContaining({ expiresIn: '30d' }),
    );
  });

  it('rejects a student refresh after 30 days of inactivity', async () => {
    const { service, tx } = createService();
    tx.refreshToken.findFirst.mockResolvedValue({
      id: 'rt-1',
      userId: user.id,
      tokenHash: hashToken('refresh-old'),
      lastActivityAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
      user,
    });
    await expect(service.refresh('refresh-old')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'rt-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rotates a refresh token atomically and issues a new pair', async () => {
    const { service, tx } = createService();
    const result = await service.refresh('refresh-old');
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'rt-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.refreshToken.create).toHaveBeenCalled();
    expect(result).toEqual(
      expect.objectContaining({
        accessToken: 'access-new',
        refreshToken: 'refresh-new',
        expiresIn: '15m',
      }),
    );
  });

  it('rejects a second concurrent consume of the same refresh token', async () => {
    const { service } = createService({ updateCount: 0 });
    await expect(service.refresh('refresh-old')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('does not revoke other device sessions when logging out one refresh token', async () => {
    const { service, prisma } = createService();
    await service.logout(user.id, 'refresh-old');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        tokenHash: hashToken('refresh-old'),
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
    expect(prisma.authEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: user.id,
        type: 'LOGOUT',
      }),
    });
  });

  it('rejects a missing or already revoked refresh token', async () => {
    const { service } = createService({ stored: false });
    await expect(service.refresh('refresh-old')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
