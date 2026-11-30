import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MessageSquare, Plus } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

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

  const [form, setForm] = useState({
    clientId: query.get('clientId') || '',
    targetType: 'product' as 'product' | 'pack',
    productId: '',
    packId: '',
    quantity: '1',
    proposedUnitPrice: '',
    hasDiscount: false,
    discountAmount: '0',
    status: 'Prix proposé',
    notes: '',
    nextContactDate: '',
    nextContactTime: '',
    followUpReason: '',
    approveException: false,
    exceptionNote: '',
  });
  const [targetPricing, setTargetPricing] = useState<{
    minAllowedPrice: number;
    forecastPrice: number;
    storePrice: number;
  } | null>(null);

  const load = async () => {
    const [inter, cl, pr, pk, opt] = await Promise.all([
      api.staff.get('/api/admin/interactions'),
      api.staff.get('/api/admin/clients'),
      api.staff.get('/api/admin/products'),
      api.staff.get('/api/admin/packs'),
      api.staff.get('/api/admin/options'),
    ]);
    setItems(inter.items || []);
    setClients(cl.items || []);
    setProducts(pr.items || []);
    setPacks(pk.items || []);
    if (Array.isArray(opt?.interactionStatuses) && opt.interactionStatuses.length > 0) {
      setInteractionStatuses(opt.interactionStatuses);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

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
        if (!form.proposedUnitPrice) {
          setForm((f) => ({ ...f, proposedUnitPrice: String(res.storePrice || res.forecastPrice || '') }));
        }
      })
      .catch(() => setTargetPricing(null));
  }, [form.targetType, form.productId, form.packId]);

  const proposed = Number(form.proposedUnitPrice) || 0;
  const discount = form.hasDiscount ? Number(form.discountAmount) || 0 : 0;
  const finalUnit = Math.max(0, proposed - discount);
  const isBelowMin = targetPricing ? finalUnit < targetPricing.minAllowedPrice : false;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post('/api/admin/interactions', form);
      notify('success', 'Interaction enregistrée.');
      setModalOpen(false);
      setForm({
        clientId: '',
        targetType: 'product',
        productId: '',
        packId: '',
        quantity: '1',
        proposedUnitPrice: '',
        hasDiscount: false,
        discountAmount: '0',
        status: 'Prix proposé',
        notes: '',
        nextContactDate: '',
        nextContactTime: '',
        followUpReason: '',
        approveException: false,
        exceptionNote: '',
      });
      load();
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
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Conversion en vente impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Interactions & Prospection</h1>
          <p className="text-sm text-slate-500">
            Vérification automatique du prix minimum côté serveur et transformation en vente confirmée.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" />
          <span>Enregistrer une interaction</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Produit / Pack</th>
                <th className="py-3 px-3 text-right">Qté</th>
                <th className="py-3 px-3 text-right">Prix proposé</th>
                <th className="py-3 px-3 text-right">Min. autorisé</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucune interaction enregistrée.
                  </td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-500">{formatDateTime(it.date)}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/clients/${it.clientId?._id}`)}
                        className="font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer"
                      >
                        {it.clientId?.name}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-slate-800">
                      {it.productId?.name || it.packId?.name}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">{it.quantity}</td>
                    <td className={`py-3 px-3 text-right font-mono font-bold ${it.belowMinWarning ? 'text-amber-700' : 'text-slate-900'}`}>
                      {formatTnd(it.finalProposedUnitPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-emerald-700">
                      {formatTnd(it.minAllowedPriceAtTime)}
                    </td>
                    <td className="py-3 px-3"><StatusBadge label={it.status} /></td>
                    <td className="py-3 px-4 text-right">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouvelle interaction de prospection" size="xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
              <select required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner un client...</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
              </select>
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
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span>Prix boutique / conseillé : <strong className="font-mono">{formatTnd(targetPricing.storePrice)}</strong></span>
              <span className="text-emerald-800 font-bold">
                Prix minimum autorisé : <span className="font-mono text-sm">{formatTnd(targetPricing.minAllowedPrice)}</span>
              </span>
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
                <span>Attention : le prix final ({formatTnd(finalUnit)}) est inférieur au minimum autorisé ({formatTnd(targetPricing?.minAllowedPrice)}).</span>
              </div>
              {isSuperAdmin ? (
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={form.approveException} onChange={(e) => setForm({ ...form, approveException: e.target.checked })} />
                  <span>Autoriser cette exception tarifaire (enregistré dans le journal)</span>
                </label>
              ) : (
                <p>L’enregistrement est bloqué sans autorisation du Super Admin.</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Prochaine date de contact (Follow-up)</label>
              <input type="date" value={form.nextContactDate} onChange={(e) => setForm({ ...form, nextContactDate: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Heure prévue</label>
              <input type="time" value={form.nextContactTime} onChange={(e) => setForm({ ...form, nextContactTime: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Motif de relance</label>
              <input type="text" value={form.followUpReason} onChange={(e) => setForm({ ...form, followUpReason: e.target.value })} placeholder="Ex: Confirmer commande" className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer l’interaction</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
