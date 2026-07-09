import { Express } from 'express';
import { authenticate, authorize, requireKopdes } from '../middleware/auth';
import * as authService from '../modules/auth/service';
import * as stokService from '../modules/stok/service';
import * as rfqService from '../modules/rfq/service';
import * as poService from '../modules/po/service';
import * as dashboardService from '../modules/dashboard/service';
import { db } from '../config/database';
import { checkConnection } from '../config/database';

export function registerRoutes(app: Express) {
  // Health check
  app.get('/health', async (_req, res) => {
    const dbStatus = await checkConnection();
    res.json({ status: dbStatus.status, db: dbStatus.status, error: (dbStatus as any).error || null });
  });

  const api = '/api/v1';

  // Auth (public)
  app.post(`${api}/auth/login`, authService.login);
  app.post(`${api}/auth/register`, authService.register);
  app.get(`${api}/auth/me`, authenticate, authService.getMe);

  // Stok (farmer + operator)
  app.post(`${api}/stok/report`, authenticate, authorize('farmer', 'operator'), requireKopdes, stokService.reportStok);
  app.get(`${api}/stok`, authenticate, authorize('operator', 'farmer'), requireKopdes, stokService.listStok);
  app.put(`${api}/stok/:id/grade`, authenticate, authorize('operator'), requireKopdes, stokService.gradeStok);
  app.put(`${api}/stok/:id/pay`, authenticate, authorize('operator'), requireKopdes, stokService.payStok);
  app.get(`${api}/stok/aggregate`, authenticate, authorize('operator'), stokService.aggregateStok);

  // RFQ (buyer)
  app.post(`${api}/rfq`, authenticate, authorize('buyer'), rfqService.createRfq);
  app.get(`${api}/rfq`, authenticate, authorize('buyer', 'operator'), rfqService.listRfq);
  app.get(`${api}/rfq/:id/matches`, authenticate, authorize('buyer', 'operator'), rfqService.getRfqMatches);
  app.put(`${api}/rfq/:id/cancel`, authenticate, authorize('buyer'), rfqService.cancelRfq);

  // PO (operator + buyer)
  app.post(`${api}/po`, authenticate, authorize('operator', 'admin'), poService.generatePo);
  app.get(`${api}/po`, authenticate, authorize('operator', 'buyer', 'admin'), poService.listPo);
  app.get(`${api}/po/:id`, authenticate, authorize('operator', 'buyer', 'admin'), poService.getPo);
  app.put(`${api}/po/:id/confirm`, authenticate, authorize('buyer'), poService.confirmPo);
  app.put(`${api}/po/:id/prepare`, authenticate, authorize('operator'), poService.preparePo);
  app.put(`${api}/po/:id/ship`, authenticate, authorize('operator'), poService.shipPo);
  app.put(`${api}/po/:id/deliver`, authenticate, authorize('buyer'), poService.deliverPo);
  app.put(`${api}/po/:id/complete`, authenticate, authorize('admin'), poService.completePo);
  app.put(`${api}/po/:id/dispute`, authenticate, authorize('buyer'), poService.disputePo);
  app.put(`${api}/po/:id/cancel`, authenticate, authorize('buyer', 'operator'), poService.cancelPo);

  // Dashboard
  app.get(`${api}/dashboard/operator`, authenticate, authorize('operator'), dashboardService.operatorDashboard);
  app.get(`${api}/dashboard/buyer`, authenticate, authorize('buyer'), dashboardService.buyerDashboard);
  app.get(`${api}/dashboard/farmer`, authenticate, authorize('farmer'), dashboardService.farmerDashboard);

  // Kopdes (public read)
  app.get(`${api}/kopdes`, authenticate, async (_req, res) => {
    const data = await db('kopdes').select('id', 'name', 'province', 'village');
    res.json({ data });
  });

  // Catch-all
  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint tidak ditemukan', status_code: 404 });
  });
}
