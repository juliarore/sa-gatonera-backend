import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cat } from '../cats/entities/cat.entity';
import { AdoptionRequestsService } from './adoption-requests.service';
import { AdminAdoptionRequestsController } from './controllers/admin-adoption-requests.controller';
import { PublicAdoptionRequestsController } from './controllers/public-adoption-requests.controller';
import { AdoptionRequest } from './entities/adoption-request.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AdoptionRequest, Cat])],
  controllers: [
    AdminAdoptionRequestsController,
    PublicAdoptionRequestsController,
  ],
  providers: [AdoptionRequestsService],
})
export class AdoptionRequestsModule {}
