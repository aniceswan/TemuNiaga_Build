import { Request, Response, NextFunction } from 'express';
import { db } from '../../config/database';
import { NotFoundError, ValidationError, StateTransitionError, ForbiddenError } from '../../lib/errors';
import { validateTransition } from '../stok/transitions';

// Algoritma A: Greedy matching stok ↔ RFQ
export async function matchRfq(rfqId: string): Promise<{ stok_ids: string[]; total_kg: number; kopdes_id: string } | null> {
  const rfq = await db('rfq').where({ id: rfqId, status: 'open' }).first();
  if (!rfq) return null;

  const stokList = await db('stok')
    .join('kopdes', 'stok.kopdes_id', 'kopdes.id')
    .where({
      'stok.status': 'in_warehouse',
      'stok.komoditas_id': rfq.komoditas_id,
    })
    .where('stok.grade', '>=', rfq.grade_min)
    .orderBy('stok.grade', 'asc')
    .orderBy('stok.graded_at', 'asc')
    .select('stok.id', 'stok.quantity_kg', 'stok.kopdes_id', 'stok.grade');

  const selected: string[] = [];
  let total = 0;
  let kopdes_id = '';

  for (const stok of stokList) {
    if (total >= rfq.moq_kg) break;
    const needed = rfq.moq_kg - total;
    const take = Math.min(Number(stok.quantity_kg), needed);
    selected.push(stok.id);
    total += take;
    kopdes_id = stok.kopdes_id;
  }

  if (total < rfq.moq_kg) return null;

  return { stok_ids: selected, total_kg: total, kopdes_id };
}

export async function generatePo(req: Request, res: Response, next: NextFunction) {
  try {
    const { rfq_id, kopdes_id, komoditas_id, grade, quantity_kg, unit_price, total_price, tolerance, stok_ids } = req.body;

    const rfq = await db('rfq').where({ id: rfq_id }).first();
    if (!rfq) throw new NotFoundError('RFQ');

    const [po] = await db.transaction(async (trx) => {
      const [newPo] = await trx('po').insert({
        rfq_id,
        buyer_id: rfq.buyer_id,
        kopdes_id,
        komoditas_id,
        grade,
        quantity_kg,
        unit_price,
        total_price,
        tolerance: tolerance || null,
        status: 'draft',
      }).returning('*');

      for (const sid of stok_ids) {
        await trx('po_items').insert({ po_id: newPo.id, stok_id: sid, quantity_kg });
        await trx('stok').where({ id: sid }).update({ status: 'allocated' });
      }

      await trx('rfq').where({ id: rfq_id }).update({ status: 'matched' });
      return [newPo];
    });

    res.status(201).json({ po_id: po.id, status: 'draft' });
  } catch (err) {
    next(err);
  }
}

export async function getPo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await db('po').where({ id: req.params.id }).first();
    if (!po) throw new NotFoundError('PO');

    const items = await db('po_items')
      .join('stok', 'po_items.stok_id', 'stok.id')
      .join('users', 'stok.farmer_id', 'users.id')
      .where('po_items.po_id', po.id)
      .select('stok.id as stok_id', 'po_items.quantity_kg', 'stok.grade', 'users.name as farmer_name');

    res.json({ po, items });
  } catch (err) {
    next(err);
  }
}

async function transitionPo(id: string, newStatus: string, userId: string, extra: any = {}) {
  const po = await db('po').where({ id }).first();
  if (!po) throw new NotFoundError('PO');

  const err = validateTransition(po.status, newStatus, 'po');
  if (err) throw err;

  const update: any = { status: newStatus, ...extra };
  const timestampMap: Record<string, string> = {
    'confirmed': 'confirmed_at',
    'in_preparation': 'prepared_at',
    'shipped': 'shipped_at',
    'delivered': 'delivered_at',
    'completed': 'completed_at',
  };
  if (timestampMap[newStatus]) update[timestampMap[newStatus]] = new Date();

  const [updated] = await db('po').where({ id }).update(update).returning('*');

  // Side effects
  if (newStatus === 'shipped') {
    await db('stok').whereIn('id', db('po_items').where('po_id', id).select('stok_id'))
      .update({ status: 'shipped_out' });
  }

  return updated;
}

export async function confirmPo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await transitionPo(req.params.id, 'confirmed', req.user!.userId);
    res.json({ po_id: po.id, status: po.status });
  } catch (err) { next(err); }
}

export async function preparePo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await transitionPo(req.params.id, 'in_preparation', req.user!.userId);
    res.json({ po_id: po.id, status: po.status });
  } catch (err) { next(err); }
}

export async function shipPo(req: Request, res: Response, next: NextFunction) {
  try {
    const { logistics_option, logistics_detail } = req.body;
    const po = await transitionPo(req.params.id, 'shipped', req.user!.userId, {
      logistics_option: logistics_option || 'kopdes_deliver',
      logistics_detail: logistics_detail || null,
    });
    res.json({ po_id: po.id, status: po.status });
  } catch (err) { next(err); }
}

export async function deliverPo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await transitionPo(req.params.id, 'delivered', req.user!.userId);
    res.json({ po_id: po.id, status: po.status });
  } catch (err) { next(err); }
}

export async function completePo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await transitionPo(req.params.id, 'completed', req.user!.userId);
    res.json({ po_id: po.id, status: po.status });
  } catch (err) { next(err); }
}

export async function disputePo(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { reason, evidence_photo, suggested_price } = req.body;
    if (!reason) throw new ValidationError('Alasan dispute wajib diisi');

    await db.transaction(async (trx) => {
      await trx('po').where({ id }).update({ status: 'disputed', dispute_reason: reason, dispute_at: new Date() });
      await trx('disputes').insert({
        po_id: id,
        opened_by: req.user!.userId,
        reason,
        evidence_photo: evidence_photo || null,
        suggested_price: suggested_price || null,
        status: 'opened',
      });
    });

    res.json({ po_id: id, status: 'disputed' });
  } catch (err) { next(err); }
}

export async function cancelPo(req: Request, res: Response, next: NextFunction) {
  try {
    const po = await db('po').where({ id: req.params.id }).first();
    if (!po) throw new NotFoundError('PO');
    if (po.status !== 'draft' && po.status !== 'confirmed') {
      throw new StateTransitionError(po.status, 'cancelled');
    }

    await db.transaction(async (trx) => {
      await trx('po').where({ id: po.id }).update({ status: 'cancelled' });
      // Release stok back to warehouse
      await trx('stok').whereIn('id', trx('po_items').where('po_id', po.id).select('stok_id'))
        .update({ status: 'in_warehouse' });
    });

    res.json({ po_id: po.id, status: 'cancelled' });
  } catch (err) { next(err); }
}

export async function listPo(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, kopdes_id, buyer_id, page = 1, limit = 20 } = req.query;
    let query = db('po');

    if (status) query = query.where('po.status', status);
    if (kopdes_id) query = query.where('po.kopdes_id', kopdes_id);
    if (buyer_id) query = query.where('po.buyer_id', buyer_id);

    const offset = (Number(page) - 1) * Number(limit);
    const [countResult] = await query.clone().count('po.id as total');
    const total = Number((countResult as any).total);

    const data = await query
      .join('komoditas', 'po.komoditas_id', 'komoditas.id')
      .join('kopdes', 'po.kopdes_id', 'kopdes.id')
      .join('users as buyer', 'po.buyer_id', 'buyer.id')
      .select('po.*', 'komoditas.name as komoditas_name', 'kopdes.name as kopdes_name', 'buyer.name as buyer_name')
      .orderBy('po.created_at', 'desc')
      .offset(offset).limit(Number(limit));

    res.json({ data, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (err) { next(err); }
}
