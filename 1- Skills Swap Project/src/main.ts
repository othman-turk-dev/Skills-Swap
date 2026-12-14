import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { join } from 'node:path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Enable CORS for frontend requests
  app.enableCors({
    origin: '*',
//     origin: [
//   'https://gkfp9tdk-4173.eun1.devtunnels.ms',
// ],
//     credentials: true,
//     allowedHeaders: [
//       'Content-Type',
//       'Authorization',
//       'ngrok-skip-browser-warning',
//     ],
  });

  // Serve static photos
  app.useStaticAssets(join(process.cwd(), 'photo'), {
    prefix: '/photo/',
  });

  app.useStaticAssets(join(process.cwd(), 'Files'), {
    prefix: '/Files/',
  });

  // Global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Start the server
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}

bootstrap();