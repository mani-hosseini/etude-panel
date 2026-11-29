import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PERSIAN_NAME_PATTERN } from '../../common/utils/mappers';

export class UpdateProfileDto {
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

  @ApiPropertyOptional({ description: 'رمز عبور جدید (اختیاری)' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;
}
