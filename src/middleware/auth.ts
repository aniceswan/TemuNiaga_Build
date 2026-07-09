import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { UnauthorizedError, ForbiddenError } from '../lib/errors';

export interface AuthPayload {
  userId: string;
  role: string;
  kopdesId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Token tidak ditemukan'));
  }

  try {
    const payload = jwt.verify(header.slice(7), config.JWT_SECRET) as AuthPayload;
    req.user = payload;
    next();
  } catch {
    next(new UnauthorizedError('Token tidak valid atau kadaluarsa'));
  }
}

export function authorize(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new UnauthorizedError());
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError(`Role ${req.user.role} tidak diizinkan`));
    }
    next();
  };
}

export function requireKopdes(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new UnauthorizedError());
  if (req.user.role === 'farmer' || req.user.role === 'operator') {
    if (!req.user.kopdesId) {
      return next(new ForbiddenError('Anda tidak terdaftar di Kopdes manapun'));
    }
  }
  next();
}
