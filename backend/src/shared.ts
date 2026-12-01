import { BadRequestException, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

export const statuses = ['WAITING', 'MET', 'ANALYZING', 'SENT_TO_COMPANY', 'REJECTED', 'RESOLVED'] as const;
export const hour = 3_600_000;
export const day = 24 * hour;
export const timezone = 'Europe/Istanbul';
export const dayKey = (value: Date) => value.toLocaleDateString('sv-SE', { timeZone: timezone });

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException(result.error.issues.map(issue => issue.message));
  return result.data;
}

export function startOfDay(key: string) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new BadRequestException('Tarih YYYY-AA-GG biçiminde olmalı.');
  const utc = new Date(key + 'T00:00:00Z');
  if (!Number.isFinite(+utc) || utc.toISOString().slice(0, 10) !== key) throw new BadRequestException('Geçersiz tarih.');
  const part = new Intl.DateTimeFormat('en', {
    timeZone: timezone, timeZoneName: 'longOffset',
  }).formatToParts(utc).find(item => item.type === 'timeZoneName')?.value;
  return new Date(key + 'T00:00:00' + (part?.slice(3) || 'Z'));
}

export function env(key: string) {
  const value = process.env[key];
  if (!value) throw new Error(key + ' ortam değişkeni eksik.');
  return value;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
    await this.$queryRaw`PRAGMA journal_mode = WAL`;
    await this.$executeRaw`PRAGMA foreign_keys = ON`;
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
