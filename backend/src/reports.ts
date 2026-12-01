import { BadRequestException, Controller, Get, Injectable, Logger, Query, Req, UseGuards } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { OptionalDelivery } from './delivery';
import { AuthGuard, UserRequest } from './auth';
import { day, dayKey, hour, PrismaService, startOfDay } from './shared';

@Injectable()
export class ActivityReport {
  constructor(private readonly db: PrismaService) {}

  async daily(userId: string, from: string, to: string) {
    const start = startOfDay(from);
    const end = startOfDay(to);
    if (+end < +start || +end - +start > 366 * day) throw new BadRequestException('Geçersiz rapor aralığı.');
    const rows = new Map<string, { day: string; completed: number; sent: number; responded: number }>();
    const cursor = new Date(from + 'T00:00:00Z');
    while (cursor.toISOString().slice(0, 10) <= to) {
      const key = cursor.toISOString().slice(0, 10);
      rows.set(key, { day: key, completed: 0, sent: 0, responded: 0 });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    const logs = await this.db.taskStatusLog.findMany({
      where: { task: { userId: userId }, changedAt: { gte: start, lt: startOfDay(cursor.toISOString().slice(0, 10)) },
        toStatus: { in: ['RESOLVED', 'SENT_TO_COMPANY', 'MET', 'REJECTED'] } },
      select: { changedAt: true, toStatus: true, fromStatus: true },
    });
    for (const log of logs) {
      const row = rows.get(dayKey(log.changedAt));
      if (!row) continue;
      if (log.toStatus === 'RESOLVED') row.completed++;
      if (log.toStatus === 'SENT_TO_COMPANY') row.sent++;
      if (log.fromStatus === 'SENT_TO_COMPANY' && ['MET', 'REJECTED', 'RESOLVED'].includes(log.toStatus)) row.responded++;
    }
    return [...rows.values()];
  }
}

@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private readonly db: PrismaService, private readonly reports: ActivityReport) {}

  @Get('daily')
  async daily(@Req() req: UserRequest, @Query('from') from: string, @Query('to') to: string) {
    return this.reports.daily(req.userId, from, to);
  }

  @Get('status-distribution')
  async distribution(@Req() req: UserRequest) {
    const rows = await this.db.task.groupBy({ by: ['status'], where: { userId: req.userId }, _count: { _all: true } });
    return rows.map(row => ({ status: row.status, count: row._count._all }));
  }

  @Get('company-response-time')
  async responses(@Req() req: UserRequest) {
    const tasks = await this.db.task.findMany({
      where: { userId: req.userId, sentAt: { not: null }, respondedAt: { not: null } },
      select: { sentAt: true, respondedAt: true, company: { select: { id: true, name: true } } },
    });
    const groups = new Map<string, { company: string; total: number; count: number }>();
    for (const task of tasks) {
      if (!task.sentAt || !task.respondedAt) continue;
      const key = task.company?.id ?? '';
      const group = groups.get(key) ?? { company: task.company?.name ?? 'Firmasız', total: 0, count: 0 };
      group.total += (+task.respondedAt - +task.sentAt) / hour;
      group.count++;
      groups.set(key, group);
    }
    return [...groups.values()].map(({ company, total, count }) => ({
      company, avgHours: Math.round(total / count * 10) / 10, count,
    })).sort((a, b) => b.avgHours - a.avgHours);
  }
}

@Injectable()
export class WeeklyReport {
  private readonly logger = new Logger(WeeklyReport.name);

  constructor(private readonly db: PrismaService, private readonly reports: ActivityReport, private readonly delivery: OptionalDelivery) {}

  @Cron('0 0 9 * * 1', { timeZone: 'Europe/Istanbul' })
  async email() {
    if (process.env.WEEKLY_REPORT_EMAIL !== 'true') return;
    const monday = Date.parse(dayKey(new Date()) + 'T00:00:00Z');
    const key = (offset: number) => new Date(monday + offset * day).toISOString().slice(0, 10);
    const from = key(-7);
    const to = key(-1);
    try {
      const user = await this.db.user.findFirst({ select: { id: true } });
      if (!user) return;
      const rows = await this.reports.daily(user.id, from, to);
      await this.delivery.email(user.id, `Haftalık iş raporu · ${from} – ${to}`, rows.map(row =>
        `${row.day} | Tamamlanan: ${row.completed} | Gönderilen: ${row.sent} | Cevap gelen: ${row.responded}`,
      ).join('\n'));
    } catch {
      this.logger.warn('Haftalık iş raporu teslim edilemedi.');
    }
  }
}
