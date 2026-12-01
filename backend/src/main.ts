import 'dotenv/config';
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthController, AuthGuard } from './auth';
import { PrismaService } from './shared';
import { CompaniesController, DashboardController, PersonnelController, TasksController } from './tasks';
import { NotificationsController, NotificationsScheduler } from './notifications';
import { ActivityReport, ReportsController, WeeklyReport } from './reports';
import { OptionalDelivery } from './delivery';
import { BackupScheduler } from './backup-scheduler';

@Module({
  imports: [JwtModule.register({}), ScheduleModule.forRoot()],
  controllers: [AuthController, TasksController, CompaniesController, DashboardController, PersonnelController, NotificationsController, ReportsController],
  providers: [PrismaService, AuthGuard, NotificationsScheduler, OptionalDelivery, ActivityReport, WeeklyReport, BackupScheduler],
})
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  if (process.env.FRONTEND_ORIGIN) app.enableCors({ origin: process.env.FRONTEND_ORIGIN, credentials: true });
  await app.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1');
}
void bootstrap();
