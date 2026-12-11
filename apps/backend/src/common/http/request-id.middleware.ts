import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

export type RequestWithId = Request & { requestId?: string };

const requestLogger = new Logger('HttpRequest');

export const requestIdMiddleware: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  const requestId = randomUUID();
  const correlatedRequest = request as RequestWithId;
  correlatedRequest.requestId = requestId;
  response.setHeader('X-Request-ID', requestId);

  const startedAt = Date.now();
  response.once('finish', () => {
    requestLogger.log({
      event: 'http_request_completed',
      requestId,
      method: request.method,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
    });
  });

  next();
};
