import { Module } from '@nestjs/common';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

// Agregados y series para los gráficos del panel administrativo.
@Module({
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
