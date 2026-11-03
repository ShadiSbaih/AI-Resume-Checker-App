import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { ResumesModule } from './resumes/resumes.module';

function validateEnvironment(values: Record<string, unknown>): Record<string, unknown> {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((key) => !values[key]);
  if (missing.length) throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  const port = Number(values.PORT || 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port');
  return { ...values, PORT: port };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URI'),
        serverSelectionTimeoutMS: 10_000,
      }),
    }),
    DatabaseModule,
    IntegrationsModule,
    AuthModule,
    ResumesModule,
    AnalyticsModule,
    HealthModule,
  ],
})
export class AppModule {}
