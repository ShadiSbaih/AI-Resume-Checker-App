import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AnalyticsController } from './analytics/analytics.controller';
import { AnalyticsService } from './analytics/analytics.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { AnalysisRateLimitGuard, AuthRateLimitGuard } from './common/rate-limit.guard';
import { HealthController } from './health/health.controller';
import { ResumesController } from './resumes/resumes.controller';
import { ResumesService } from './resumes/resumes.service';

@Module({
  controllers: [AuthController, ResumesController, AnalyticsController, HealthController],
  imports: [JwtModule.register({ secret: 'openapi-generation-only' })],
  providers: [
    { provide: AuthService, useValue: {} },
    { provide: ResumesService, useValue: {} },
    { provide: AnalyticsService, useValue: {} },
    { provide: ConfigService, useValue: { get: (_key: string, defaultValue?: unknown) => defaultValue } },
    { provide: getModelToken('User'), useValue: {} },
    JwtAuthGuard,
    AuthRateLimitGuard,
    AnalysisRateLimitGuard,
    { provide: getConnectionToken(), useValue: { readyState: 1 } },
  ],
})
class OpenApiGenerationModule {}

async function generate(): Promise<void> {
  const app = await NestFactory.create(OpenApiGenerationModule, { logger: false, abortOnError: false });
  app.setGlobalPrefix('api');
  const config = new DocumentBuilder()
    .setTitle('AI Resume Checker API')
    .setDescription('API contract for the AI Resume Checker application')
    .setVersion('1.0.0')
    .addCookieAuth(process.env.COOKIE_NAME || 'arr_token')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  await writeFile(resolve(__dirname, '../openapi.json'), `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
}

void generate().catch((error: unknown) => {
  console.error('Failed to generate OpenAPI document', error);
  process.exitCode = 1;
});
