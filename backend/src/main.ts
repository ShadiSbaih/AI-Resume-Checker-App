import 'reflect-metadata';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException, ValidationPipe, type INestApplication } from '@nestjs/common';
import type { Express, NextFunction, Request, Response } from 'express';
import type { CorsOptions } from 'cors';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/exception.filter';

export async function createApplication() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  return configureApplication(app);
}

export function configureApplication(app: INestApplication): INestApplication {
  const config = app.get(ConfigService);
  const origins = (config.get<string>('CLIENT_ORIGIN') || 'http://localhost:5173,http://localhost:5174')
    .split(',').map((origin) => origin.trim()).filter(Boolean);

  app.setGlobalPrefix('api');
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);
  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      if (!origin || origins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  };
  app.enableCors(corsOptions);
  app.use(json({ limit: '1mb' }));
  app.use(urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use((request: Request, _response: Response, next: NextFunction) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return next();
    const origin = request.get('origin');
    if (origin && !origins.includes(origin)) return next(new ForbiddenException('Request origin is not allowed'));
    next();
  });
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    exceptionFactory: (errors) => new BadRequestException({
      message: 'Validation failed',
      details: errors.map((error) => ({ property: error.property, constraints: error.constraints })),
    }),
  }));
  app.useGlobalFilters(new ApiExceptionFilter());
  return app;
}

async function bootstrap(): Promise<void> {
  const app = await createApplication();
  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 8000);
  await app.listen(port);
  console.log(`Server listening on http://localhost:${port} (${config.get('NODE_ENV', 'development')})`);
}

if (require.main === module) void bootstrap();
