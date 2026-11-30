import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Plus, Search, Truck } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

export function SuppliersPage() {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [openModal, setOpenModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    companyOrPageName: '',
    phone: '',
    whatsapp: '',
    address: '',
    facebookUrl: '',
    websiteUrl: '',
    notes: '',
    status: 'Prospect',
  });

  const load = async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (status) params.set('status', status);
    const res = await api.staff.get(`/api/admin/suppliers?${params.toString()}`);
    setItems(res.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [q, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post('/api/admin/suppliers', form);
      notify('success', 'Fournisseur ajouté.');
      setOpenModal(false);
      setForm({
        name: '',
        companyOrPageName: '',
        phone: '',
        whatsapp: '',
        address: '',
        facebookUrl: '',
        websiteUrl: '',
        notes: '',
        status: 'Prospect',
      });
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de l’ajout.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Grossistes & Fournisseurs</h1>
          <p className="text-sm text-slate-500">Gestion des grossistes, historiques d’échanges et volume d’achats.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpenModal(true)}
          className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau fournisseur</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, page, téléphone..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Tous les statuts</option>
          {['Prospect', 'Contacté', 'En négociation', 'Confirmé', 'Non retenu'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3 px-4">Fournisseur</th>
              <th className="py-3 px-3">Contacts</th>
              <th className="py-3 px-3 text-center">Offres</th>
              <th className="py-3 px-3 text-center">Achats</th>
              <th className="py-3 px-3">Statut</th>
              <th className="py-3 px-4 text-right">Fiche</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-xs text-slate-500">
                  <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  Aucun fournisseur enregistré.
                </td>
              </tr>
            ) : (
              items.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.companyOrPageName || '—'}</p>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    <p>{s.phone || '—'}</p>
                    {s.whatsapp && <p className="text-emerald-700">WA: {s.whatsapp}</p>}
                  </td>
                  <td className="py-3 px-3 text-center font-mono">{s.offersCount}</td>
                  <td className="py-3 px-3 text-center font-mono">
                    {s.purchasesCount} ({formatTnd(s.totalPurchased)})
                  </td>
                  <td className="py-3 px-3"><StatusBadge label={s.status} /></td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/suppliers/${s.id}`)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F62FE] cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Nouveau fournisseur / grossiste">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Page / Entreprise</label>
              <input type="text" value={form.companyOrPageName} onChange={(e) => setForm({ ...form, companyOrPageName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
              <input type="text" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Page Facebook</label>
              <input type="url" value={form.facebookUrl} onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Site web</label>
              <input type="url" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse & Notes</label>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpenModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SupplierDetailPage({ supplierId }: { supplierId: string }) {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [data, setData] = useState<any>(null);
  const [note, setNote] = useState('');

  const load = () => {
    api.staff.get(`/api/admin/suppliers/${supplierId}`).then(setData).catch(() => {});
  };
  useEffect(() => {
    load();
  }, [supplierId]);

  if (!data) return <div className="py-10 text-sm text-slate-500">Chargement...</div>;
  const s = data.item;

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post(`/api/admin/suppliers/${supplierId}/interactions`, { note });
      setNote('');
      notify('success', 'Interaction enregistrée.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur.');
    }
  };

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => navigate('/admin/suppliers')} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
        <ArrowLeft className="w-4 h-4" />
        <span>Retour aux fournisseurs</span>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{s.name}</h1>
          <p className="text-sm text-slate-500">{s.companyOrPageName} · Tél: {s.phone || '—'} · WhatsApp: {s.whatsapp || '—'}</p>
          <p className="text-xs text-slate-400 mt-1">Premier contact : {formatDate(s.firstContactDate)}</p>
        </div>
        <select
          value={s.status}
          onChange={async (e) => {
            try {
              await api.staff.patch(`/api/admin/suppliers/${supplierId}`, { status: e.target.value });
              notify('success', 'Statut mis à jour.');
              load();
            } catch (err: any) {
              notify('error', err?.message || 'Changement refusé.');
            }
          }}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
        >
          {['Prospect', 'Contacté', 'En négociation', 'Confirmé', 'Non retenu'].map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Historique des échanges</h2>
          <form onSubmit={addNote} className="flex gap-2">
            <input type="text" required value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nouvelle note d’échange..." className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Ajouter</button>
          </form>
          <div className="divide-y divide-slate-100 text-xs">
            {(s.interactions || []).map((it: any, idx: number) => (
              <div key={idx} className="py-2.5">
                <p className="text-slate-800">{it.note}</p>
                <p className="text-slate-400 mt-0.5">{it.userName} · {formatDateTime(it.date)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Historique des achats ({data.purchases.length})</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {data.purchases.map((p: any) => (
              <div key={p.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-mono font-bold text-slate-900">{p.orderNumber}</p>
                  <p className="text-slate-500">{p.futureProductId?.name} · Qté {p.quantity}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold">{formatTnd(p.totalEstimatedCost)}</p>
                  <StatusBadge label={p.orderStatus} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
