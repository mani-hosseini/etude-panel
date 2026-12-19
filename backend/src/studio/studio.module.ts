import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { StudentPracticeController } from './student-practice.controller';
import { StudioController } from './studio.controller';
import { StudioService } from './studio.service';

@Module({
  imports: [NotificationsModule],
  controllers: [StudioController, StudentPracticeController],
  providers: [StudioService],
  exports: [StudioService],
})
export class StudioModule {}
