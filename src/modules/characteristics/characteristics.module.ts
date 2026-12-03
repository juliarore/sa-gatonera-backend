import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminCharacteristicsController } from './controllers/admin-characteristics.controller';
import { Characteristic } from './entities/characteristic.entity';
import { CharacteristicsService } from './characteristics.service';

@Module({
  imports: [TypeOrmModule.forFeature([Characteristic])],
  controllers: [AdminCharacteristicsController],
  providers: [CharacteristicsService],
  exports: [CharacteristicsService],
})
export class CharacteristicsModule {}
