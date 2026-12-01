import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Prisma, Task } from '@prisma/client';
import { z } from 'zod';
import { OptionalDelivery } from './delivery';
import { AuthGuard, UserRequest } from './auth';
import { dayKey, hour, parse, PrismaService, startOfDay, statuses } from './shared';

const personName = z.string().trim().min(1).max(120);
const taskForm = z.object({
  addedBy: z.string({ required_error: 'Ekleyen personelin adını girin.' }).trim().min(1, 'Ekleyen personelin adını girin.').max(120),
  performedBy: z.string({ required_error: 'İşi yapan personeli seçin.' }).trim().min(1, 'İşi yapan personeli seçin.').max(120),
  workPerformed: z.string({ required_error: 'Yapılan işlemi yazın.' }).trim().min(1, 'Yapılan işlemi yazın.').max(10000),
  title: z.string({ required_error: 'Görev adını girin.' }).trim().min(1, 'Görev adını girin.').max(180),
  description: z.string().trim().max(10000).nullable().optional(),
  companyId: z.string().min(1).nullable().optional(),
});
const createTaskForm = taskForm.extend({ status: z.enum(statuses, { required_error: 'Görev durumunu seçin.' }) });
function normalizeCreateTask(value: unknown) {
  // Forms opened before the work-performed field was introduced only submit a description.
  if (value && typeof value === 'object' && !('workPerformed' in value) &&
      'description' in value && typeof value.description === 'string' && value.description.trim()) {
    return { ...value, workPerformed: value.description };
  }
  return value;
}

const companyForm = z.object({
  name: z.string().trim().min(1).max(180),
  contactEmail: z.string().trim().email().nullable().optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
});
const dateRange = (date: string) => {
  const start = startOfDay(date);
  const next = new Date(date + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  return { gte: start, lt: startOfDay(next.toISOString().slice(0, 10)) };
};

@Controller('tasks')
@UseGuards(AuthGuard)
export class TasksController {
  constructor(private readonly db: PrismaService, private readonly delivery: OptionalDelivery) {}

  @Get()
  list(@Req() req: UserRequest, @Query('status') status?: string, @Query('date') date?: string) {
    return this.db.task.findMany({
      where: { userId: req.userId, status: status ? parse(z.enum(statuses), status) : undefined, createdAt: date ? dateRange(date) : undefined },
      include: { company: true }, orderBy: { updatedAt: 'desc' },
    });
  }

  @Get(':id')
  async one(@Req() req: UserRequest, @Param('id') id: string) {
    const task = await this.db.task.findFirst({
      where: { id, userId: req.userId },
      include: { company: true, statusLogs: { orderBy: { changedAt: 'desc' } } },
    });
    if (!task) throw new NotFoundException('Görev bulunamadı.');
    return task;
  }

  private async verifyCompany(userId: string, id?: string | null) {
    if (id && !await this.db.company.count({ where: { id, userId } })) throw new NotFoundException('Firma bulunamadı.');
  }

  private async verifyPersonnel(userId: string, name?: string) {
    if (name && !await this.db.personnel.count({ where: { userId, name } })) {
      throw new NotFoundException('Seçilen personel bulunamadı.');
    }
  }

  @Post()
  async create(@Req() req: UserRequest, @Body() body: unknown) {
    const { status, ...data } = parse(createTaskForm, normalizeCreateTask(body));
    await Promise.all([
      this.verifyCompany(req.userId, data.companyId),
      this.verifyPersonnel(req.userId, data.performedBy),
    ]);
    return this.db.$transaction(async tx => {
      const now = new Date();
      const task = await tx.task.create({
        data: { ...data, userId: req.userId, status, ...this.statusDates(status, now) },
      });
      await this.recordStatus(tx, task, null, now);
      return task;
    });
  }

  @Patch(':id')
  async update(@Req() req: UserRequest, @Param('id') id: string, @Body() body: unknown) {
    const data = parse(taskForm.partial(), body);
    await Promise.all([this.verifyCompany(req.userId, data.companyId), this.verifyPersonnel(req.userId, data.performedBy)]);
    const result = await this.db.task.updateMany({ where: { id, userId: req.userId }, data });
    if (!result.count) throw new NotFoundException('Görev bulunamadı.');
    return this.one(req, id);
  }

  @Patch(':id/status')
  async changeStatus(@Req() req: UserRequest, @Param('id') id: string, @Body() body: unknown) {
    const { status } = parse(z.object({ status: z.enum(statuses) }), body);
    const task = await this.one(req, id);
    if (task.status === status) return task;
    const now = new Date();
    await this.db.$transaction(async tx => {
      const changed = await tx.task.updateMany({
        where: { id, userId: req.userId, status: task.status },
        data: { status, ...this.statusDates(status, now, task) },
      });
      if (!changed.count) throw new ConflictException('Görevin durumu değişti. Listeyi yenileyip tekrar deneyin.');
      await this.recordStatus(tx, { ...task, status }, task.status, now);
    });
    return this.one(req, id);
  }

  private statusDates(status: typeof statuses[number], now: Date, previous?: Task) {
    if (status === 'SENT_TO_COMPANY') {
      return { sentAt: now, reminderUntil: new Date(+now + 48 * hour), respondedAt: null, completedAt: null };
    }
    const isResponse = status === 'MET' || status === 'REJECTED' || status === 'RESOLVED';
    return {
      completedAt: status === 'RESOLVED' ? now : null,
      ...(previous?.sentAt && !previous.respondedAt && isResponse && { respondedAt: now }),
    };
  }

  private async recordStatus(tx: Prisma.TransactionClient, task: Task, fromStatus: string | null, now: Date) {
    await tx.taskStatusLog.create({
      data: { taskId: task.id, fromStatus, toStatus: task.status, changedAt: now },
    });
    if (task.status !== 'SENT_TO_COMPANY') {
      if (fromStatus === 'SENT_TO_COMPANY') {
        await tx.reminder.updateMany({
          where: { taskId: task.id, status: 'PENDING' }, data: { status: 'CANCELLED' },
        });
      }
      return;
    }
    await tx.reminder.createMany({
      data: this.delivery.channels().flatMap(channel => [0, 12, 24, 36, 48].map(offset => ({
        channel, taskId: task.id, scheduledAt: new Date(+now + offset * hour),
        message: offset ? `“${task.title}” için firmadan dönüş var mı? (${offset}. saat)` : `“${task.title}” firmaya gönderildi.`,
      }))),
    });
  }

  @Delete(':id')
  async remove(@Req() req: UserRequest, @Param('id') id: string) {
    const deleted = await this.db.task.deleteMany({ where: { id, userId: req.userId } });
    if (!deleted.count) throw new NotFoundException('Görev bulunamadı.');
    return { ok: true };
  }
}

@Controller('companies')
@UseGuards(AuthGuard)
export class CompaniesController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  list(@Req() req: UserRequest) {
    return this.db.company.findMany({ where: { userId: req.userId }, orderBy: { name: 'asc' }, include: { _count: { select: { tasks: true } } } });
  }

  @Post()
  create(@Req() req: UserRequest, @Body() body: unknown) {
    return this.db.company.create({ data: { ...parse(companyForm, body), userId: req.userId } });
  }

  @Patch(':id')
  async update(@Req() req: UserRequest, @Param('id') id: string, @Body() body: unknown) {
    const data = parse(companyForm.partial(), body);
    const result = await this.db.company.updateMany({ where: { id, userId: req.userId }, data });
    if (!result.count) throw new NotFoundException('Firma bulunamadı.');
    return this.db.company.findFirst({ where: { id, userId: req.userId } });
  }
}

@Controller('dashboard')
@UseGuards(AuthGuard)
export class DashboardController {
  constructor(private readonly db: PrismaService) {}

  @Get('summary')
  async summary(@Req() req: UserRequest) {
    const today = dayKey(new Date());
    const range = dateRange(today);
    const userId = req.userId;
    const [todayTasks, waitingTasks, completed, active] = await this.db.$transaction([
      this.db.task.findMany({ where: { userId, createdAt: range }, include: { company: true }, orderBy: { createdAt: 'desc' } }),
      this.db.task.findMany({ where: { userId, status: 'SENT_TO_COMPANY' }, include: { company: true }, orderBy: { reminderUntil: 'asc' } }),
      this.db.task.count({ where: { userId, completedAt: range } }),
      this.db.task.count({ where: { userId, status: 'ANALYZING' } }),
    ]);
    return { today, todayTasks, waitingTasks, completed, active };
  }
}

@Controller('personnel')
@UseGuards(AuthGuard)
export class PersonnelController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  list(@Req() req: UserRequest) {
    return this.db.personnel.findMany({ where: { userId: req.userId }, orderBy: { name: 'asc' } });
  }

  @Post()
  create(@Req() req: UserRequest, @Body() body: unknown) {
    const { name } = parse(z.object({ name: personName }), body);
    const userId = req.userId;
    return this.db.personnel.upsert({ where: { userId_name: { userId, name } }, create: { userId, name }, update: {} });
  }
}
