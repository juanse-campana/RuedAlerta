import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ApiExceptionFilter } from './common/http/api-exception.filter';
import { requestIdMiddleware } from './common/http/request-id.middleware';
import { SuccessEnvelopeInterceptor } from './common/http/success-envelope.interceptor';
import { createValidationException } from './common/http/validation-error';

export function configureHttpApplication(
  app: INestApplication,
  corsOrigins: readonly string[],
): void {
  app.setGlobalPrefix('api/v1');
  app.use(requestIdMiddleware);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
      exceptionFactory: createValidationException,
    }),
  );
  app.useGlobalInterceptors(new SuccessEnvelopeInterceptor());
  app.useGlobalFilters(new ApiExceptionFilter());

  if (corsOrigins.length > 0) {
    app.enableCors({ origin: [...corsOrigins] });
  }
}
