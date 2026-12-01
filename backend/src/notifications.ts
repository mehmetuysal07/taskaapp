import { Body, Controller, Get, Injectable, Logger, OnApplicationBootstrap, Post, Req, UseGuards } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import webpush from 'web-push';
import { z } from 'zod';
import { OptionalDelivery } from './delivery';
import { AuthGuard, UserRequest } from './auth';
import { env, parse, PrismaService } from './shared';

const knownHosts = new Set(['fcm.googleapis.com', 'web.push.apple.com', 'updates.push.services.mozilla.com']);
function validEndpoint(raw: string) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      (knownHosts.has(url.hostname) || url.hostname.endsWith('.notify.windows.com'));
  } catch {
    return false;
  }
}

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly db: PrismaService) {}

  @Get('config')
  config() { return { publicKey: env('VAPID_PUBLIC_KEY') }; }

  @Post('subscribe')
  async subscribe(@Req() req: UserRequest, @Body() body: unknown) {
    const data = parse(z.object({
      endpoint: z.string().max(2048).refine(validEndpoint, 'Push adresi desteklenmiyor.'),
      keys: z.object({
        p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
        auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
      }),
    }), body);
    await this.db.pushSubscription.upsert({
      where: { endpoint: data.endpoint },
      update: { userId: req.userId, ...data.keys },
      create: { userId: req.userId, endpoint: data.endpoint, ...data.keys },
    });
    return { ok: true };
  }

  @Get('upcoming')
  upcoming(@Req() req: UserRequest) {
    return this.db.reminder.findMany({
      where: { status: 'PENDING', task: { userId: req.userId } },
      include: { task: { select: { title: true } } }, orderBy: { scheduledAt: 'asc' }, take: 100,
    });
  }
}

@Injectable()
export class NotificationsScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(NotificationsScheduler.name);
  private running = false;
  constructor(private readonly db: PrismaService, private readonly delivery: OptionalDelivery) {}

  onApplicationBootstrap() {
    webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
    void this.process();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async process() {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date();
      const reminders = await this.db.reminder.findMany({
        where: { status: 'PENDING', scheduledAt: { lte: now }, OR: [{ retryAt: null }, { retryAt: { lte: now } }] },
        orderBy: { scheduledAt: 'asc' }, take: 50,
      });
      for (const reminder of reminders) {
        const claimed = await this.db.reminder.updateMany({
          where: { id: reminder.id, status: 'PENDING', OR: [{ retryAt: null }, { retryAt: { lte: now } }] },
          data: { retryAt: new Date(Date.now() + 300_000) },
        });
        if (!claimed.count) continue;
        const current = await this.db.reminder.findFirst({
          where: { id: reminder.id, status: 'PENDING' }, include: { task: true },
        });
        if (!current) continue;
        const where = { id: current.id, status: 'PENDING' };
        if (current.task.status !== 'SENT_TO_COMPANY') {
          await this.db.reminder.updateMany({ where, data: { status: 'CANCELLED' } });
          continue;
        }
        let delivered = false;
        try {
          if (current.channel === 'EMAIL') {
            delivered = await this.delivery.email(current.task.userId, 'Görev hatırlatması', current.message);
          } else if (current.channel === 'TELEGRAM') {
            delivered = await this.delivery.telegram(current.message);
          } else if (current.channel === 'PUSH') {
            delivered = await this.push(current);
          }
        } catch {
          this.logger.warn(current.channel + ' hatırlatması teslim edilemedi.');
        }
        await this.db.reminder.updateMany({
          where,
          data: delivered ? { status: 'SENT', sentAt: new Date() } : { retryAt: new Date(Date.now() + 300_000) },
        });
      }
    } catch (error) {
      this.logger.error('Hatırlatmalar işlenemedi.', error instanceof Error ? error.stack : undefined);
    } finally {
      this.running = false;
    }
  }

  private async push(current: { id: string; message: string; taskId: string; task: { userId: string } }) {
    const subscriptions = await this.db.pushSubscription.findMany({ where: { userId: current.task.userId } });
    const delivered = await Promise.all(subscriptions.map(async subscription => {
      if (!validEndpoint(subscription.endpoint)) return false;
      try {
        await webpush.sendNotification({
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        }, JSON.stringify({ title: 'Görev hatırlatması', body: current.message, id: current.id, url: '/tasks/' + current.taskId }), { timeout: 5000 });
        return true;
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await this.db.pushSubscription.deleteMany({ where: { id: subscription.id } });
        return false;
      }
    }));
    return delivered.includes(true);
  }
}
