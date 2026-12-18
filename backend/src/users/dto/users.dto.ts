import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  ENGLISH_NAME_PATTERN,
  PERSIAN_NAME_PATTERN,
} from '../../common/utils/mappers';

export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ description: 'true | false' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '8', description: 'فیلتر سطح هنرجو از ۱ تا ۱۰' })
  @IsOptional()
  @IsIn(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], {
    message: 'سطح باید بین ۱ تا ۱۰ باشد.',
  })
  level?: string;

  @ApiPropertyOptional({
    description: 'هنرجوهایی که در دورهٔ این استاد ثبت‌نام شده‌اند',
  })
  @IsOptional()
  @IsUUID('4', { message: 'شناسهٔ استاد نامعتبر است.' })
  teacherId?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'آوا' })
  @IsOptional()
  @IsString()
  @Matches(PERSIAN_NAME_PATTERN, {
    message: 'نام باید فارسی و بین ۲ تا ۸۰ کاراکتر باشد. پرانتز مجاز است.',
  })
  firstName?: string;

  @ApiPropertyOptional({ example: 'محمدی' })
  @IsOptional()
  @IsString()
  @Matches(PERSIAN_NAME_PATTERN, {
    message: 'نام خانوادگی باید فارسی و بین ۲ تا ۸۰ کاراکتر باشد. پرانتز مجاز است.',
  })
  lastName?: string;

  @ApiPropertyOptional({ example: 'Ava', nullable: true })
  @Transform(({ value }) => {
    if (value == null) return value;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().replace(/\s+/g, ' ');
    return trimmed ? trimmed : null;
  })
  @IsOptional()
  @ValidateIf((_, value) => value != null)
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(ENGLISH_NAME_PATTERN, {
    message: 'نام انگلیسی باید با حروف لاتین باشد.',
  })
  firstNameEn?: string | null;

  @ApiPropertyOptional({ example: 'Mohammadi', nullable: true })
  @Transform(({ value }) => {
    if (value == null) return value;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim().replace(/\s+/g, ' ');
    return trimmed ? trimmed : null;
  })
  @IsOptional()
  @ValidateIf((_, value) => value != null)
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  @Matches(ENGLISH_NAME_PATTERN, {
    message: 'نام خانوادگی انگلیسی باید با حروف لاتین باشد.',
  })
  lastNameEn?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ example: '1', description: 'سطح هنرجو از ۱ تا ۱۰' })
  @IsOptional()
  @IsIn(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], {
    message: 'سطح باید بین ۱ تا ۱۰ باشد.',
  })
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 'ET-1405-ABCD' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  studentCode?: string;

  @ApiPropertyOptional({ example: '09121234567' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @ApiPropertyOptional({ example: '0012345678' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  nationalId?: string;

  @ApiPropertyOptional({ example: 'تهران، خیابان ولیعصر' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({ description: 'رمز عبور جدید' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;

  @ApiPropertyOptional({ example: 'استاد پیانو' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: 'پیانو' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  instrument?: string;

  @ApiPropertyOptional({ example: 'استودیو ۳' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  room?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'NewPass123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

export class EnrollCourseDto {
  @ApiProperty({ description: 'slug یا uuid دوره', example: 'theory-basics' })
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @ApiPropertyOptional({
    example: ['یکشنبه'],
    description: 'روزهایی که این هنرجو در این دوره کلاس دارد',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  classDays?: string[];
}

export class UpdateEnrollmentDaysDto {
  @ApiProperty({ example: ['یکشنبه'] })
  @IsArray()
  @ArrayMinSize(1, { message: 'حداقل یک روز کلاس برای این هنرجو انتخاب کنید.' })
  @IsString({ each: true })
  classDays!: string[];
}
