import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { AuthEventType, Prisma, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { buildPaginationMeta } from '../common/dto/pagination-query.dto';
import {
  normalizeName,
  normalizeNationalId,
  normalizeStudentLevel,
} from '../common/utils/mappers';
import { resolveEnglishName } from '../common/utils/persian-name';
import type { AuthUser } from '../common/decorators/auth.decorators';
import {
  AdminLoginDto,
  AuthHistoryQueryDto,
  LoginDto,
  RegisterStudentDto,
  RegisterTeacherDto,
} from './dto/auth.dto';
import { isIdleExpired, sessionIdleForRole } from './session-idle';

type RequestMeta = { ip?: string; userAgent?: string };

type TokenPair = {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
};

type TokenDb = Prisma.TransactionClient | PrismaService;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async loginStudent(dto: LoginDto, meta?: RequestMeta) {
    const nationalId = dto.username ? normalizeNationalId(dto.username) : '';
    const firstName = dto.firstName ? normalizeName(dto.firstName) : '';
    const lastName = dto.lastName ? normalizeName(dto.lastName) : '';

    if (!nationalId && (!firstName || !lastName)) {
      throw new BadRequestException(
        'ورود یا با کد ملی است یا با نام و نام خانوادگی.',
      );
    }

    const user = nationalId
      ? await this.prisma.user.findFirst({
          where: {
            OR: [{ nationalId }, { studentCode: nationalId }],
            role: { in: [Role.STUDENT, Role.TEACHER] },
            isActive: true,
          },
        })
      : await this.prisma.user.findFirst({
          where: {
            firstName,
            lastName,
            role: { in: [Role.STUDENT, Role.TEACHER] },
            isActive: true,
          },
        });

    if (!user) {
      await this.recordAuthEvent({
        type: AuthEventType.LOGIN_FAILED,
        identifier: nationalId || `${firstName} ${lastName}`.trim(),
        meta,
      });
      throw new UnauthorizedException(
        nationalId
          ? 'نام کاربری یا رمز عبور نادرست است.'
          : 'نام فارسی یا رمز عبور نادرست است.',
      );
    }

    const passwordCandidates = Array.from(
      new Set(
        [
          dto.password,
          nationalId ? normalizeNationalId(dto.password) : '',
        ].filter((value) => value.length > 0),
      ),
    );
    let valid = false;
    for (const candidate of passwordCandidates) {
      valid = await argon2.verify(user.passwordHash, candidate);
      if (valid) break;
    }
    if (!valid) {
      await this.recordAuthEvent({
        userId: user.id,
        role: user.role,
        type: AuthEventType.LOGIN_FAILED,
        identifier: nationalId || user.displayName,
        meta,
      });
      throw new UnauthorizedException(
        nationalId
          ? 'نام کاربری یا رمز عبور نادرست است.'
          : 'نام فارسی یا رمز عبور نادرست است.',
      );
    }

    const tokens = await this.issueTokens(user.id, user.role, meta);
    await this.recordAuthEvent({
      userId: user.id,
      role: user.role,
      type: AuthEventType.LOGIN,
      identifier: user.nationalId || user.displayName,
      meta,
    });
    return {
      ...tokens,
      user: this.toPublicUser(user),
      session: {
        firstName: user.firstName,
        lastName: user.lastName,
        firstNameEn: user.firstNameEn ?? null,
        lastNameEn: user.lastNameEn ?? null,
        displayName: user.displayName,
        loggedInAt: new Date().toISOString(),
        studentCode: user.studentCode,
        role: user.role,
      },
    };
  }

  async loginAdmin(dto: AdminLoginDto, meta?: RequestMeta) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email, role: Role.ADMIN, isActive: true },
    });

    if (!user) {
      await this.recordAuthEvent({
        role: Role.ADMIN,
        type: AuthEventType.LOGIN_FAILED,
        identifier: email,
        meta,
      });
      throw new UnauthorizedException('ایمیل یا رمز عبور نادرست است.');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.recordAuthEvent({
        userId: user.id,
        role: user.role,
        type: AuthEventType.LOGIN_FAILED,
        identifier: email,
        meta,
      });
      throw new UnauthorizedException('ایمیل یا رمز عبور نادرست است.');
    }

    const tokens = await this.issueTokens(user.id, user.role, meta);
    await this.recordAuthEvent({
      userId: user.id,
      role: user.role,
      type: AuthEventType.LOGIN,
      identifier: email,
      meta,
    });
    return {
      ...tokens,
      user: this.toPublicUser(user),
    };
  }

  /** ثبت‌نام عمومی فعلاً بسته است؛ هنرجوها فقط با کد ملی وارد می‌شوند. */
  registerPublicDisabled() {
    throw new ForbiddenException(
      'ثبت‌نام عمومی غیرفعال است. با کد ملی وارد شوید.',
    );
  }

  async registerStudent(dto: RegisterStudentDto) {
    const firstName = normalizeName(dto.firstName);
    const lastName = normalizeName(dto.lastName);
    const firstNameEn = resolveEnglishName(dto.firstNameEn, firstName);
    const lastNameEn = resolveEnglishName(dto.lastNameEn, lastName);
    if (!firstNameEn || !lastNameEn) {
      throw new BadRequestException(
        'نام انگلیسی از روی نام فارسی ساخته نشد. املای انگلیسی را وارد کنید.',
      );
    }
    const nationalId = normalizeNationalId(dto.nationalId);
    const password = dto.password?.trim() || nationalId;
    const studentCode =
      dto.studentCode?.trim().toUpperCase() || nationalId;

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ firstName, lastName }, { studentCode }, { nationalId }],
      },
    });
    if (existing) {
      throw new ConflictException('هنرجو با این مشخصات از قبل وجود دارد.');
    }

    const passwordHash = await argon2.hash(password);
    const user = await this.prisma.user.create({
      data: {
        firstName,
        lastName,
        firstNameEn,
        lastNameEn,
        displayName: `${firstName} ${lastName}`,
        passwordHash,
        role: Role.STUDENT,
        studentCode,
        nationalId,
        level: normalizeStudentLevel(dto.level),
      },
    });

    return this.toPublicUser(user);
  }

  async registerTeacher(dto: RegisterTeacherDto) {
    const firstName = normalizeName(dto.firstName);
    const lastName = normalizeName(dto.lastName);
    const firstNameEn = resolveEnglishName(dto.firstNameEn, firstName);
    const lastNameEn = resolveEnglishName(dto.lastNameEn, lastName);
    if (!firstNameEn || !lastNameEn) {
      throw new BadRequestException(
        'نام انگلیسی از روی نام فارسی ساخته نشد. املای انگلیسی را وارد کنید.',
      );
    }
    const nationalId = normalizeNationalId(dto.nationalId);
    const password = dto.password?.trim() || nationalId;

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ firstName, lastName }, { nationalId }],
      },
    });
    if (existing) {
      throw new ConflictException('استادی با این مشخصات از قبل وجود دارد.');
    }

    const passwordHash = await argon2.hash(password);
    const user = await this.prisma.user.create({
      data: {
        firstName,
        lastName,
        firstNameEn,
        lastNameEn,
        displayName: `${firstName} ${lastName}`,
        passwordHash,
        role: Role.TEACHER,
        nationalId,
        title: dto.title?.trim() || 'استاد',
        instrument: dto.instrument?.trim() || null,
        room: dto.room?.trim() || null,
        bio: dto.bio?.trim() || null,
        phone: dto.phone?.trim() || null,
      },
    });

    return this.toPublicUser(user);
  }

  async refresh(refreshToken: string, meta?: RequestMeta) {
    let payload: { sub: string; type?: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('توکن تازه‌سازی نامعتبر است.');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('توکن تازه‌سازی نامعتبر است.');
    }

    const tokenHash = this.hashToken(refreshToken);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const stored = await tx.refreshToken.findFirst({
          where: {
            userId: payload.sub,
            tokenHash,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: { user: true },
        });

        if (!stored || !stored.user.isActive) {
          this.logger.warn({
            event: 'refresh_rejected',
            reason: stored ? 'user_inactive' : 'missing_or_revoked',
          });
          throw new UnauthorizedException(
            'توکن تازه‌سازی منقضی یا باطل شده است.',
          );
        }

        const lastActivityAt = stored.lastActivityAt ?? stored.createdAt;
        if (isIdleExpired(lastActivityAt, stored.user.role)) {
          await tx.refreshToken.updateMany({
            where: { id: stored.id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          this.logger.warn({
            event: 'refresh_rejected',
            reason: 'idle_timeout',
            role: stored.user.role,
          });
          throw new UnauthorizedException(
            'نشست به‌خاطر عدم فعالیت منقضی شده است.',
          );
        }

        const revoked = await tx.refreshToken.updateMany({
          where: { id: stored.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (revoked.count !== 1) {
          this.logger.warn({
            event: 'refresh_rejected',
            reason: 'concurrent_reuse',
          });
          throw new UnauthorizedException(
            'توکن تازه‌سازی منقضی یا باطل شده است.',
          );
        }

        return this.issueTokens(stored.user.id, stored.user.role, meta, tx);
      });
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      this.logger.error({
        event: 'refresh_failed',
        reason: 'transient_error',
      });
      throw error;
    }
  }

  async logout(userId: string, refreshToken?: string, meta?: RequestMeta) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, displayName: true, email: true, nationalId: true },
    });

    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.log({
        event: 'logout',
        reason: 'user_logout_device',
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.log({
        event: 'logout',
        reason: 'user_logout_all_devices',
      });
    }

    await this.recordAuthEvent({
      userId,
      role: user?.role,
      type: AuthEventType.LOGOUT,
      identifier: user?.nationalId || user?.email || user?.displayName,
      meta,
    });
    return { loggedOut: true };
  }

  async me(user: AuthUser) {
    const full = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        firstNameEn: true,
        lastNameEn: true,
        displayName: true,
        studentCode: true,
        email: true,
        role: true,
        level: true,
        createdAt: true,
      },
    });

    const idle = sessionIdleForRole(full.role);
    return {
      ...full,
      session: {
        firstName: full.firstName,
        lastName: full.lastName,
        firstNameEn: full.firstNameEn ?? null,
        lastNameEn: full.lastNameEn ?? null,
        displayName: full.displayName,
        loggedInAt: new Date().toISOString(),
        studentCode: full.studentCode,
        idleExpiresIn: idle.expiresIn,
        idleLabel: idle.idleLabelFa,
      },
    };
  }

  async listHistory(user: AuthUser, query: AuthHistoryQueryDto) {
    return this.queryHistory({
      ...query,
      userId: user.id,
    });
  }

  async listAdminHistory(query: AuthHistoryQueryDto) {
    return this.queryHistory(query);
  }

  private async generateStudentCode() {
    const year = new Date().getFullYear();
    for (let i = 0; i < 8; i++) {
      const suffix = randomBytes(2).toString('hex').toUpperCase();
      const code = `ET-${year}-${suffix}`;
      const exists = await this.prisma.user.findUnique({
        where: { studentCode: code },
      });
      if (!exists) return code;
    }
    return `ET-${year}-${randomBytes(4).toString('hex').toUpperCase()}`;
  }

  private async issueTokens(
    userId: string,
    role: Role,
    meta?: RequestMeta,
    db: TokenDb = this.prisma,
  ): Promise<TokenPair> {
    const accessExpiresIn = this.config.getOrThrow<string>(
      'jwt.accessExpiresIn',
    );
    const idle = sessionIdleForRole(role);
    const refreshExpiresIn = idle.expiresIn;

    const accessToken = await this.jwt.signAsync(
      { sub: userId, role, type: 'access' },
      {
        secret: this.config.getOrThrow<string>('jwt.accessSecret'),
        expiresIn: accessExpiresIn as JwtSignOptions['expiresIn'],
      },
    );

    const refreshToken = await this.jwt.signAsync(
      {
        sub: userId,
        role,
        type: 'refresh',
        jti: randomBytes(16).toString('hex'),
      },
      {
        secret: this.config.getOrThrow<string>('jwt.refreshSecret'),
        expiresIn: refreshExpiresIn as JwtSignOptions['expiresIn'],
      },
    );

    const now = new Date();
    const expiresAt = this.parseExpiryDate(refreshExpiresIn);
    await db.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
        lastActivityAt: now,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent?.slice(0, 512),
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: accessExpiresIn,
    };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async recordAuthEvent(input: {
    userId?: string;
    role?: Role;
    type: AuthEventType;
    identifier?: string | null;
    meta?: RequestMeta;
  }) {
    try {
      await this.prisma.authEvent.create({
        data: {
          userId: input.userId,
          role: input.role,
          type: input.type,
          identifier: input.identifier?.slice(0, 255) || null,
          ipAddress: input.meta?.ip?.slice(0, 64),
          userAgent: input.meta?.userAgent?.slice(0, 512),
        },
      });
    } catch (error) {
      this.logger.warn({
        event: 'auth_history_write_failed',
        type: input.type,
        reason: error instanceof Error ? error.message : 'unknown',
      });
    }
  }

  private async queryHistory(query: AuthHistoryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.AuthEventWhereInput = {
      ...(query.userId ? { userId: query.userId } : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(search
        ? {
            OR: [
              { identifier: { contains: search, mode: 'insensitive' } },
              { ipAddress: { contains: search, mode: 'insensitive' } },
              { user: { displayName: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, events] = await this.prisma.$transaction([
      this.prisma.authEvent.count({ where }),
      this.prisma.authEvent.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              role: true,
              nationalId: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return {
      data: {
        events: events.map((event) => ({
          id: event.id,
          type: event.type,
          role: event.role ?? event.user?.role ?? null,
          identifier: event.identifier,
          ipAddress: event.ipAddress,
          userAgent: event.userAgent,
          createdAt: event.createdAt.toISOString(),
          user: event.user
            ? {
                id: event.user.id,
                displayName: event.user.displayName,
                role: event.user.role,
              }
            : null,
        })),
      },
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  private parseExpiryDate(expiresIn: string): Date {
    const match = /^(\d+)([smhd])$/.exec(expiresIn);
    const now = Date.now();
    if (!match) {
      return new Date(now + 7 * 24 * 60 * 60 * 1000);
    }
    const amount = Number(match[1]);
    const unit = match[2];
    const ms =
      unit === 's'
        ? amount * 1000
        : unit === 'm'
          ? amount * 60 * 1000
          : unit === 'h'
            ? amount * 60 * 60 * 1000
            : amount * 24 * 60 * 60 * 1000;
    return new Date(now + ms);
  }

  private toPublicUser(user: {
    id: string;
    firstName: string;
    lastName: string;
    firstNameEn?: string | null;
    lastNameEn?: string | null;
    displayName: string;
    studentCode: string | null;
    email: string | null;
    role: Role;
    level: string | null;
    avatarUrl?: string | null;
  }) {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      firstNameEn: user.firstNameEn ?? null,
      lastNameEn: user.lastNameEn ?? null,
      displayName: user.displayName,
      studentCode: user.studentCode,
      email: user.email,
      role: user.role,
      level:
        user.role === Role.STUDENT ? normalizeStudentLevel(user.level) : null,
      avatarUrl: user.avatarUrl ?? null,
    };
  }
}
