import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  CurrentUser,
  Roles,
  type AuthUser,
} from '../common/decorators/auth.decorators';
import {
  ListNotificationsQueryDto,
  SendNotificationDto,
  UpdateNotificationFlagsDto,
  UpdateNotificationTesterDto,
} from './dto/notifications.dto';
import { NotificationsAdminService } from './notifications.admin.service';
import { NotificationsService } from './notifications.service';
import { NoStoreInterceptor } from './no-store.interceptor';

@ApiTags('Admin Notifications')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@UseInterceptors(NoStoreInterceptor)
@Controller('admin/notifications')
export class AdminNotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly admin: NotificationsAdminService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'آمار مدیریت اعلان‌ها' })
  overview() {
    return this.notifications.overview();
  }

  @Get('history')
  @ApiOperation({ summary: 'تاریخچه ارسال اعلان' })
  history(@Query() query: ListNotificationsQueryDto) {
    return this.notifications.history(query);
  }

  @Post('send')
  @ApiOperation({ summary: 'ارسال اعلان توسط مدیریت' })
  send(@CurrentUser() user: AuthUser, @Body() dto: SendNotificationDto) {
    return this.notifications.sendAdmin(user.id, dto);
  }

  @Get('flags')
  @ApiOperation({ summary: 'وضعیت فلگ‌های اعلان' })
  flags() {
    return this.admin.flags();
  }

  @Patch('flags')
  @ApiOperation({ summary: 'به‌روزرسانی فلگ‌های اعلان' })
  updateFlags(@Body() dto: UpdateNotificationFlagsDto) {
    return this.admin.updateFlags(dto);
  }

  @Get('devices')
  @ApiOperation({ summary: 'فهرست دستگاه‌های پوش' })
  devices(@Query() query: ListNotificationsQueryDto) {
    return this.admin.listDevices(query);
  }

  @Delete('devices/:id')
  @ApiOperation({ summary: 'حذف اشتراک یک دستگاه' })
  removeDevice(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.removeDevice(id);
  }

  @Post('devices/cleanup')
  @ApiOperation({ summary: 'حذف اشتراک کاربران غیرفعال' })
  cleanupDevices() {
    return this.admin.cleanupDevices();
  }

  @Get('testers')
  @ApiOperation({ summary: 'کاربران آزمایشی اعلان' })
  testers() {
    return this.admin.listTesters();
  }

  @Post('testers')
  @ApiOperation({ summary: 'تنظیم کاربر آزمایشی اعلان' })
  setTester(@Body() dto: UpdateNotificationTesterDto) {
    return this.admin.setTester(dto.userId, dto.enabled);
  }
}
