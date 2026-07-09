import { Request, Response, NextFunction } from 'express';
import { db } from '../../config/database';
import { ValidationError, NotFoundError, StateTransitionError, ForbiddenError } from '../../lib/errors';
import { validateTransition, getStokTransitionError } from './transitions';

export async function reportStok(req: Request, res: Response, next: NextFunction) {
  try {
    const { komoditas_id, estimated_kg, grade_estimate, ready_date } = req.body;
    if (!komoditas_id || !estimated_kg || estimated_kg <= 0) {
      throw new ValidationError('Komoditas dan estimasi kg wajib diisi (> 0)');
    }

    const komoditas = await db('komoditas').where({ id: komoditas_id }).first();
    if (!komoditas) throw new NotFoundError('Komoditas');

    if (!req.user?.kopdesId) throw new ForbiddenError('Petani harus terdaftar di Kopdes');

    const [stok] = await db('stok').insert({
      kopdes_id: req.user.kopdesId,
      farmer_id: req.user.userId,
      komoditas_id,
      estimated_kg,
      grade_estimate: grade_estimate || null,
      status: 'reported',
      reported_at: new Date(),
    }).returning('*');

    res.status(201).json({ stok_id: stok.id, status: 'reported' });
  } catch (err) {
    next(err);
  }
}

export async function listStok(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, komoditas_id, grade, page = 1, limit = 20 } = req.query;
    
    let query = db('stok')
      .join('komoditas', 'stok.komoditas_id', 'komoditas.id')
      .join('users', 'stok.farmer_id', 'users.id');

    if (req.user?.kopdesId) query = query.where('stok.kopdes_id', req.user.kopdesId);
    if (status) query = query.where('stok.status', status);
    if (komoditas_id) query = query.where('stok.komoditas_id', komoditas_id);
    if (grade) query = query.where('stok.grade', grade);

    const offset = (Number(page) - 1) * Number(limit);
    const [countResult] = await query.clone().count('stok.id as total');
    const total = Number((countResult as any).total);

    const data = await query
      .select('stok.*', 'komoditas.name as komoditas_name', 'users.name as farmer_name')
      .orderBy('stok.reported_at', 'desc')
      .offset(offset)
      .limit(Number(limit));

    res.json({
      data,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) {
    next(err);
  }
}

export async function gradeStok(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const stok = await db('stok').where({ id }).first();
    if (!stok) throw new NotFoundError('Stok');

    const err = validateTransition(stok.status, 'graded', 'stok');
    if (err) throw err;

    if (req.user?.kopdesId && stok.kopdes_id !== req.user.kopdesId) {
      throw new ForbiddenError('Stok ini milik Kopdes lain');
    }

    const { grade, actual_kg, unit_price_buy, unit_price_ref, notes, photo_url } = req.body;
    if (!grade || !actual_kg || actual_kg <= 0 || !unit_price_buy) {
      throw new ValidationError('Grade, actual_kg (>0), dan unit_price_buy wajib diisi');
    }

    const [updated] = await db('stok').where({ id }).update({
      grade,
      quantity_kg: actual_kg,
      unit_price_buy,
      unit_price_ref: unit_price_ref || unit_price_buy,
      notes: notes || null,
      grade_photo_url: photo_url || null,
      status: 'graded',
      graded_at: new Date(),
    }).returning('*');

    res.json({ stok_id: updated.id, status: 'graded' });
  } catch (err) {
    next(err);
  }
}

export async function payStok(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const stok = await db('stok').where({ id }).first();
    if (!stok) throw new NotFoundError('Stok');

    if (getStokTransitionError(stok.status, 'paid')) {
      throw new StateTransitionError(stok.status, 'paid');
    }

    const { amount, payment_method = 'cash', mode = 'full' } = req.body;

    await db.transaction(async (trx) => {
      await trx('stok').where({ id }).update({ status: 'paid', paid_at: new Date() });

      await trx('payments').insert({
        type: mode === 'full' ? 'farmer_payout' : 'farmer_talangan',
        to_user_id: stok.farmer_id,
        kopdes_id: stok.kopdes_id,
        stok_id: id,
        amount: amount || (stok.unit_price_buy * (stok.quantity_kg || stok.estimated_kg || 0)),
        status: 'completed',
        payment_method,
      });
    });

    res.json({ stok_id: id, status: 'paid' });
  } catch (err) {
    next(err);
  }
}

export async function aggregateStok(req: Request, res: Response, next: NextFunction) {
  try {
    const where: any = { status: 'in_warehouse' };
    if (req.user?.kopdesId) where.kopdes_id = req.user.kopdesId;

    const aggregates = await db('stok')
      .join('komoditas', 'stok.komoditas_id', 'komoditas.id')
      .where(where)
      .groupBy('stok.komoditas_id', 'komoditas.name', 'stok.grade')
      .select('stok.komoditas_id', 'komoditas.name as komoditas_name', 'stok.grade')
      .sum('stok.quantity_kg as total_kg');

    res.json(aggregates);
  } catch (err) {
    next(err);
  }
}
