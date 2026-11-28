import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AdoptionRequestsModule } from './modules/adoption-requests/adoption-requests.module';
import { CatImagesModule } from './modules/cat-images/cat-images.module';
import { CatsModule } from './modules/cats/cats.module';
import { CharacteristicsModule } from './modules/characteristics/characteristics.module';
import { ContactRequestsModule } from './modules/contact-requests/contact-requests.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    CatsModule,
    CatImagesModule,
    CharacteristicsModule,
    AdoptionRequestsModule,
    ContactRequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
