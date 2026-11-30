import React, { useEffect, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

export function OffersPage() {
  const { navigate } = useRouter();
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    api.staff.get('/api/admin/offers').then((res) => setItems(res.items || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Offres fournisseurs</h1>
        <p className="text-sm text-slate-500">Toutes les propositions tarifaires comparées avec prix prévisionnels calculés.</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Future Product</th>
                <th className="py-3 px-3">Fournisseur</th>
                <th className="py-3 px-3 text-right">Prix achat / u</th>
                <th className="py-3 px-3 text-right">Frais</th>
                <th className="py-3 px-3 text-right">Prix prévisionnel</th>
                <th className="py-3 px-3 text-right">Prix min. autorisé</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-500">Aucune offre fournisseur enregistrée.</td></tr>
              ) : (
                items.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => navigate(`/admin/future-products/${o.futureProductId?._id}`)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-bold text-slate-900">{o.futureProductId?.name}</td>
                    <td className="py-3 px-3 text-slate-700">{o.supplierId?.name}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{formatTnd(o.unitPrice)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{formatTnd((o.transportFee || 0) + (o.extraFees || 0))}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#0F62FE] tabular-nums">{formatTnd(o.pricing?.forecastPrice)}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">{formatTnd(o.pricing?.minAllowedPrice)}</td>
                    <td className="py-3 px-3"><StatusBadge label={o.status} /></td>
                    <td className="py-3 px-4 font-mono text-slate-500">{formatDate(o.offerDate)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PurchasesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [paymentStatuses, setPaymentStatuses] = useState<string[]>(['Non payé', 'Partiellement payé', 'Payé', 'Autre']);
  const [receivePo, setReceivePo] = useState<any>(null);
  const [receiveQty, setReceiveQty] = useState('1');

  const load = () => {
    api.staff.get('/api/admin/purchases').then((res) => setItems(res.items || [])).catch(() => {});
  };
  useEffect(() => {
    load();
    api.staff.get('/api/admin/options').then((opt) => {
      if (Array.isArray(opt?.paymentStatuses) && opt.paymentStatuses.length > 0) {
        setPaymentStatuses(opt.paymentStatuses);
      }
    }).catch(() => {});
  }, []);

  const updateOrder = async (id: string, patch: Record<string, unknown>) => {
    try {
      await api.staff.patch(`/api/admin/purchases/${id}`, patch);
      notify('success', 'Achat mis à jour.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Mise à jour impossible.');
    }
  };

  const confirmReception = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePo) return;
    try {
      await api.staff.post(`/api/admin/purchases/${receivePo.id}/receive`, {
        receivedNow: Number(receiveQty),
      });
      notify('success', 'Réception confirmée et stock mis à jour.');
      setReceivePo(null);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la réception.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Achats fournisseurs</h1>
        <p className="text-sm text-slate-500">
          Suivi distinct de la confirmation de commande, du paiement et de la réception physique en stock.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">N° Achat</th>
                <th className="py-3 px-3">Produit / Fournisseur</th>
                <th className="py-3 px-3 text-right">Coût total</th>
                <th className="py-3 px-3 text-center">Réception</th>
                <th className="py-3 px-3">Statut commande</th>
                <th className="py-3 px-3">Statut paiement</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr><td colSpan={7} className="py-12 text-center text-slate-500">Aucun achat fournisseur enregistré.</td></tr>
              ) : (
                items.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {po.orderNumber}
                      <span className="block text-[10px] font-normal text-slate-400">{formatDate(po.orderDate)}</span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900">{po.futureProductId?.name}</p>
                      <p className="text-[11px] text-slate-500">{po.supplierId?.name}</p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">{formatTnd(po.totalEstimatedCost)}</td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums">
                      {po.receivedQuantity} / {po.quantity}
                    </td>
                    <td className="py-3 px-3">
                      {['Reçu', 'Partiellement reçu', 'Annulé'].includes(po.orderStatus) ? (
                        <StatusBadge label={po.orderStatus} />
                      ) : (
                        <select
                          value={po.orderStatus}
                          onChange={(e) => updateOrder(po.id, { orderStatus: e.target.value })}
                          className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="À confirmer">À confirmer</option>
                          <option value="Commandé">Commandé</option>
                          <option value="En attente">En attente</option>
                          <option value="Annulé">Annulé</option>
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={po.paymentStatus}
                        onChange={(e) => updateOrder(po.id, { paymentStatus: e.target.value })}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {paymentStatuses.map((ps) => (
                          <option key={ps} value={ps}>{ps}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {po.orderStatus !== 'Annulé' && po.receivedQuantity < po.quantity && (
                        <button
                          type="button"
                          onClick={() => {
                            setReceivePo(po);
                            setReceiveQty(String(po.quantity - po.receivedQuantity));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Réceptionner</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(receivePo)}
        onClose={() => setReceivePo(null)}
        title="Confirmer la réception de marchandise"
        subtitle={receivePo ? `${receivePo.orderNumber} — Restant à recevoir : ${receivePo.quantity - receivePo.receivedQuantity}` : ''}
      >
        <form onSubmit={confirmReception} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité reçue maintenant *</label>
            <input
              type="number"
              min="1"
              max={receivePo ? receivePo.quantity - receivePo.receivedQuantity : 1}
              required
              value={receiveQty}
              onChange={(e) => setReceiveQty(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
            />
          </div>
          <p className="text-xs text-slate-500">
            Le stock disponible du produit réel lié augmentera uniquement de la quantité confirmée ci-dessus.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReceivePo(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Valider la réception</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
