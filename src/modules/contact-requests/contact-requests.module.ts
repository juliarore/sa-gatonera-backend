import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactRequestsService } from './contact-requests.service';
import { AdminContactRequestsController } from './controllers/admin-contact-requests.controller';
import { PublicContactRequestsController } from './controllers/public-contact-requests.controller';
import { ContactRequest } from './entities/contact-request.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ContactRequest])],
  controllers: [
    AdminContactRequestsController,
    PublicContactRequestsController,
  ],
  providers: [ContactRequestsService],
})
export class ContactRequestsModule {}
