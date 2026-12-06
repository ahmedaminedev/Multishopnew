import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Clock, Eye, Image as ImageIcon, Plus, Search, Truck } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';

const CONTACT_SOURCES = ['Téléphone', 'WhatsApp', 'Facebook', 'Instagram', 'TikTok', 'Visite sur place', 'Site Web', 'Autre'];

function toLocalDateTimeInput(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addDaysToLocalDateTime(days: number, hour = 9): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return toLocalDateTimeInput(d);
}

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
          <p className="text-sm text-slate-500">Gestion des grossistes, négociations d’achat et volume d’approvisionnement.</p>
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
              items.map((s) => {
                const pendingFollowUps = (s.interactions || []).filter(
                  (it: any) => it.outcome === 'En attente de retour' && !it.followUpDone
                ).length;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.companyOrPageName || '—'}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      <p>{s.phone || '—'}</p>
                      {s.whatsapp && <p className="text-emerald-700">WA: {s.whatsapp}</p>}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums">{s.offersCount}</td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums">
                      {s.purchasesCount} ({formatTnd(s.totalPurchased)})
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge label={s.status} />
                      {pendingFollowUps > 0 && (
                        <p className="text-[11px] text-amber-700 font-medium mt-1">
                          {pendingFollowUps} retour{pendingFollowUps > 1 ? 's' : ''} attendu{pendingFollowUps > 1 ? 's' : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/suppliers/${s.id}`)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F62FE] cursor-pointer"
                        title="Ouvrir la fiche grossiste"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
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
  const [modalOpen, setModalOpen] = useState(false);
  const [previewImg, setPreviewImg] = useState('');
  const [pricingPreview, setPricingPreview] = useState<{
    forecastPrice?: number;
    minAllowedPrice?: number;
    estimatedCost?: number;
  } | null>(null);

  const [form, setForm] = useState({
    futureProductId: '',
    contactSource: 'Téléphone',
    date: toLocalDateTimeInput(),
    proposedUnitPrice: '',
    decisionMode: 'direct' as 'direct' | 'pending',
    outcome: 'Info' as 'Info' | 'Validée' | 'Refusée' | 'En attente de retour',
    followUpDate: addDaysToLocalDateTime(2, 9),
    remindBeforeHours: '4',
    discussionCapture: '',
    note: '',
  });

  const load = () => {
    api.staff.get(`/api/admin/suppliers/${supplierId}`).then(setData).catch(() => {});
  };
  useEffect(() => {
    load();
  }, [supplierId]);

  useEffect(() => {
    const priceNum = Number(form.proposedUnitPrice);
    if (!form.futureProductId || !form.proposedUnitPrice || Number.isNaN(priceNum) || priceNum <= 0) {
      setPricingPreview(null);
      return;
    }
    const timer = setTimeout(() => {
      api.staff
        .get(`/api/admin/suppliers/pricing-preview?futureProductId=${form.futureProductId}&unitPrice=${priceNum}`)
        .then((res) => setPricingPreview(res?.pricing || null))
        .catch(() => setPricingPreview(null));
    }, 200);
    return () => clearTimeout(timer);
  }, [form.futureProductId, form.proposedUnitPrice]);

  if (!data) return <div className="py-10 text-sm text-slate-500">Chargement...</div>;
  const s = data.item;
  const futureProducts: any[] = data.futureProducts || [];

  const openNegotiationModal = () => {
    setForm({
      futureProductId: '',
      contactSource: s.whatsapp ? 'WhatsApp' : 'Téléphone',
      date: toLocalDateTimeInput(),
      proposedUnitPrice: '',
      decisionMode: 'direct',
      outcome: 'Info',
      followUpDate: addDaysToLocalDateTime(2, 9),
      remindBeforeHours: '4',
      discussionCapture: '',
      note: '',
    });
    setPricingPreview(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const outcome = form.decisionMode === 'pending' ? 'En attente de retour' : form.outcome;
      await api.staff.post(`/api/admin/suppliers/${supplierId}/interactions`, {
        futureProductId: form.futureProductId || null,
        contactSource: form.contactSource,
        date: form.date ? new Date(form.date).toISOString() : undefined,
        proposedUnitPrice: form.proposedUnitPrice !== '' ? Number(form.proposedUnitPrice) : null,
        outcome,
        followUpDate: form.decisionMode === 'pending' && form.followUpDate ? new Date(form.followUpDate).toISOString() : null,
        remindBeforeHours: Number(form.remindBeforeHours) || 0,
        discussionCapture: form.discussionCapture,
        note: form.note,
      });
      notify('success', 'Négociation grossiste enregistrée.');
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de l’enregistrement.');
    }
  };

  const markFollowUpDone = async (interactionId: string) => {
    try {
      await api.staff.patch(`/api/admin/suppliers/${supplierId}/interactions/${interactionId}`, {
        followUpDone: true,
        outcome: 'Validée',
      });
      notify('success', 'Relance grossiste marquée comme traitée.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('/admin/suppliers')} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux fournisseurs</span>
        </button>

        <button
          type="button"
          onClick={openNegotiationModal}
          className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle négociation</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{s.name}</h1>
          <p className="text-sm text-slate-500">{s.companyOrPageName || 'Grossiste'} · Tél: {s.phone || '—'} · WhatsApp: {s.whatsapp || '—'}</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Historique des négociations ({(s.interactions || []).length})</h2>
          </div>

          {(s.interactions || []).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Aucune négociation enregistrée pour ce grossiste.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {(s.interactions || []).map((it: any, idx: number) => {
                const isPending = it.outcome === 'En attente de retour' && !it.followUpDone;
                const dueMs = it.followUpDate ? new Date(it.followUpDate).getTime() : 0;
                const isOverdue = isPending && dueMs > 0 && Date.now() > dueMs;
                const fpName = it.futureProductId?.name;

                return (
                  <div key={it.id || idx} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-slate-900">
                        <span className="font-bold">
                          {fpName || 'Échange général'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600">{it.contactSource || 'Téléphone'}</span>
                        {it.proposedUnitPrice !== null && it.proposedUnitPrice !== undefined && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono font-bold text-[#0F62FE] tabular-nums">
                              {formatTnd(it.proposedUnitPrice)} / u
                            </span>
                          </>
                        )}
                        {it.outcome && it.outcome !== 'Info' && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className={`font-semibold ${
                              it.outcome === 'Validée'
                                ? 'text-emerald-700'
                                : it.outcome === 'Refusée'
                                ? 'text-red-600'
                                : isOverdue
                                ? 'text-red-600'
                                : 'text-amber-700'
                            }`}>
                              {isOverdue ? 'Retour en retard' : it.outcome}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-slate-700">{it.note}</p>

                      {isPending && it.followUpDate && (
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
                          <span className={`inline-flex items-center gap-1 font-medium ${isOverdue ? 'text-red-600' : 'text-amber-700'}`}>
                            <Clock className="w-3 h-3" />
                            Retour prévu le {formatDateTime(it.followUpDate)} (alerte {it.remindBeforeHours ?? 4}h avant)
                          </span>
                          {it.id && (
                            <button
                              type="button"
                              onClick={() => markFollowUpDone(it.id)}
                              className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              Marquer traité
                            </button>
                          )}
                        </div>
                      )}

                      <p className="text-[11px] text-slate-400">
                        {it.userName || 'Équipe'} · {formatDateTime(it.date)}
                      </p>
                    </div>

                    {it.discussionCapture && (
                      <button
                        type="button"
                        onClick={() => setPreviewImg(it.discussionCapture)}
                        className="w-12 h-12 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 shrink-0 hover:border-[#0F62FE] cursor-pointer"
                        title="Voir la capture de discussion"
                      >
                        <img
                          src={it.discussionCapture}
                          alt="Capture discussion"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
          <h2 className="text-base font-bold text-slate-900">Achats ({data.purchases.length}) & Offres ({data.offers.length})</h2>
          {data.purchases.length === 0 && data.offers.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Aucun achat ou offre enregistrée.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.purchases.map((p: any) => (
                <div key={p.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-mono font-bold text-slate-900">{p.orderNumber}</p>
                    <p className="text-slate-500">{p.futureProductId?.name} · Qté {p.quantity}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold tabular-nums">{formatTnd(p.totalEstimatedCost)}</p>
                    <StatusBadge label={p.orderStatus} />
                  </div>
                </div>
              ))}
              {data.offers.map((o: any) => (
                <div key={o.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800">{o.futureProductId?.name || 'Produit'}</p>
                    <p className="text-[11px] text-slate-400">Offre · MOQ {o.minOrderQty}</p>
                  </div>
                  <div className="text-right flex items-center gap-2">
                    {o.discussionCapture && (
                      <button
                        type="button"
                        onClick={() => setPreviewImg(o.discussionCapture)}
                        className="text-slate-400 hover:text-[#0F62FE] cursor-pointer"
                        title="Voir capture"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="font-mono font-bold tabular-nums">{formatTnd(o.unitPrice)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Wholesale Negotiation Modal (Clean & Uncluttered) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Négociation grossiste — ${s.name}`}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Produit négocié (Future Product)</label>
              <select
                value={form.futureProductId}
                onChange={(e) => setForm({ ...form, futureProductId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Échange général (sans produit)</option>
                {futureProducts.map((fp) => (
                  <option key={fp.id} value={fp.id}>{fp.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source de contact</label>
              <select
                value={form.contactSource}
                onChange={(e) => setForm({ ...form, contactSource: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {CONTACT_SOURCES.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date & heure de négociation</label>
              <input
                type="datetime-local"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix d’achat négocié / u (DT)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                placeholder="Optionnel"
                value={form.proposedUnitPrice}
                onChange={(e) => setForm({ ...form, proposedUnitPrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>

          {pricingPreview && (
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Prix vente prévisionnel : <strong className="font-mono text-[#0F62FE]">{formatTnd(pricingPreview.forecastPrice)}</strong>
              </span>
              <span className="text-slate-600">
                Prix min. vente client : <strong className="font-mono text-emerald-700">{formatTnd(pricingPreview.minAllowedPrice)}</strong>
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Note de discussion *</label>
            <textarea
              rows={2}
              required
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ex: Propose 18 DT pour 30 pièces, doit vérifier son stock..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          {/* Simple 2-mode Decision vs Pending Return */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Suite de l’échange</span>
              <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, decisionMode: 'direct', outcome: 'Info' })}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    form.decisionMode === 'direct' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Décision directe
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, decisionMode: 'pending', outcome: 'En attente de retour' })}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    form.decisionMode === 'pending' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  En attente de retour
                </button>
              </div>
            </div>

            {form.decisionMode === 'direct' ? (
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  { value: 'Info', label: 'Simple échange' },
                  { value: 'Validée', label: 'Accord validé' },
                  { value: 'Refusée', label: 'Offre refusée' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm({ ...form, outcome: opt.value as any })}
                    className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                      form.outcome === opt.value
                        ? 'border-[#0F62FE] bg-blue-50 text-[#0F62FE]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">Délai de retour rapide</span>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {[
                      { label: 'Demain', days: 1 },
                      { label: '+2 jours', days: 2 },
                      { label: '+3 jours', days: 3 },
                      { label: '+1 sem.', days: 7 },
                    ].map((d) => (
                      <button
                        key={d.days}
                        type="button"
                        onClick={() => setForm({ ...form, followUpDate: addDaysToLocalDateTime(d.days, 9) })}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#0F62FE] text-slate-700 font-medium cursor-pointer"
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Date & heure prévue *</label>
                    <input
                      type="datetime-local"
                      required
                      value={form.followUpDate}
                      onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">M’alerter avant</label>
                    <select
                      value={form.remindBeforeHours}
                      onChange={(e) => setForm({ ...form, remindBeforeHours: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="0">À l’heure prévue</option>
                      <option value="1">1 heure avant</option>
                      <option value="2">2 heures avant</option>
                      <option value="4">4 heures avant</option>
                      <option value="24">24 heures avant</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <ImageInput
            label="Capture discussion (optionnel)"
            value={form.discussionCapture}
            onChange={(url) => setForm({ ...form, discussionCapture: url })}
            placeholder="Coller un lien ou téléverser une capture"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer</button>
          </div>
        </form>
      </Modal>

      {/* Capture Preview Lightbox */}
      <Modal
        open={Boolean(previewImg)}
        onClose={() => setPreviewImg('')}
        title="Capture de discussion"
        size="lg"
      >
        {previewImg && (
          <div className="flex justify-center bg-slate-50 rounded-xl p-2">
            <img src={previewImg} alt="Capture discussion" referrerPolicy="no-referrer" className="max-h-[70vh] object-contain rounded-lg" />
          </div>
        )}
      </Modal>
    </div>
  );
}

