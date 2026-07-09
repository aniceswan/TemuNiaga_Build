import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface RfqData {
  id: string;
  komoditas_name: string;
  grade_min: string;
  moq_kg: number;
  unit_price_offer: number;
  status: string;
  created_at: string;
}

interface PoData {
  id: string;
  komoditas_name: string;
  kopdes_name: string;
  quantity_kg: number;
  unit_price: number;
  total_price: number;
  status: string;
}

export default function BuyerDashboard() {
  const [rfqs, setRfqs] = useState<RfqData[]>([]);
  const [pos, setPos] = useState<PoData[]>([]);
  const [showRfqForm, setShowRfqForm] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    if (!token) { navigate('/login'); return; }
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [rfqRes, poRes] = await Promise.all([
        fetch('/api/v1/rfq?limit=20', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/v1/po?limit=20', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setRfqs((await rfqRes.json()).data || []);
      setPos((await poRes.json()).data || []);
    } catch (err) { console.error(err); }
  };

  const handlePostRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = Object.fromEntries(new FormData(form));

    try {
      await fetch('/api/v1/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          komoditas_id: (document.querySelector('#komoditas_select') as HTMLSelectElement).value,
          grade_min: data.grade_min,
          moq_kg: Number(data.moq_kg),
          unit_price_offer: Number(data.unit_price),
          deadline: data.deadline,
          delivery_point: data.delivery_point,
          radius_km: 100,
        }),
      });
      setShowRfqForm(false);
      fetchData();
    } catch (err) { console.error(err); }
  };

  const handleConfirmPo = async (poId: string) => {
    try {
      await fetch(`/api/v1/po/${poId}/confirm`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
    } catch (err) { console.error(err); }
  };

  const handleDeliverPo = async (poId: string) => {
    try {
      await fetch(`/api/v1/po/${poId}/deliver`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchData();
    } catch (err) { console.error(err); }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-yellow-400">TemuNiaga B2B</h1>
          <p className="text-sm text-gray-400">Portal Pembeli — {user.name}</p>
        </div>
        <button onClick={() => { localStorage.clear(); navigate('/login'); }} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm">Logout</button>
      </header>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* RFQ Active */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-semibold">RFQ Aktif</h2>
            <button onClick={() => setShowRfqForm(!showRfqForm)} className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg text-sm font-medium">
              + Pasang RFQ
            </button>
          </div>

          {showRfqForm && (
            <form onSubmit={handlePostRfq} className="bg-gray-800 rounded-xl p-4 mb-4 border border-gray-700 space-y-3">
              <select id="komoditas_select" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white">
                <option value="">Pilih Komoditas</option>
              </select>
              <select name="grade_min" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white">
                <option value="B">Min Grade B</option>
                <option value="A">Min Grade A</option>
              </select>
              <input name="moq_kg" type="number" placeholder="MOQ (kg)" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white" />
              <input name="unit_price" type="number" placeholder="Harga Tawaran (Rp/kg)" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white" />
              <input name="deadline" type="date" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white" />
              <input name="delivery_point" type="text" placeholder="Titik Kirim" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white" />
              <button type="submit" className="w-full py-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg font-semibold">Pasang RFQ</button>
            </form>
          )}

          <div className="space-y-3">
            {rfqs.map((rfq) => (
              <div key={rfq.id} className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <div className="flex justify-between">
                  <div>
                    <h3 className="font-semibold">{rfq.komoditas_name} Grade min {rfq.grade_min}</h3>
                    <p className="text-sm text-gray-400">{rfq.moq_kg.toLocaleString('id-ID')} kg × Rp {rfq.unit_price_offer?.toLocaleString('id-ID')}/kg</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium self-start ${
                    rfq.status === 'open' ? 'bg-green-900 text-green-200' : 'bg-gray-700 text-gray-300'
                  }`}>{rfq.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PO */}
        <div>
          <h2 className="text-lg font-semibold mb-3">Purchase Order</h2>
          <div className="space-y-3">
            {pos.map((po) => (
              <div key={po.id} className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <div className="flex justify-between mb-2">
                  <h3 className="font-semibold">{po.komoditas_name} — {po.kopdes_name}</h3>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    po.status === 'draft' ? 'bg-gray-700 text-gray-300' :
                    po.status === 'confirmed' ? 'bg-blue-900 text-blue-200' :
                    po.status === 'shipped' ? 'bg-yellow-900 text-yellow-200' :
                    po.status === 'completed' ? 'bg-green-900 text-green-200' :
                    'bg-red-900 text-red-200'
                  }`}>{po.status}</span>
                </div>
                <p className="text-sm text-gray-400">{po.quantity_kg?.toLocaleString('id-ID')} kg × Rp {po.unit_price?.toLocaleString('id-ID')}/kg = Rp {po.total_price?.toLocaleString('id-ID')}</p>
                <div className="flex gap-2 mt-3">
                  {po.status === 'draft' && (
                    <button onClick={() => handleConfirmPo(po.id)} className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs font-medium">Konfirmasi</button>
                  )}
                  {po.status === 'shipped' && (
                    <button onClick={() => handleDeliverPo(po.id)} className="px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-xs font-medium">Terima Barang</button>
                  )}
                </div>
              </div>
            ))}
            {pos.length === 0 && <div className="text-center py-8 text-gray-500">Belum ada PO</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
