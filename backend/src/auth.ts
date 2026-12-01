import { CanActivate, Controller, ExecutionContext, Injectable, Post, Req, Res, Body, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { checkPassword } from './account';
import { day, env, parse, PrismaService } from './shared';

export type UserRequest = Request & { userId: string };
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const refreshLifetime = 14 * day;
const cookieName = 'tracker_refresh';
const cookieOptions = { httpOnly: true, sameSite: 'strict' as const, secure: process.env.COOKIE_SECURE === 'true', path: '/api/auth' };
function cookie(req: Request) {
  return req.headers.cookie?.split('; ').find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<UserRequest>();
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      const claims = await this.jwt.verifyAsync<{ sub: string }>(token, { secret: env('JWT_SECRET'), algorithms: ['HS256'], audience: 'tracker-access' });
      req.userId = claims.sub;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly db: PrismaService, private readonly jwt: JwtService) {}

  private async tokens(userId: string, id: string) {
    const [accessToken, refresh] = await Promise.all([
      this.jwt.signAsync({ sub: userId }, { secret: env('JWT_SECRET'), expiresIn: '15m', audience: 'tracker-access' }),
      this.jwt.signAsync({ sub: userId, jti: id, nonce: randomUUID() }, {
        secret: env('JWT_REFRESH_SECRET'), expiresIn: '14d', audience: 'tracker-refresh',
      }),
    ]);
    return { accessToken, refresh };
  }

  @Post('login')
  async login(@Body() value: unknown, @Res({ passthrough: true }) res: Response) {
    const { email, password } = parse(z.object({ email: z.string().trim().email(), password: z.string().min(1).max(256) }), value);
    const user = await this.db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || !await checkPassword(password, user.passwordHash)) throw new UnauthorizedException('E-posta veya parola hatalı.');
    const id = randomUUID();
    const { accessToken, refresh } = await this.tokens(user.id, id);
    await this.db.$transaction([
      this.db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
      this.db.session.create({ data: { id, userId: user.id, tokenHash: digest(refresh), expiresAt: new Date(Date.now() + refreshLifetime) } }),
    ]);
    res.cookie(cookieName, refresh, { ...cookieOptions, maxAge: refreshLifetime });
    return { accessToken };
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const previous = cookie(req);
    if (!previous) throw new UnauthorizedException();
    let claims: { sub: string; jti: string };
    try {
      claims = await this.jwt.verifyAsync(previous, { secret: env('JWT_REFRESH_SECRET'), algorithms: ['HS256'], audience: 'tracker-refresh' });
    } catch {
      throw new UnauthorizedException();
    }
    const { accessToken, refresh } = await this.tokens(claims.sub, claims.jti);
    const updated = await this.db.session.updateMany({
      where: { id: claims.jti, userId: claims.sub, tokenHash: digest(previous), expiresAt: { gt: new Date() } },
      data: { tokenHash: digest(refresh), expiresAt: new Date(Date.now() + refreshLifetime) },
    });
    if (!updated.count) throw new UnauthorizedException();
    res.cookie(cookieName, refresh, { ...cookieOptions, maxAge: refreshLifetime });
    return { accessToken };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = cookie(req);
    if (token) await this.db.session.deleteMany({ where: { tokenHash: digest(token) } });
    res.clearCookie(cookieName, cookieOptions);
    return { ok: true };
  }
}
