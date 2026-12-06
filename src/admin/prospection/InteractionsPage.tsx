import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MessageSquare, Plus, Search } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';

const INTERACTION_STATUSES = [
  'Première prise de contact',
  'Intéressé',
  'Prix proposé',
  'En attente',
  'À recontacter',
  'Vente confirmée',
  'Non intéressé',
  'Annulé',
];

const CONTACT_SOURCES = ['Facebook', 'Instagram', 'TikTok', 'WhatsApp', 'Téléphone', 'Recommandation', 'Site Web', 'Autre'];

function toLocalDateTimeInput(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addDaysYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function InteractionsPage() {
  const { query, navigate } = useRouter();
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [items, setItems] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  const [interactionStatuses, setInteractionStatuses] = useState<string[]>(INTERACTION_STATUSES);
  const [modalOpen, setModalOpen] = useState(Boolean(query.get('clientId')));
  const [previewImg, setPreviewImg] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [form, setForm] = useState({
    clientId: query.get('clientId') || '',
    contactSource: 'Facebook',
    date: toLocalDateTimeInput(),
    targetType: 'product' as 'product' | 'pack',
    productId: '',
    packId: '',
    quantity: '1',
    proposedUnitPrice: '',
    hasDiscount: false,
    discountAmount: '0',
    followUpMode: 'immediate' as 'immediate' | 'followup',
    status: 'Prix proposé',
    notes: '',
    discussionCapture: '',
    nextContactDate: addDaysYmd(2),
    nextContactTime: '09:00',
    remindBeforeHours: '4',
    followUpReason: '',
    approveException: false,
    exceptionNote: '',
  });
  const [targetPricing, setTargetPricing] = useState<{
    minAllowedPrice: number;
    forecastPrice: number;
    storePrice: number;
    estimatedCost?: number;
  } | null>(null);

  const loadInteractions = async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (statusFilter) params.set('status', statusFilter);
    const inter = await api.staff.get(`/api/admin/interactions?${params.toString()}`);
    setItems(inter.items || []);
  };

  const loadRefs = async () => {
    const [cl, pr, pk, opt] = await Promise.all([
      api.staff.get('/api/admin/clients'),
      api.staff.get('/api/admin/products'),
      api.staff.get('/api/admin/packs'),
      api.staff.get('/api/admin/options'),
    ]);
    setClients(cl.items || []);
    setProducts(pr.items || []);
    setPacks(pk.items || []);
    if (Array.isArray(opt?.interactionStatuses) && opt.interactionStatuses.length > 0) {
      setInteractionStatuses(opt.interactionStatuses);
    }
  };

  useEffect(() => {
    loadRefs().catch(() => {});
  }, []);

  useEffect(() => {
    loadInteractions().catch(() => {});
  }, [q, statusFilter]);

  // Auto-prefill source when clientId comes from query param and clients load
  useEffect(() => {
    if (!form.clientId || clients.length === 0) return;
    const match = clients.find((c) => c.id === form.clientId);
    if (match?.source) {
      setForm((f) => ({ ...f, contactSource: match.source }));
    }
  }, [clients, form.clientId]);

  // Fetch authoritative backend min price when selecting product or pack
  useEffect(() => {
    const targetId = form.targetType === 'pack' ? form.packId : form.productId;
    if (!targetId) {
      setTargetPricing(null);
      return;
    }
    api.staff
      .get(`/api/admin/interactions/min-price?targetType=${form.targetType}&targetId=${targetId}`)
      .then((res) => {
        setTargetPricing(res);
        setForm((f) =>
          f.proposedUnitPrice ? f : { ...f, proposedUnitPrice: String(res.storePrice || res.forecastPrice || '') }
        );
      })
      .catch(() => setTargetPricing(null));
  }, [form.targetType, form.productId, form.packId]);

  const proposed = Number(form.proposedUnitPrice) || 0;
  const discount = form.hasDiscount ? Number(form.discountAmount) || 0 : 0;
  const finalUnit = Math.max(0, proposed - discount);
  const isBelowMin = targetPricing ? finalUnit < targetPricing.minAllowedPrice : false;
  const netMarginUnit =
    isSuperAdmin && targetPricing?.estimatedCost !== undefined
      ? finalUnit - targetPricing.estimatedCost
      : null;

  const openNewModal = () => {
    setForm({
      clientId: '',
      contactSource: 'Facebook',
      date: toLocalDateTimeInput(),
      targetType: 'product',
      productId: '',
      packId: '',
      quantity: '1',
      proposedUnitPrice: '',
      hasDiscount: false,
      discountAmount: '0',
      followUpMode: 'immediate',
      status: 'Prix proposé',
      notes: '',
      discussionCapture: '',
      nextContactDate: addDaysYmd(2),
      nextContactTime: '09:00',
      remindBeforeHours: '4',
      followUpReason: '',
      approveException: false,
      exceptionNote: '',
    });
    setModalOpen(true);
  };

  const handleClientChange = (clientId: string) => {
    const selected = clients.find((c) => c.id === clientId);
    setForm((f) => ({
      ...f,
      clientId,
      contactSource: selected?.source || f.contactSource,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        date: form.date ? new Date(form.date).toISOString() : undefined,
        nextContactDate: form.followUpMode === 'followup' ? form.nextContactDate : '',
        nextContactTime: form.followUpMode === 'followup' ? form.nextContactTime : '',
        remindBeforeHours: Number(form.remindBeforeHours) || 0,
        followUpReason: form.followUpMode === 'followup' ? form.followUpReason : '',
      };
      await api.staff.post('/api/admin/interactions', payload);
      notify('success', 'Négociation client enregistrée.');
      setModalOpen(false);
      loadInteractions();
    } catch (err: any) {
      notify('error', err?.message || 'Impossible d’enregistrer l’interaction.');
    }
  };

  const confirmSaleFromInteraction = async (it: any) => {
    try {
      await api.staff.post('/api/admin/sales', {
        clientId: it.clientId?._id || it.clientId,
        interactionId: it.id,
        targetType: it.targetType,
        productId: it.productId?._id || it.productId,
        packId: it.packId?._id || it.packId,
        quantity: it.quantity,
        unitPrice: it.finalProposedUnitPrice,
        discount: 0,
        status: 'Confirmée',
      });
      notify('success', 'Vente confirmée et stock réservé !');
      loadInteractions();
    } catch (err: any) {
      notify('error', err?.message || 'Conversion en vente impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Négociations Clients (Prospection)</h1>
          <p className="text-sm text-slate-500">
            Contrôle temps réel du prix minimum, relances planifiées et conversion en vente.
          </p>
        </div>
        <button type="button" onClick={openNewModal} className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" />
          <span>Nouvelle négociation</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Client, produit, source, note..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Tous les statuts</option>
          {interactionStatuses.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Date & Source</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Produit / Pack</th>
                <th className="py-3 px-3 text-right">Qté</th>
                <th className="py-3 px-3 text-right">Prix proposé</th>
                <th className="py-3 px-3 text-right">Min. autorisé</th>
                <th className="py-3 px-3">Statut & Relance</th>
                <th className="py-3 px-3 text-center">Preuve</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucune négociation client enregistrée.
                  </td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-mono text-slate-700">{formatDateTime(it.date)}</p>
                      <p className="text-[11px] text-slate-400">{it.contactSource || it.clientId?.source || '—'}</p>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/clients/${it.clientId?._id}`)}
                        className="font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer text-left"
                      >
                        {it.clientId?.name}
                      </button>
                      <p className="text-[11px] font-mono text-slate-400">{it.clientId?.phone}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-800">
                      <p className="font-medium">{it.productId?.name || it.packId?.name}</p>
                      {it.notes && <p className="text-[11px] text-slate-400 truncate max-w-[220px]">{it.notes}</p>}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{it.quantity}</td>
                    <td className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${it.belowMinWarning ? 'text-amber-700' : 'text-slate-900'}`}>
                      {formatTnd(it.finalProposedUnitPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700 tabular-nums">
                      {formatTnd(it.minAllowedPriceAtTime)}
                    </td>
                    <td className="py-3 px-3 space-y-1">
                      <StatusBadge label={it.status} />
                      {it.nextContactDate && !it.convertedSaleId && (
                        <p className="text-[11px] text-amber-700 flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formatDateTime(it.nextContactDate)}</span>
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {it.discussionCapture ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImg(it.discussionCapture)}
                          className="w-9 h-9 rounded-lg border border-slate-200 overflow-hidden inline-block hover:border-[#0F62FE] cursor-pointer"
                          title="Voir la capture de discussion"
                        >
                          <img src={it.discussionCapture} alt="Capture" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!it.convertedSaleId ? (
                        <button
                          type="button"
                          onClick={() => confirmSaleFromInteraction(it)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirmer vente</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-700">Vente créée</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouvelle négociation client" size="xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
              <select required value={form.clientId} onChange={(e) => handleClientChange(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner un client...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source de contact</label>
              <select value={form.contactSource} onChange={(e) => setForm({ ...form, contactSource: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                {CONTACT_SOURCES.map((src) => <option key={src} value={src}>{src}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date & heure</label>
              <input type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type d’article</label>
              <select
                value={form.targetType}
                onChange={(e) => setForm({ ...form, targetType: e.target.value as any, productId: '', packId: '', proposedUnitPrice: '' })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="product">Produit individuel</option>
                <option value="pack">Pack commercial</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {form.targetType === 'pack' ? 'Pack concerné *' : 'Produit concerné *'}
              </label>
              {form.targetType === 'product' ? (
                <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value, proposedUnitPrice: '' })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                  <option value="">Sélectionner un produit...</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.reference})</option>)}
                </select>
              ) : (
                <select required value={form.packId} onChange={(e) => setForm({ ...form, packId: e.target.value, proposedUnitPrice: '' })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                  <option value="">Sélectionner un pack...</option>
                  {packs.map((pk) => <option key={pk.id} value={pk.id}>{pk.name} ({pk.reference})</option>)}
                </select>
              )}
            </div>
          </div>

          {targetPricing && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">
                Prix boutique : <strong className="font-mono text-slate-900">{formatTnd(targetPricing.storePrice)}</strong>
              </span>
              <span className="text-emerald-800 font-bold">
                Minimum autorisé : <span className="font-mono text-sm">{formatTnd(targetPricing.minAllowedPrice)}</span>
              </span>
              {netMarginUnit !== null && (
                <span className={`font-bold ${netMarginUnit <= 0 ? 'text-red-600' : 'text-slate-700'}`}>
                  Marge nette estimée :{' '}
                  <span className="font-mono">
                    {netMarginUnit > 0 ? `+${formatTnd(netMarginUnit)}` : formatTnd(netMarginUnit)} / u
                  </span>
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité *</label>
              <input type="number" min="1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix proposé / unité (DT) *</label>
              <input type="number" step="0.001" min="0" required value={form.proposedUnitPrice} onChange={(e) => setForm({ ...form, proposedUnitPrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut discussion</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                {interactionStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.hasDiscount} onChange={(e) => setForm({ ...form, hasDiscount: e.target.checked })} />
              <span>Appliquer une remise</span>
            </label>
            {form.hasDiscount && (
              <div className="flex items-center gap-2">
                <input type="number" step="0.001" min="0" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} className="w-28 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg font-mono" />
                <span className="text-xs text-slate-600">DT / unité · Net : <strong className="font-mono">{formatTnd(finalUnit)}</strong></span>
              </div>
            )}
          </div>

          {isBelowMin && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2 text-xs text-red-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>Attention : le prix final ({formatTnd(finalUnit)}) passe sous le minimum autorisé ({formatTnd(targetPricing?.minAllowedPrice)}).</span>
              </div>
              {isSuperAdmin ? (
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={form.approveException} onChange={(e) => setForm({ ...form, approveException: e.target.checked })} />
                  <span>Autoriser cette exception tarifaire (enregistré dans le journal)</span>
                </label>
              ) : (
                <p>L’enregistrement est bloqué pour protéger la marge nette sans autorisation Super Admin.</p>
              )}
            </div>
          )}

          {/* Clean 2-mode Decision vs Follow-up */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Prochaine étape (Relance)</span>
              <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, followUpMode: 'immediate' })}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    form.followUpMode === 'immediate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Aucune relance
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, followUpMode: 'followup', status: 'En attente' })}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    form.followUpMode === 'followup' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Réponse attendue (Planifier rappel)
                </button>
              </div>
            </div>

            {form.followUpMode === 'followup' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">Raccourcis délai client</span>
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
                        onClick={() => setForm({ ...form, nextContactDate: addDaysYmd(d.days) })}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#0F62FE] text-slate-700 font-medium cursor-pointer"
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Date prévue *</label>
                    <input type="date" required value={form.nextContactDate} onChange={(e) => setForm({ ...form, nextContactDate: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Heure prévue</label>
                    <input type="time" value={form.nextContactTime} onChange={(e) => setForm({ ...form, nextContactTime: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">M’alerter avant</label>
                    <select value={form.remindBeforeHours} onChange={(e) => setForm({ ...form, remindBeforeHours: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white">
                      <option value="0">À l’heure prévue</option>
                      <option value="1">1 heure avant</option>
                      <option value="2">2 heures avant</option>
                      <option value="4">4 heures avant</option>
                      <option value="24">24 heures avant</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Motif</label>
                    <input type="text" value={form.followUpReason} onChange={(e) => setForm({ ...form, followUpReason: e.target.value })} placeholder="Ex: Retour client" className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white" />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Ex: Le client hésite sur la couleur, revient dans 2 jours..." className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <ImageInput
              label="Capture discussion (optionnel)"
              value={form.discussionCapture}
              onChange={(url) => setForm({ ...form, discussionCapture: url })}
              placeholder="Coller un lien ou téléverser une capture"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer l’interaction</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewImg)}
        onClose={() => setPreviewImg('')}
        title="Capture de discussion client"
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

