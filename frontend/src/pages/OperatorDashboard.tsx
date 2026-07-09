import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface StokItem {
  id: string;
  status: string;
  komoditas_name: string;
  grade: string;
  quantity_kg: number;
  estimated_kg: number;
  unit_price_buy: number;
  farmer_name: string;
  reported_at: string;
}

export default function OperatorDashboard() {
  const [stok, setStok] = useState<StokItem[]>([]);
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [selectedStok, setSelectedStok] = useState<StokItem | null>(null);
  const navigate = useNavigate();

  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) { navigate('/login'); return; }
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [stokRes, dashRes] = await Promise.all([
        fetch('/api/v1/stok?limit=50', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/v1/dashboard/operator', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const stokData = await stokRes.json();
      const dashData = await dashRes.json();
      setStok(stokData.data || []);
      setStats(dashData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGrade = async (stokItem: StokItem, grade: string) => {
    const actualKg = stokItem.estimated_kg || stokItem.quantity_kg || 0;
    const price = grade === 'A' ? 6900 : grade === 'B' ? 5800 : 5000;

    try {
      await fetch(`/api/v1/stok/${stokItem.id}/grade`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ grade, actual_kg: actualKg, unit_price_buy: price, unit_price_ref: price }),
      });

      await fetch(`/api/v1/stok/${stokItem.id}/pay`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount: actualKg * price, payment_method: 'cash', mode: 'full' }),
      });

      setSelectedStok(null);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-900 flex items-center justify-center text-white text-lg">Memuat...</div>;

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 border-b border-gray-700 px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold text-green-400">TemuNiaga</h1>
          <p className="text-sm text-gray-400">Dashboard Operator — Kopdes Solok Raya</p>
        </div>
        <div className="flex gap-4 items-center">
          <div className="text-right">
            <div className="text-sm text-gray-400">Kas Talangan</div>
            <div className="font-bold text-yellow-400">Rp {(stats.kas_talangan || 0).toLocaleString('id-ID')}</div>
          </div>
          <button onClick={() => { localStorage.clear(); navigate('/login'); }} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm">Logout</button>
        </div>
      </header>

      <div className="grid grid-cols-4 gap-4 px-6 py-4">
        {[
          { label: 'Antrean Setor', value: stats.pending_count?.reported || 0, color: 'text-yellow-400' },
          { label: 'Stok Gudang', value: stats.pending_count?.in_warehouse || 0, color: 'text-blue-400' },
          { label: 'PO Aktif', value: stats.active_pos || 0, color: 'text-green-400' },
          { label: 'SHU Periode', value: `Rp ${(stats.shu_current_period || 0).toLocaleString('id-ID')}`, color: 'text-purple-400' },
        ].map((s, i) => (
          <div key={i} className="bg-gray-800 rounded-xl p-4 border border-gray-700">
            <div className="text-sm text-gray-400">{s.label}</div>
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="px-6">
        <h2 className="text-lg font-semibold mb-3">Antrean Stok</h2>
        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left">Petani</th>
                <th className="px-4 py-3 text-left">Komoditas</th>
                <th className="px-4 py-3 text-right">Estimasi (kg)</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Harga/kg</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {stok.filter(s => s.status === 'reported' || s.status === 'graded').map((s) => (
                <tr key={s.id} className="hover:bg-gray-750">
                  <td className="px-4 py-3">{s.farmer_name}</td>
                  <td className="px-4 py-3">{s.komoditas_name}</td>
                  <td className="px-4 py-3 text-right">{s.estimated_kg || s.quantity_kg}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${s.status === 'reported' ? 'bg-yellow-900 text-yellow-200' : 'bg-blue-900 text-blue-200'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{s.unit_price_buy ? `Rp ${s.unit_price_buy.toLocaleString('id-ID')}` : '-'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => setSelectedStok(s)} className="px-3 py-1 bg-green-700 hover:bg-green-600 rounded text-xs font-medium">Grade</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {stok.filter(s => s.status === 'reported' || s.status === 'graded').length === 0 && (
            <div className="text-center py-8 text-gray-500">Tidak ada stok dalam antrean</div>
          )}
        </div>
      </div>

      {selectedStok && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setSelectedStok(null)}>
          <div className="bg-gray-800 rounded-2xl p-6 w-96" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Grading: {selectedStok.komoditas_name}</h3>
            <p className="text-gray-400 text-sm mb-4">{selectedStok.farmer_name} · {selectedStok.estimated_kg || selectedStok.quantity_kg} kg</p>
            <div className="grid grid-cols-3 gap-3">
              {['A', 'B', 'C'].map((grade) => (
                <button key={grade} onClick={() => handleGrade(selectedStok, grade)}
                  className="py-3 bg-gray-700 hover:bg-green-700 rounded-xl text-center font-bold transition-colors">
                  Grade {grade}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
