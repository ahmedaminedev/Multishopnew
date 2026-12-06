import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Plus, Search, Users } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

const CLIENT_STATUSES = ['Nouveau', 'Contacté', 'Intéressé', 'Client régulier', 'Non intéressé'];

export function ClientsPage() {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [clientStatuses, setClientStatuses] = useState<string[]>(CLIENT_STATUSES);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', whatsapp: '', source: 'Facebook', status: 'Nouveau', notes: '' });

  useEffect(() => {
    api.staff.get('/api/admin/options').then((opt) => {
      if (Array.isArray(opt?.clientStatuses) && opt.clientStatuses.length > 0) {
        setClientStatuses(opt.clientStatuses);
      }
    }).catch(() => {});
  }, []);

  const load = () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (status) params.set('status', status);
    api.staff.get(`/api/admin/clients?${params.toString()}`).then((res) => setItems(res.items || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [q, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.staff.post('/api/admin/clients', form);
      notify('success', 'Client / prospect créé.');
      setModalOpen(false);
      setForm({ name: '', phone: '', whatsapp: '', source: 'Facebook', status: 'Nouveau', notes: '' });
      load();
      if (res.item?.id) navigate(`/admin/clients/${res.item.id}`);
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la création.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Clients & Prospects</h1>
          <p className="text-sm text-slate-500">Suivi CRM, historique des discussions, relances et ventes.</p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" />
          <span>Nouveau client</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone, WhatsApp..." className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Tous les statuts</option>
          {clientStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3 px-4">Client</th>
              <th className="py-3 px-3">Téléphone / WhatsApp</th>
              <th className="py-3 px-3">Source</th>
              <th className="py-3 px-3">Responsable</th>
              <th className="py-3 px-3">Statut</th>
              <th className="py-3 px-4 text-right">Fiche</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  Aucun client ou prospect enregistré.
                </td>
              </tr>
            ) : (
              items.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{c.name}</td>
                  <td className="py-3 px-3 font-mono">{c.phone} {c.whatsapp && c.whatsapp !== c.phone ? `/ WA: ${c.whatsapp}` : ''}</td>
                  <td className="py-3 px-3 text-slate-600">{c.source}</td>
                  <td className="py-3 px-3 text-slate-600">{c.assignedTo?.name || '—'}</td>
                  <td className="py-3 px-3"><StatusBadge label={c.status} /></td>
                  <td className="py-3 px-4 text-right">
                    <button type="button" onClick={() => navigate(`/admin/clients/${c.id}`)} className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F62FE] cursor-pointer">
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouveau client / prospect">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
            <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone *</label>
              <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
              <input type="tel" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                {['Facebook', 'TikTok', 'Instagram', 'WhatsApp', 'Recommandation', 'Autre'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                {clientStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ClientDetailPage({ clientId }: { clientId: string }) {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [data, setData] = useState<any>(null);
  const [clientStatuses, setClientStatuses] = useState<string[]>(CLIENT_STATUSES);
  const [previewImg, setPreviewImg] = useState('');

  const load = () => {
    api.staff.get(`/api/admin/clients/${clientId}`).then(setData).catch(() => {});
  };
  useEffect(() => {
    load();
    api.staff.get('/api/admin/options').then((opt) => {
      if (Array.isArray(opt?.clientStatuses) && opt.clientStatuses.length > 0) {
        setClientStatuses(opt.clientStatuses);
      }
    }).catch(() => {});
  }, [clientId]);

  if (!data) return <div className="py-10 text-sm text-slate-500">Chargement...</div>;
  const c = data.item;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('/admin/clients')} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux clients</span>
        </button>
        <button type="button" onClick={() => navigate(`/admin/interactions?clientId=${clientId}`)} className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer">
          + Nouvelle négociation
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{c.name}</h1>
          <p className="text-sm text-slate-600 font-mono mt-1">Tél: {c.phone} {c.whatsapp ? `· WA: ${c.whatsapp}` : ''}</p>
          <p className="text-xs text-slate-400 mt-1">Source: {c.source} · Créé le {formatDate(c.createdAt)}</p>
        </div>
        <select
          value={c.status}
          onChange={async (e) => {
            await api.staff.patch(`/api/admin/clients/${clientId}`, { status: e.target.value });
            notify('success', 'Statut mis à jour.');
            load();
          }}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
        >
          {clientStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Historique des discussions ({data.interactions.length})</h2>
          {data.interactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Aucune interaction enregistrée.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.interactions.map((it: any) => (
                <div key={it.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        {it.productId?.name || it.packId?.name} (×{it.quantity})
                        {it.contactSource && <span className="font-normal text-slate-500"> · {it.contactSource}</span>}
                      </span>
                      <StatusBadge label={it.status} />
                    </div>
                    <p className="text-slate-600">
                      Prix final proposé : <strong className="font-mono">{formatTnd(it.finalProposedUnitPrice)}</strong>
                      {' · '}Min autorisé : <span className="font-mono">{formatTnd(it.minAllowedPriceAtTime)}</span>
                      {it.superAdminExceptionApproved && <span className="ml-2 text-amber-700 font-semibold">(Exception Super Admin)</span>}
                    </p>
                    {it.notes && <p className="text-slate-500">{it.notes}</p>}
                    {it.nextContactDate && (
                      <p className="text-[11px] text-amber-700 font-medium">
                        Relance prévue : {formatDateTime(it.nextContactDate)} (alerte {it.remindBeforeHours ?? 4}h avant)
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">{it.collaboratorName} · {formatDateTime(it.date)}</p>
                  </div>

                  {it.discussionCapture && (
                    <button
                      type="button"
                      onClick={() => setPreviewImg(it.discussionCapture)}
                      className="w-12 h-12 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 shrink-0 hover:border-[#0F62FE] cursor-pointer"
                      title="Voir la capture de discussion"
                    >
                      <img src={it.discussionCapture} alt="Capture" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Follow-ups ({data.followUps.length})</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {data.followUps.map((f: any) => (
                <div key={f.id} className="py-2 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-semibold text-slate-800">{f.reason}</p>
                    <p className="text-slate-400">{formatDate(f.scheduledDate)} {f.scheduledTime}</p>
                  </div>
                  <StatusBadge label={f.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Ventes confirmées ({data.sales.length})</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {data.sales.map((s: any) => (
                <div key={s.id} className="py-2 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-mono font-bold text-slate-900">{s.saleNumber}</p>
                    <p className="text-slate-500">{s.productId?.name || s.packId?.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold">{formatTnd(s.totalPrice)}</p>
                    <StatusBadge label={s.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal open={Boolean(previewImg)} onClose={() => setPreviewImg('')} title="Capture de discussion" size="lg">
        {previewImg && (
          <div className="flex justify-center bg-slate-50 rounded-xl p-2">
            <img src={previewImg} alt="Capture" referrerPolicy="no-referrer" className="max-h-[70vh] object-contain rounded-lg" />
          </div>
        )}
      </Modal>
    </div>
  );
}
