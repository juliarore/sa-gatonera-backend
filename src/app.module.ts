import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './common/config/env.validation';
import {
  LOGIN_RATE_LIMIT,
  RATE_LIMIT_ERROR_MESSAGE,
} from './common/constants/rate-limit.constants';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { AdoptionRequestsModule } from './modules/adoption-requests/adoption-requests.module';
import { CatImagesModule } from './modules/cat-images/cat-images.module';
import { CatsModule } from './modules/cats/cats.module';
import { CharacteristicsModule } from './modules/characteristics/characteristics.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ContactRequestsModule } from './modules/contact-requests/contact-requests.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot({
      throttlers: [LOGIN_RATE_LIMIT],
      errorMessage: RATE_LIMIT_ERROR_MESSAGE,
    }),
    DatabaseModule,
    UsersModule,
    AuthModule,
    CatsModule,
    CatImagesModule,
    CharacteristicsModule,
    AdoptionRequestsModule,
    ContactRequestsModule,
    DashboardModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
