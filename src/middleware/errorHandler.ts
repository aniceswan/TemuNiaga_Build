import { Request, Response, NextFunction } from 'express';
import { AppError } from '../lib/errors';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.errorCode,
      message: err.message,
      status_code: err.statusCode,
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan internal',
    status_code: 500,
  });
}
