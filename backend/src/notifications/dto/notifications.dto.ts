import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export const NOTIFICATION_AUDIENCES = [
  'ALL',
  'STUDENTS',
  'TEACHERS',
  'ADMINS',
  'USER',
  'TEACHER_STUDENTS',
  'COURSE',
] as const;
export type NotificationAudience = (typeof NOTIFICATION_AUDIENCES)[number];

function trim(value: unknown) {
  return typeof value === 'string' ? value.trim() : value;
}

export class PushKeysDto {
  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  p256dh!: string;

  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  auth!: string;
}

export class SubscribePushDto {
  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(12)
  @MaxLength(2048)
  endpoint!: string;

  @ApiProperty({ type: PushKeysDto })
  @ValidateNested()
  @Type(() => PushKeysDto)
  keys!: PushKeysDto;
}

export class UnsubscribePushDto {
  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(12)
  @MaxLength(2048)
  endpoint!: string;
}

export class ListNotificationsQueryDto extends PaginationQueryDto {}

export class NotificationStatusQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(2048)
  endpoint?: string;
}

export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  assignments?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  teacherFeedback?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  classReminders?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  dailyPractice?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  academyAnnouncements?: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 23 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(23)
  practiceHour?: number;
}

export class SendNotificationDto {
  @ApiProperty({ example: 'جلسه فردا' })
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiProperty({ example: 'کلاس پیانو ساعت ۱۶ برگزار می‌شود.' })
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  body!: string;

  @ApiPropertyOptional({ example: '/dashboard' })
  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(512)
  url?: string;

  @ApiProperty({ enum: NOTIFICATION_AUDIENCES })
  @IsIn(NOTIFICATION_AUDIENCES, { message: 'مخاطب اعلان را درست انتخاب کنید.' })
  audience!: NotificationAudience;

  @ApiPropertyOptional()
  @ValidateIf((dto: SendNotificationDto) => dto.audience === 'USER')
  @IsUUID('4', { message: 'شناسهٔ کاربر نامعتبر است.' })
  userId?: string;

  @ApiPropertyOptional()
  @ValidateIf((dto: SendNotificationDto) => dto.audience === 'TEACHER_STUDENTS')
  @IsUUID('4', { message: 'شناسهٔ استاد نامعتبر است.' })
  teacherId?: string;

  @ApiPropertyOptional()
  @ValidateIf((dto: SendNotificationDto) => dto.audience === 'COURSE')
  @IsUUID('4', { message: 'شناسهٔ دوره نامعتبر است.' })
  courseId?: string;

  @ApiPropertyOptional({ example: '2026-12-20T16:00:00.000Z' })
  @IsOptional()
  @IsISO8601({}, { message: 'زمان ارسال نامعتبر است.' })
  scheduledAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  confirmPublic?: boolean;
}

export class UpdateNotificationFlagsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  schedulerEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  publicSendEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  testMode?: boolean;
}

export class UpdateNotificationTesterDto {
  @ApiProperty()
  @IsUUID('4', { message: 'شناسهٔ کاربر نامعتبر است.' })
  userId!: string;

  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;
}
