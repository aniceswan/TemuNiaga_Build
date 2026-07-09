import { Request, Response, NextFunction } from 'express';
import { db } from '../../config/database';

export async function operatorDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const kopdesId = req.user?.kopdesId;

    const [
      stokSummary,
      reportedCount, gradedCount, warehouseCount,
      activePos, recentStok, kasTalangan, shuCurrent
    ] = await Promise.all([
      db('stok').where({ kopdes_id: kopdesId, status: 'in_warehouse' })
        .sum('quantity_kg as total_kg').first(),
      db('stok').where({ kopdes_id: kopdesId, status: 'reported' }).count('id as total').first(),
      db('stok').where({ kopdes_id: kopdesId, status: 'graded' }).count('id as total').first(),
      db('stok').where({ kopdes_id: kopdesId, status: 'in_warehouse' }).count('id as total').first(),
      db('po').where({ kopdes_id: kopdesId }).whereIn('status', ['confirmed', 'in_preparation', 'shipped']).count('id as total').first(),
      db('stok').where({ kopdes_id: kopdesId }).orderBy('reported_at', 'desc').limit(5),
      db('payments').where({ kopdes_id: kopdesId, type: 'farmer_talangan', status: 'completed' }).sum('amount as total').first(),
      db('shu').where({ kopdes_id: kopdesId }).orderBy('periode_end', 'desc').first(),
    ]);

    res.json({
      stok_summary: { total_kg: Number((stokSummary as any)?.total_kg || 0) },
      pending_count: {
        reported: Number((reportedCount as any)?.total || 0),
        graded: Number((gradedCount as any)?.total || 0),
        in_warehouse: Number((warehouseCount as any)?.total || 0),
      },
      active_pos: Number((activePos as any)?.total || 0),
      recent_transactions: recentStok,
      kas_talangan: Number((kasTalangan as any)?.total || 0),
      shu_current_period: (shuCurrent as any)?.total_shu || 0,
    });
  } catch (err) { next(err); }
}

export async function buyerDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const buyerId = req.user?.userId;

    const [activeRfqs, pendingPos] = await Promise.all([
      db('rfq').where({ buyer_id: buyerId, status: 'open' }).count('id as total').first(),
      db('po').where({ buyer_id: buyerId }).whereIn('status', ['confirmed', 'in_preparation', 'shipped']).count('id as total').first(),
    ]);

    const recentOrders = await db('po')
      .where({ buyer_id: buyerId })
      .join('komoditas', 'po.komoditas_id', 'komoditas.id')
      .select('po.*', 'komoditas.name as komoditas_name')
      .orderBy('po.created_at', 'desc')
      .limit(5);

    res.json({
      active_rfqs: Number((activeRfqs as any)?.total || 0),
      pending_pos: Number((pendingPos as any)?.total || 0),
      recent_orders: recentOrders,
    });
  } catch (err) { next(err); }
}

export async function farmerDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const farmerId = req.user?.userId;

    const stokSum = await db('stok').where({ farmer_id: farmerId, status: 'paid' }).sum('quantity_kg as total_kg').first();
    const earnedSum = await db('payments').where({ to_user_id: farmerId, type: 'farmer_payout', status: 'completed' }).sum('amount as total').first();
    const pendingSum = await db('payments').where({ to_user_id: farmerId, status: 'pending' }).sum('amount as total').first();
    const latestShu = await db('shu').where({ farmer_id: farmerId }).orderBy('periode_end', 'desc').first();

    res.json({
      total_stok_sold: Number((stokSum as any)?.total_kg || 0),
      total_earned: Number((earnedSum as any)?.total || 0),
      pending_payment: Number((pendingSum as any)?.total || 0),
      shu_this_period: (latestShu as any)?.total_shu || 0,
    });
  } catch (err) { next(err); }
}
