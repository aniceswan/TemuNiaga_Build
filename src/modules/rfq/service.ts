import { Request, Response, NextFunction } from 'express';
import { db } from '../../config/database';
import { NotFoundError, ValidationError } from '../../lib/errors';

export async function createRfq(req: Request, res: Response, next: NextFunction) {
  try {
    const { komoditas_id, grade_min, moq_kg, unit_price_offer, deadline, delivery_point, radius_km } = req.body;
    if (!komoditas_id || !moq_kg || moq_kg <= 0 || !unit_price_offer || unit_price_offer <= 0 || !deadline || !delivery_point) {
      throw new ValidationError('Semua field wajib diisi: komoditas, MOQ (>0), harga (>0), deadline, titik kirim');
    }

    const [rfq] = await db('rfq').insert({
      buyer_id: req.user!.userId,
      komoditas_id,
      grade_min: grade_min || 'B',
      moq_kg,
      unit_price_offer,
      deadline,
      delivery_point,
      radius_km: radius_km || 100,
      status: 'open',
    }).returning('*');

    res.status(201).json({ rfq_id: rfq.id, status: 'open' });
  } catch (err) { next(err); }
}

export async function listRfq(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, komoditas_id, page = 1, limit = 20 } = req.query;
    let query = db('rfq').join('komoditas', 'rfq.komoditas_id', 'komoditas.id').join('users', 'rfq.buyer_id', 'users.id');

    if (status) query = query.where('rfq.status', status);
    if (komoditas_id) query = query.where('rfq.komoditas_id', komoditas_id);

    const offset = (Number(page) - 1) * Number(limit);
    const [countResult] = await query.clone().count('rfq.id as total');
    const total = Number((countResult as any).total);

    const data = await query
      .select('rfq.*', 'komoditas.name as komoditas_name', 'users.name as buyer_name')
      .orderBy('rfq.created_at', 'desc')
      .offset(offset).limit(Number(limit));

    res.json({ data, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (err) { next(err); }
}

export async function getRfqMatches(req: Request, res: Response, next: NextFunction) {
  try {
    const rfq = await db('rfq').where({ id: req.params.id }).first();
    if (!rfq) throw new NotFoundError('RFQ');

    const matches = await db('stok')
      .join('kopdes', 'stok.kopdes_id', 'kopdes.id')
      .where({ 'stok.status': 'in_warehouse', 'stok.komoditas_id': rfq.komoditas_id })
      .where('stok.grade', '>=', rfq.grade_min)
      .groupBy('stok.kopdes_id', 'kopdes.name', 'stok.grade')
      .select('stok.kopdes_id', 'kopdes.name as kopdes_name', 'stok.grade')
      .sum('stok.quantity_kg as total_kg');

    const total = matches.reduce((sum: number, m: any) => sum + Number(m.total_kg), 0);
    res.json({ rfq, matches, total_matched_kg: total, can_fulfill: total >= rfq.moq_kg });
  } catch (err) { next(err); }
}

export async function cancelRfq(req: Request, res: Response, next: NextFunction) {
  try {
    const rfq = await db('rfq').where({ id: req.params.id }).first();
    if (!rfq) throw new NotFoundError('RFQ');
    if (rfq.status === 'closed') throw new ValidationError('RFQ sudah ditutup');

    const [updated] = await db('rfq').where({ id: req.params.id }).update({ status: 'cancelled' }).returning('*');
    res.json({ rfq_id: updated.id, status: 'cancelled' });
  } catch (err) { next(err); }
}
