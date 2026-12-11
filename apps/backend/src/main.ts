import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SafeJsonLogger } from './common/logging/safe-json-logger';
import { AppModule } from './app.module';
import { configureHttpApplication } from './http-application';

const logger = new SafeJsonLogger();

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    logger,
  });
  const config = app.get(ConfigService);

  app.useLogger(logger);
  configureHttpApplication(app, config.getOrThrow<string[]>('CORS_ORIGINS'));

  await app.listen(
    config.getOrThrow<number>('PORT'),
    config.getOrThrow<string>('HOST'),
  );
}

void bootstrap().catch(() => {
  logger.error({
    event: 'application_startup_failed',
  });
  process.exitCode = 1;
});
