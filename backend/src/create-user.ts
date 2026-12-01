import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from './account';
import { z } from 'zod';

async function main() {
  const email = z.string().email().parse(process.argv[2]?.trim().toLowerCase());
  const password = z.string().min(12).max(256).parse(process.env.TRACKER_PASSWORD);
  const db = new PrismaClient();
  try {
    if (await db.user.count()) throw new Error('Tek kullanıcı hesabı zaten oluşturulmuş.');
    await db.user.create({ data: { email, passwordHash: await hashPassword(password) } });
    console.log('Kullanıcı oluşturuldu.');
  } finally {
    await db.$disconnect();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
