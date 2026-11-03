import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') message = body;
      else if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        const error = record.error;
        if (error && typeof error === 'object') {
          const nested = error as Record<string, unknown>;
          if (typeof nested.message === 'string') message = nested.message;
          details = nested.details;
        } else if (typeof record.message === 'string') {
          message = record.message;
          details = record.details;
        } else if (Array.isArray(record.message)) {
          message = 'Validation failed';
          details = record.message;
        }
      }
    } else if (exception instanceof multer.MulterError) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.code === 'LIMIT_FILE_SIZE' ? 'PDF exceeds 5MB limit' : exception.message;
    } else if (exception instanceof mongoose.Error.ValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Validation failed';
      details = Object.fromEntries(Object.entries(exception.errors).map(([key, value]) => [key, value.message]));
    } else if (exception instanceof mongoose.Error.CastError) {
      status = HttpStatus.BAD_REQUEST;
      message = `Invalid ${exception.path}: ${exception.value}`;
    } else if (isDuplicateKeyError(exception)) {
      status = HttpStatus.CONFLICT;
      message = 'Duplicate key';
      details = exception.keyValue;
    } else if (exception instanceof Error) {
      message = exception.message || message;
    }

    if (status === HttpStatus.TOO_MANY_REQUESTS && !message) {
      message = 'Too many requests - please retry later.';
    }
    if (status >= 500) {
      console.error(`[${request.method} ${request.originalUrl}]`, exception);
    }
    response.status(status).json({
      error: {
        message,
        ...(details ? { details } : {}),
        ...(process.env.NODE_ENV === 'production' ? {} : { stack: exception instanceof Error ? exception.stack : undefined }),
      },
    });
  }
}

function isDuplicateKeyError(value: unknown): value is { code: number; keyValue?: Record<string, unknown> } {
  return !!value && typeof value === 'object' && 'code' in value && (value as { code: unknown }).code === 11000;
}
