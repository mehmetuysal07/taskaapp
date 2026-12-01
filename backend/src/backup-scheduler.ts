import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

@Injectable()
export class BackupScheduler {
  private readonly logger = new Logger(BackupScheduler.name);

  @Cron('0 0 3 * * *', { timeZone: 'Europe/Istanbul', waitForCompletion: true })
  async backup() {
    if (process.env.DAILY_BACKUP !== 'true') return;
    try {
      await promisify(execFile)(process.execPath, [resolve(__dirname, '../backup.cjs')], { timeout: 60_000 });
      this.logger.log('SQLite yedeği alındı.');
    } catch {
      this.logger.error('SQLite yedeği alınamadı.');
    }
  }
}
