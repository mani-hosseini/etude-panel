import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PianoSalesAuthGuard } from './piano-sales.auth';
import { PianoSalesController } from './piano-sales.controller';
import { PianoSalesService } from './piano-sales.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('jwt.accessSecret'),
      }),
    }),
  ],
  controllers: [PianoSalesController],
  providers: [PianoSalesService, PianoSalesAuthGuard],
})
export class PianoSalesModule {}
