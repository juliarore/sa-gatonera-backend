import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdoptionRequest } from '../adoption-requests/entities/adoption-request.entity';
import { CatsModule } from '../cats/cats.module';
import { Cat } from '../cats/entities/cat.entity';
import { ContactRequest } from '../contact-requests/entities/contact-request.entity';
import { AdminDashboardController } from './controllers/admin-dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cat, AdoptionRequest, ContactRequest]),
    CatsModule,
  ],
  controllers: [AdminDashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
