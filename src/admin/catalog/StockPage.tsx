import React, { useEffect, useState } from 'react';
import { AlertTriangle, Boxes, Clock } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

export function StockPage() {
  const { navigate } = useRouter();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'all' | 'low' | 'out' | 'pending' | 'movements'>('all');

  useEffect(() => {
    api.staff.get('/api/admin/stock/overview').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="py-10 text-sm text-slate-500">Chargement du stock...</div>;

  const list =
    tab === 'low'
      ? data.alerts.lowStock
      : tab === 'out'
      ? data.alerts.outOfStock
      : tab === 'pending'
      ? data.alerts.pendingInbound
      : data.products;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Gestion du stock & Traçabilité</h1>
        <p className="text-sm text-slate-500">Surveillance temps réel des quantités disponibles, réservées, en attente et journal des mouvements.</p>
      </div>

      {/* Alert Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button type="button" onClick={() => setTab('all')} className={`text-left p-4 rounded-2xl border cursor-pointer ${tab === 'all' ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-slate-500 font-medium">Total produits suivis</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">{data.products.length}</p>
        </button>
        <button type="button" onClick={() => setTab('low')} className={`text-left p-4 rounded-2xl border cursor-pointer ${tab === 'low' ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-amber-700 font-medium flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Stock faible</p>
          <p className="text-2xl font-extrabold text-amber-900 mt-1 font-mono tabular-nums">{data.alerts.lowStock.length}</p>
        </button>
        <button type="button" onClick={() => setTab('out')} className={`text-left p-4 rounded-2xl border cursor-pointer ${tab === 'out' ? 'bg-red-50 border-red-300' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-red-700 font-medium flex items-center gap-1"><Boxes className="w-3.5 h-3.5" /> Rupture de stock</p>
          <p className="text-2xl font-extrabold text-red-900 mt-1 font-mono tabular-nums">{data.alerts.outOfStock.length}</p>
        </button>
        <button type="button" onClick={() => setTab('pending')} className={`text-left p-4 rounded-2xl border cursor-pointer ${tab === 'pending' ? 'bg-indigo-50 border-indigo-300' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-indigo-700 font-medium flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> En attente de réception</p>
          <p className="text-2xl font-extrabold text-indigo-900 mt-1 font-mono tabular-nums">{data.alerts.pendingInbound.length}</p>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'all', label: 'État des stocks' },
          { id: 'low', label: 'Stock faible' },
          { id: 'out', label: 'Ruptures' },
          { id: 'pending', label: 'En attente réception' },
          { id: 'movements', label: `Journal des mouvements (${data.movements.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'movements' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3">Produit</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3 text-right">Qté</th>
                <th className="py-3 px-3 text-right">Avant → Après</th>
                <th className="py-3 px-3">Motif</th>
                <th className="py-3 px-4">Utilisateur</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.movements.map((m: any) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono text-slate-500">{formatDateTime(m.createdAt)}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">{m.productId?.name || 'Produit'}</td>
                  <td className="py-2.5 px-3"><StatusBadge label={m.type} /></td>
                  <td className={`py-2.5 px-3 text-right font-mono font-bold ${m.quantity >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">{m.previousAvailable} → {m.newAvailable}</td>
                  <td className="py-2.5 px-3 text-slate-700">{m.reason}</td>
                  <td className="py-2.5 px-4 text-slate-500">{m.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Produit</th>
                <th className="py-3 px-3 text-right">Disponible</th>
                <th className="py-3 px-3 text-right">Réservé</th>
                <th className="py-3 px-3 text-right">En attente</th>
                <th className="py-3 px-3 text-right">Minimum</th>
                <th className="py-3 px-3 text-right">Total physique</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-500">Aucun produit dans cette catégorie.</td></tr>
              ) : (
                list.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{p.reference}</p>
                    </td>
                    <td className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${p.stockAvailable <= p.stockMinimum ? 'text-red-600' : 'text-emerald-700'}`}>
                      {p.stockAvailable}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700 tabular-nums">{p.stockReserved}</td>
                    <td className="py-3 px-3 text-right font-mono text-blue-700 tabular-nums">{p.stockPending}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums">{p.stockMinimum}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {p.stockAvailable + p.stockReserved}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/products/${p.id}`)}
                        className="text-[#0F62FE] font-semibold hover:underline cursor-pointer"
                      >
                        Ajuster / Historique
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
