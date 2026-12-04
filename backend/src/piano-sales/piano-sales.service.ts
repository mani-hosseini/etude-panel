import { Injectable, NotFoundException } from '@nestjs/common';
import { PianoKind, type PianoSale } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePianoSaleDto,
  type PianoKindDto,
} from './dto/piano-sales.dto';

const KIND_TO_DB: Record<PianoKindDto, PianoKind> = {
  upright: PianoKind.UPRIGHT,
  grand: PianoKind.GRAND,
  digital: PianoKind.DIGITAL,
};

const KIND_FROM_DB: Record<PianoKind, PianoKindDto> = {
  UPRIGHT: 'upright',
  GRAND: 'grand',
  DIGITAL: 'digital',
};

function dateOnly(iso: string) {
  return new Date(`${iso}T00:00:00.000Z`);
}

function toIsoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

function mapSale(sale: PianoSale) {
  return {
    id: sale.id,
    firstName: sale.firstName,
    lastName: sale.lastName,
    phone: sale.phone,
    address: sale.address,
    soldAt: toIsoDate(sale.soldAt),
    price: Number(sale.price),
    kind: KIND_FROM_DB[sale.kind],
    brand: sale.brand,
    model: sale.model,
    color: sale.color,
    serial: sale.serial,
    notes: sale.notes,
    createdAt: sale.createdAt.toISOString(),
  };
}

@Injectable()
export class PianoSalesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const sales = await this.prisma.pianoSale.findMany({
      orderBy: [{ soldAt: 'desc' }, { createdAt: 'desc' }],
    });
    return { sales: sales.map(mapSale) };
  }

  async create(dto: CreatePianoSaleDto) {
    const sale = await this.prisma.pianoSale.create({
      data: {
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone.trim(),
        address: dto.address.trim(),
        soldAt: dateOnly(dto.soldAt),
        price: BigInt(dto.price),
        kind: KIND_TO_DB[dto.kind],
        brand: dto.brand.trim(),
        model: dto.model.trim(),
        color: dto.color?.trim() ?? '',
        serial: dto.serial?.trim() ?? '',
        notes: dto.notes?.trim() ?? '',
      },
    });
    return mapSale(sale);
  }

  async remove(id: string) {
    const existing = await this.prisma.pianoSale.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('این فروش پیدا نشد.');
    }
    await this.prisma.pianoSale.delete({ where: { id } });
    return { deleted: true };
  }
}
