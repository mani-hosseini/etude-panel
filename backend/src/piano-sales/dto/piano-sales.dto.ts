import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const PIANO_KINDS = ['upright', 'grand', 'digital'] as const;
export type PianoKindDto = (typeof PIANO_KINDS)[number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^\+?\d{8,15}$/;

export class CreatePianoSaleDto {
  @ApiProperty({ example: 'سارا' })
  @IsString()
  @MinLength(1, { message: 'نام را وارد کنید.' })
  @MaxLength(40)
  firstName!: string;

  @ApiProperty({ example: 'نوری' })
  @IsString()
  @MinLength(1, { message: 'نام خانوادگی را وارد کنید.' })
  @MaxLength(40)
  lastName!: string;

  @ApiProperty({ example: '09121234567' })
  @IsString()
  @Matches(PHONE, { message: 'شماره تلفن را کامل وارد کنید.' })
  phone!: string;

  @ApiProperty({ example: 'تهران، زعفرانیه، پلاک ۱۸' })
  @IsString()
  @MinLength(5, { message: 'آدرس را کامل‌تر بنویسید.' })
  @MaxLength(500)
  address!: string;

  @ApiProperty({ example: '2026-12-04' })
  @Matches(ISO_DATE, { message: 'تاریخ فروش نامعتبر است.' })
  soldAt!: string;

  @ApiProperty({ example: 285000000 })
  @IsInt({ message: 'قیمت فروش را به تومان وارد کنید.' })
  @Min(1, { message: 'قیمت فروش را به تومان وارد کنید.' })
  @Max(9_999_999_999_999)
  price!: number;

  @ApiProperty({ enum: PIANO_KINDS, example: 'upright' })
  @IsIn(PIANO_KINDS, { message: 'نوع ساز را انتخاب کنید.' })
  kind!: PianoKindDto;

  @ApiProperty({ example: 'Yamaha' })
  @IsString()
  @MinLength(1, { message: 'برند ساز را وارد کنید.' })
  @MaxLength(80)
  brand!: string;

  @ApiProperty({ example: 'U1' })
  @IsString()
  @MinLength(1, { message: 'مدل ساز را وارد کنید.' })
  @MaxLength(80)
  model!: string;

  @ApiPropertyOptional({ example: 'مشکی براق' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  color?: string;

  @ApiPropertyOptional({ example: 'U1-48219' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  serial?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
