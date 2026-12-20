import { mkdirSync } from 'node:fs';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AUTH_COOKIE_NAME } from './common/constants/auth.constants';
import {
  UPLOADS_DIR,
  UPLOADS_STATIC_OPTIONS,
} from './common/constants/uploads.constants';
import { isSwaggerEnabled } from './common/utils/swagger-enabled';
import { parseTrustProxy } from './common/utils/trust-proxy';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));
  app.use(cookieParser());

  mkdirSync(UPLOADS_DIR, { recursive: true });
  app.useStaticAssets(UPLOADS_DIR, UPLOADS_STATIC_OPTIONS);

  app.enableCors({ origin: process.env.FRONTEND_URL, credentials: true });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (isSwaggerEnabled(process.env.SWAGGER_ENABLED, process.env.NODE_ENV)) {
    const config = new DocumentBuilder()
      .setTitle('Sa Gatonera API')
      .addCookieAuth(AUTH_COOKIE_NAME)
      .build();
    SwaggerModule.setup(
      'api/docs',
      app,
      SwaggerModule.createDocument(app, config),
    );
  }

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
