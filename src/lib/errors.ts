export class AppError extends Error {
  constructor(
    public statusCode: number,
    public errorCode: string,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, 'NOT_FOUND', `${resource} tidak ditemukan`);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Token tidak valid atau kadaluarsa') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki akses') {
    super(403, 'FORBIDDEN', message);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(422, 'VALIDATION_ERROR', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}

export class StateTransitionError extends AppError {
  constructor(from: string, to: string) {
    super(422, 'INVALID_TRANSITION', `Transisi dari ${from} ke ${to} tidak valid`);
  }
}
