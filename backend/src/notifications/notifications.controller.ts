import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/auth.decorators';
import { NoStoreInterceptor } from './no-store.interceptor';
import {
  ListNotificationsQueryDto,
  NotificationStatusQueryDto,
  SubscribePushDto,
  UnsubscribePushDto,
  UpdateNotificationPreferenceDto,
} from './dto/notifications.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseInterceptors(NoStoreInterceptor)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'کلید عمومی اعلان پوش' })
  vapidPublicKey() {
    return this.notifications.vapidPublicKey();
  }

  @Post('subscribe')
  @ApiOperation({ summary: 'ثبت دستگاه برای اعلان پوش' })
  subscribe(
    @CurrentUser() user: AuthUser,
    @Body() dto: SubscribePushDto,
    @Req() req: Request,
  ) {
    return this.notifications.subscribe(
      user.id,
      dto,
      req.headers['user-agent'],
    );
  }

  @Post('unsubscribe')
  @ApiOperation({ summary: 'لغو اشتراک اعلان پوش' })
  unsubscribe(@CurrentUser() user: AuthUser, @Body() dto: UnsubscribePushDto) {
    return this.notifications.unsubscribe(user.id, dto.endpoint);
  }

  @Post('test')
  @ApiOperation({ summary: 'ارسال اعلان آزمایشی به خود کاربر' })
  test(@CurrentUser() user: AuthUser) {
    return this.notifications.sendTest(user.id);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'تعداد اعلان‌های نخوانده' })
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user.id);
  }

  @Get('status')
  @ApiOperation({
    summary: 'وضعیت دستگاه و تاریخچه اعلان کاربر، مستقل از اشتراک پوش',
  })
  status(
    @CurrentUser() user: AuthUser,
    @Query() query: NotificationStatusQueryDto,
  ) {
    return this.notifications.status(user.id, query.endpoint);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'تنظیمات اعلان کاربر' })
  preferences(@CurrentUser() user: AuthUser) {
    return this.notifications.getPreferences(user.id);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'به‌روزرسانی تنظیمات اعلان' })
  updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateNotificationPreferenceDto,
  ) {
    return this.notifications.updatePreferences(user.id, dto);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'خواندن همه اعلان‌ها' })
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.id);
  }

  @Get()
  @ApiOperation({ summary: 'فهرست اعلان‌های کاربر' })
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListNotificationsQueryDto,
  ) {
    return this.notifications.list(user.id, query);
  }

  @Patch(':id/click')
  @ApiOperation({ summary: 'ثبت کلیک روی اعلان' })
  markClicked(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.markClicked(user.id, id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'ثبت خوانده شدن اعلان' })
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.markRead(user.id, id);
  }
}
