import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/decorators/auth.decorators';

type AccessPayload = { sub?: string; type?: string };

@Injectable()
export class PianoSalesAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<
      Request & { user?: AuthUser }
    >();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : '';
    if (!token) {
      throw new UnauthorizedException('احراز هویت لازم است.');
    }

    const local = await this.localAdmin(token);
    if (local) {
      request.user = local;
      return true;
    }

    const remote = await this.remoteAdmin(authorization!);
    if (remote) {
      request.user = remote;
      return true;
    }

    throw new UnauthorizedException('توکن نامعتبر است.');
  }

  private async localAdmin(token: string): Promise<AuthUser | null> {
    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token);
      if (payload.type !== 'access' || !payload.sub) return null;
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          role: true,
          firstName: true,
          lastName: true,
          displayName: true,
          studentCode: true,
          email: true,
          isActive: true,
        },
      });
      if (!user?.isActive || user.role !== Role.ADMIN) return null;
      return {
        id: user.id,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        displayName: user.displayName,
        studentCode: user.studentCode,
        email: user.email,
      };
    } catch {
      return null;
    }
  }

  private async remoteAdmin(authorization: string): Promise<AuthUser | null> {
    const url = this.config.get<string>('authIntrospectUrl')?.trim();
    if (!url) return null;
    try {
      const response = await fetch(url, {
        headers: { Authorization: authorization, Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const body = (await response.json()) as {
        data?: { id?: string; role?: string; displayName?: string; email?: string | null };
      };
      if (body.data?.role !== 'ADMIN' || !body.data.id) return null;
      return {
        id: body.data.id,
        role: Role.ADMIN,
        firstName: '',
        lastName: '',
        displayName: body.data.displayName ?? 'مدیر',
        studentCode: null,
        email: body.data.email ?? null,
      };
    } catch {
      return null;
    }
  }
}
