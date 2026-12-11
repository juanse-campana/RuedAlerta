import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { RequestValidationException } from './validation-error';
import type { RequestWithId } from './request-id.middleware';

interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: { fields: RequestValidationException['fields'] };
  };
}

const errorLogger = new Logger('ApiExceptionFilter');

function safeStatus(exception: unknown): number {
  if (!(exception instanceof HttpException)) {
    return 500;
  }

  const status = exception.getStatus();
  return Number.isInteger(status) && status >= 400 && status <= 599
    ? status
    : 500;
}

function safeErrorCode(status: number, isValidationError: boolean): string {
  if (isValidationError) {
    return 'VALIDATION_ERROR';
  }

  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    default:
      return status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
  }
}

function safeErrorMessage(status: number, isValidationError: boolean): string {
  if (isValidationError) {
    return 'Request validation failed.';
  }

  switch (status) {
    case 400:
      return 'Request is invalid.';
    case 401:
      return 'Authentication is required.';
    case 403:
      return 'Request is not allowed.';
    case 404:
      return 'Resource was not found.';
    case 409:
      return 'Request conflicts with the current state.';
    default:
      return status >= 500
        ? 'An internal error occurred.'
        : 'Request could not be completed.';
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const status = safeStatus(exception);
    const isValidationError = exception instanceof RequestValidationException;
    const requestId = request.requestId ?? randomUUID();

    response.setHeader('X-Request-ID', requestId);

    const error: ApiErrorBody['error'] = {
      code: safeErrorCode(status, isValidationError),
      message: safeErrorMessage(status, isValidationError),
      requestId,
      ...(isValidationError ? { details: { fields: exception.fields } } : {}),
    };

    errorLogger.error({
      event: 'http_request_failed',
      requestId,
      method: (request as Request).method,
      statusCode: status,
      code: error.code,
    });

    response.status(status).json({ error } satisfies ApiErrorBody);
  }
}
