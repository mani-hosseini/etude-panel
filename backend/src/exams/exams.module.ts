import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminExamsController } from './admin-exams.controller';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';

@Module({
  imports: [NotificationsModule],
  controllers: [ExamsController, AdminExamsController],
  providers: [ExamsService],
})
export class ExamsModule {}
