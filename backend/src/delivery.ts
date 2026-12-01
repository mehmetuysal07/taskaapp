import { Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { PrismaService } from './shared';

@Injectable()
export class OptionalDelivery {
  private readonly mail: Transporter | undefined;

  constructor(private readonly db: PrismaService) {
    if (process.env.SMTP_URL && process.env.SMTP_FROM) {
      const url = new URL(process.env.SMTP_URL);
      const secure = url.protocol === 'smtps:';
      if (!secure && url.protocol !== 'smtp:') throw new Error('SMTP_URL smtp veya smtps kullanmalı.');
      this.mail = createTransport({
        host: url.hostname, port: url.port ? Number(url.port) : secure ? 465 : 587,
        secure, requireTLS: !secure,
        auth: url.username ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) } : undefined,
        connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
      });
    }
  }

  channels() {
    const channels = ['PUSH'];
    if (this.mail) channels.push('EMAIL');
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) channels.push('TELEGRAM');
    return channels;
  }

  async email(userId: string, subject: string, text: string) {
    if (!this.mail) return false;
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) return false;
    await this.mail.sendMail({ from: process.env.SMTP_FROM, to: user.email, subject, text });
    return true;
  }

  async telegram(text: string) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId || !/^\d+:[\w-]+$/.test(token)) return false;
    const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }), signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  }
}
