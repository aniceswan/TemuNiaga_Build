import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../../config/database';
import { config } from '../../config/env';
import { UnauthorizedError, ValidationError, NotFoundError } from '../../lib/errors';

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) throw new ValidationError('Phone dan password wajib diisi');

    const user = await db('users').where({ phone }).first();
    if (!user) throw new UnauthorizedError('Phone atau password salah');
    if (user.verification_status === 'suspended') throw new UnauthorizedError('Akun Anda dinonaktifkan');

    const valid = await bcrypt.compare(password, user.password_hash || '');
    if (!valid) throw new UnauthorizedError('Phone atau password salah');

    const payload = {
      userId: user.id,
      role: user.role,
      kopdesId: user.kopdes_id || null,
    };

    const token = jwt.sign(payload, config.JWT_SECRET, {
      expiresIn: `${config.JWT_EXPIRE_HOURS}h`,
    });

    res.json({
      token,
      user: { id: user.id, name: user.name, role: user.role, kopdes_id: user.kopdes_id },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new UnauthorizedError();
    const user = await db('users').where({ id: req.user.userId }).first();
    if (!user) throw new NotFoundError('User');
    res.json({ user: { id: user.id, name: user.name, role: user.role, kopdes_id: user.kopdes_id, phone: user.phone } });
  } catch (err) {
    next(err);
  }
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { phone, name, role, kopdes_id, password } = req.body;
    if (!phone || !name || !role) throw new ValidationError('Phone, name, dan role wajib diisi');
    
    const existing = await db('users').where({ phone }).first();
    if (existing) throw new ValidationError('Nomor HP sudah terdaftar');

    const password_hash = password ? await bcrypt.hash(password, 10) : null;

    const [user] = await db('users').insert({
      phone,
      name,
      role,
      kopdes_id: kopdes_id || null,
      password_hash,
      verification_status: 'pending',
    }).returning('*');

    res.status(201).json({ user_id: user.id, status: 'pending' });
  } catch (err) {
    next(err);
  }
}
