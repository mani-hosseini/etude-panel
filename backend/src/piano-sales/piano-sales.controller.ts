import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators';
import { CreatePianoSaleDto } from './dto/piano-sales.dto';
import { PianoSalesAuthGuard } from './piano-sales.auth';
import { PianoSalesService } from './piano-sales.service';

@ApiTags('Admin piano sales')
@ApiBearerAuth()
@Public()
@UseGuards(PianoSalesAuthGuard)
@Controller('admin/piano-sales')
export class PianoSalesController {
  constructor(private readonly sales: PianoSalesService) {}

  @Get()
  @ApiOperation({ summary: 'فهرست پیانوهای فروخته‌شده' })
  list() {
    return this.sales.list();
  }

  @Post()
  @ApiOperation({ summary: 'ثبت فروش پیانو' })
  create(@Body() dto: CreatePianoSaleDto) {
    return this.sales.create(dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'حذف فروش پیانو' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.sales.remove(id);
  }
}
