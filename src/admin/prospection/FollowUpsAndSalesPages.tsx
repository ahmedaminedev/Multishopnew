import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bell, ChevronLeft, ChevronRight, Handshake, Plus, Search, ShoppingBag } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

function addDaysYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function FollowUpsPage() {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [scope, setScope] = useState<'all' | 'today' | 'overdue' | 'upcoming'>('all');
  const [items, setItems] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    clientId: '',
    scheduledDate: addDaysYmd(1),
    scheduledTime: '09:00',
    remindBeforeHours: '4',
    reason: '',
    notes: '',
  });

  const load = () => {
    api.staff.get(`/api/admin/follow-ups?scope=${scope}`).then((res) => setItems(res.items || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [scope]);

  useEffect(() => {
    api.staff.get('/api/admin/clients').then((res) => setClients(res.items || [])).catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post('/api/admin/follow-ups', {
        ...form,
        remindBeforeHours: Number(form.remindBeforeHours) || 0,
      });
      notify('success', 'Follow-up planifié.');
      setModalOpen(false);
      setForm({
        clientId: '',
        scheduledDate: addDaysYmd(1),
        scheduledTime: '09:00',
        remindBeforeHours: '4',
        reason: '',
        notes: '',
      });
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur.');
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await api.staff.patch(`/api/admin/follow-ups/${id}`, { status });
    load();
  };

  const getReminderAlertState = (f: any) => {
    if (!['À faire', 'En cours'].includes(f.status) || !f.scheduledDate) return null;
    const due = new Date(f.scheduledDate);
    if (f.scheduledTime && /^\d{1,2}:\d{2}$/.test(f.scheduledTime)) {
      const [h, m] = f.scheduledTime.split(':').map(Number);
      due.setHours(h, m, 0, 0);
    }
    const nowMs = Date.now();
    const remindHours = Math.max(0, Number(f.remindBeforeHours ?? 4));
    const alertMs = due.getTime() - remindHours * 3600_000;
    if (nowMs > due.getTime()) return { type: 'overdue', label: 'En retard' };
    if (nowMs >= alertMs) return { type: 'soon', label: `Rappel actif (${remindHours}h avant)` };
    return null;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Follow-ups & Rappels Clients</h1>
          <p className="text-sm text-slate-500">Planifiez et suivez vos relances prospects avec alerte anticipée.</p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" />
          <span>Planifier un rappel</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'Tous' },
          { id: 'overdue', label: 'En retard' },
          { id: 'today', label: 'Aujourd’hui' },
          { id: 'upcoming', label: 'À venir' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setScope(t.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              scope === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <th className="py-3 px-4">Date prévue</th>
              <th className="py-3 px-3">Client</th>
              <th className="py-3 px-3">Motif</th>
              <th className="py-3 px-3">Responsable</th>
              <th className="py-3 px-3">Statut</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-500">
                  <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  Aucun follow-up dans cette vue.
                </td>
              </tr>
            ) : (
              items.map((f) => {
                const alertState = getReminderAlertState(f);
                return (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-mono text-slate-800">{formatDate(f.scheduledDate)} {f.scheduledTime}</p>
                      {alertState && (
                        <p className={`text-[11px] font-semibold mt-0.5 ${alertState.type === 'overdue' ? 'text-red-600' : 'text-amber-700'}`}>
                          {alertState.label}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/clients/${f.clientId?._id}`)}
                        className="font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer"
                      >
                        {f.clientId?.name}
                      </button>
                      <p className="text-[11px] font-mono text-slate-400">{f.clientId?.phone}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{f.reason}</td>
                    <td className="py-3 px-3 text-slate-600">{f.assignedToName}</td>
                    <td className="py-3 px-3">
                      <select
                        value={f.status}
                        onChange={(e) => updateStatus(f.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {['À faire', 'En cours', 'Terminé', 'Annulé'].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      {['À faire', 'En cours'].includes(f.status) && (
                        <button
                          type="button"
                          onClick={() => updateStatus(f.id, 'Terminé')}
                          className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                        >
                          Terminer
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/interactions?clientId=${f.clientId?._id}`)}
                        className="text-[#0F62FE] font-semibold hover:underline cursor-pointer"
                      >
                        Relancer →
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Planifier un follow-up client">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Client *</label>
            <select required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
              <option value="">Sélectionner...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs font-medium text-slate-600">Délai rapide</span>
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
                  onClick={() => setForm({ ...form, scheduledDate: addDaysYmd(d.days) })}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:border-[#0F62FE] text-slate-700 font-medium cursor-pointer"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date prévue *</label>
              <input type="date" required value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Heure prévue</label>
              <input type="time" value={form.scheduledTime} onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">M’alerter avant</label>
              <select value={form.remindBeforeHours} onChange={(e) => setForm({ ...form, remindBeforeHours: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="0">À l’heure</option>
                <option value="1">1h avant</option>
                <option value="2">2h avant</option>
                <option value="4">4h avant</option>
                <option value="24">24h avant</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motif *</label>
            <input type="text" required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ex: Rappeler pour validation devis" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Planifier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SalesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOption, setSortOption] = useState('saleDate:desc');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [sortBy, sortDir] = sortOption.split(':');
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        sortBy: sortBy || 'saleDate',
        sortDir: sortDir || 'desc',
      });
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const res = await api.staff.get(`/api/admin/sales?${params.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, q, statusFilter, dateFrom, dateTo, sortOption]);

  const changeStatus = async (id: string, status: string) => {
    try {
      await api.staff.patch(`/api/admin/sales/${id}/status`, { status });
      notify('success', 'Statut de vente et stock mis à jour.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Transition impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Ventes confirmées (Prospection)</h1>
        <p className="text-sm text-slate-500">
          Gestion des ventes directes avec réservation et déduction atomique sans doublon ({total} vente(s)).
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="N° vente, client, produit..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Tous les statuts</option>
          {['En attente', 'Confirmée', 'En préparation', 'Livrée', 'Annulée'].map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          title="Date de début"
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          title="Date de fin"
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        />
        <select
          value={sortOption}
          onChange={(e) => {
            setSortOption(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="saleDate:desc">Plus récentes</option>
          <option value="saleDate:asc">Plus anciennes</option>
          <option value="totalPrice:desc">Montant décroissant</option>
          <option value="totalPrice:asc">Montant croissant</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">N° Vente</th>
                <th className="py-3 px-3">Client</th>
                <th className="py-3 px-3">Produit / Pack</th>
                <th className="py-3 px-3 text-right">Qté</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Stock</th>
                <th className="py-3 px-4">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">Chargement...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Handshake className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucune vente trouvée.
                  </td>
                </tr>
              ) : (
                items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {s.saleNumber}
                      <span className="block text-[10px] font-normal text-slate-400">{formatDateTime(s.saleDate)}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{s.clientId?.name}</td>
                    <td className="py-3 px-3 text-slate-700">{s.productId?.name || s.packId?.name}</td>
                    <td className="py-3 px-3 text-right font-mono">{s.quantity}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">{formatTnd(s.totalPrice)}</td>
                    <td className="py-3 px-3 text-slate-500">{s.stockState}</td>
                    <td className="py-3 px-4">
                      <select
                        value={s.status}
                        onChange={(e) => changeStatus(s.id, e.target.value)}
                        className="px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {['En attente', 'Confirmée', 'En préparation', 'Livrée', 'Annulée'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Page {page} sur {totalPages} ({total} ventes)</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StoreOrdersAdminPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [activeDuplicateGroups, setActiveDuplicateGroups] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [q, setQ] = useState('');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);

  // Alert modal for duplicate / multi-source ongoing orders
  const [alertGroup, setAlertGroup] = useState<any | null>(null);
  const [autoShownAlert, setAutoShownAlert] = useState(false);

  // Manual order creation modal (Facebook / TikTok / Instagram / Site Web) - COD ONLY
  const [createOpen, setCreateOpen] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  const [creating, setCreating] = useState(false);
  const [orderForm, setOrderForm] = useState({
    source: 'Facebook',
    customerName: '',
    customerPhone: '',
    city: '',
    deliveryAddress: '',
    deliveryNotes: '',
    items: [{ itemType: 'product' as 'product' | 'pack', itemId: '', quantity: 1 }],
  });

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (sourceFilter) params.set('source', sourceFilter);
      if (q.trim()) params.set('q', q.trim());
      const res = await api.staff.get(`/api/store/admin/orders?${params.toString()}`);
      setItems(res.items || []);
      const groups = res.activeDuplicateGroups || [];
      setActiveDuplicateGroups(groups);

      const firstUnreviewed = groups.find((g: any) => g.hasUnreviewed);
      if (firstUnreviewed && !autoShownAlert) {
        setAlertGroup(firstUnreviewed);
        setAutoShownAlert(true);
      }
    } catch {}
  };

  useEffect(() => {
    load();
  }, [statusFilter, sourceFilter, q]);

  useEffect(() => {
    if (!createOpen || products.length > 0) return;
    Promise.all([
      api.staff.get('/api/admin/products?limit=100'),
      api.staff.get('/api/admin/packs'),
    ])
      .then(([pr, pk]) => {
        setProducts(pr.items || []);
        setPacks(pk.items || []);
      })
      .catch(() => {});
  }, [createOpen]);

  const updateWorkflow = async (
    id: string,
    patch: { status?: string; courierStatus?: string; deliveryStatus?: string }
  ) => {
    try {
      const res = await api.staff.patch(`/api/store/admin/orders/${id}/status`, patch);
      if (patch.deliveryStatus === 'Retour' && res.item?.courierStatus === 'Retour') {
        notify('info', 'Retour enregistré : le statut livreur est passé automatiquement à « Retour » et le stock a été réintégré.');
      } else {
        notify('success', 'Statut de la commande mis à jour.');
      }
      await load();
      // Refresh open alert modal if active
      if (alertGroup) {
        const refreshed = await api.staff.get('/api/store/admin/orders');
        const updatedGroup = (refreshed.activeDuplicateGroups || []).find(
          (g: any) => g.key === alertGroup.key
        );
        setAlertGroup(updatedGroup || null);
      }
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors du changement de statut.');
    }
  };

  const handleMarkReviewed = async (group: any) => {
    const firstId = group?.orders?.[0]?.id;
    if (!firstId) {
      setAlertGroup(null);
      return;
    }
    try {
      await api.staff.post(`/api/store/admin/orders/${firstId}/mark-reviewed`, {});
      notify('success', 'Vérification enregistrée.');
      const refreshed = await api.staff.get('/api/store/admin/orders');
      const nextUnreviewed = (refreshed.activeDuplicateGroups || []).find((g: any) => g.hasUnreviewed);
      setAlertGroup(nextUnreviewed || null);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur.');
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = orderForm.items.filter((it) => it.itemId && it.quantity > 0);
    if (validItems.length === 0) {
      notify('error', 'Ajoutez au moins un produit ou pack.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.staff.post('/api/store/admin/orders', {
        ...orderForm,
        items: validItems,
      });
      notify('success', `Commande ${res.item?.orderNumber} créée (Paiement à la livraison).`);
      setCreateOpen(false);
      setOrderForm({
        source: 'Facebook',
        customerName: '',
        customerPhone: '',
        city: '',
        deliveryAddress: '',
        deliveryNotes: '',
        items: [{ itemType: 'product', itemId: '', quantity: 1 }],
      });
      await load();
      if (res.duplicateAlert?.hasDuplicateOrMulti) {
        setAlertGroup({
          key: 'new-order-alert',
          customerName: res.item.customerName,
          customerPhone: res.item.customerPhone,
          exactMatch: res.duplicateAlert.exactMatch,
          differentSources: res.duplicateAlert.differentSources,
          sources: res.duplicateAlert.sources,
          orders: res.duplicateAlert.relatedOrders,
        });
      }
    } catch (err: any) {
      notify('error', err?.message || 'Création impossible.');
    } finally {
      setCreating(false);
    }
  };

  const displayedItems = onlyDuplicates ? items.filter((o) => Boolean(o.duplicateGroup)) : items;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Gestion des commandes clients</h1>
          <p className="text-sm text-slate-500">
            Suivi simple multi-sources (Site Web, Facebook, TikTok, Instagram) · Paiement à la livraison uniquement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle commande (Réseaux / Site)</span>
        </button>
      </div>

      {/* Quick step-by-step workflow tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: '', label: 'Toutes les commandes' },
          { value: 'En cours', label: '1. En cours (à appeler)' },
          { value: 'Confirmée (par tél)', label: '2. Confirmée (par tél)' },
          { value: 'Livrée au client', label: '3. Livrée au client' },
          { value: 'Retour', label: 'Retours' },
          { value: 'Annulée', label: 'Annulées' },
        ].map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              statusFilter === tab.value
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Alert Banner when same customer has multiple / duplicate ongoing orders */}
      {activeDuplicateGroups.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">
                Alerte vérification ({activeDuplicateGroups.length} client{activeDuplicateGroups.length > 1 ? 's' : ''}) :
              </strong>{' '}
              Un même client possède plusieurs commandes en cours ou une commande identique (même produit ou plusieurs sources).
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyDuplicates((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                onlyDuplicates
                  ? 'bg-amber-900 text-white border-amber-900'
                  : 'bg-white text-amber-900 border-amber-300'
              }`}
            >
              {onlyDuplicates ? 'Afficher toutes' : 'Filtrer ces commandes'}
            </button>
            <button
              type="button"
              onClick={() => setAlertGroup(activeDuplicateGroups[0])}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              Vérifier maintenant
            </button>
          </div>
        </div>
      )}

      {/* Simple Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher N°, nom client, téléphone..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Toutes les sources</option>
          {['Site Web', 'Facebook', 'TikTok', 'Instagram', 'WhatsApp', 'Autre'].map((src) => (
            <option key={src} value={src}>{src}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="">Tous les statuts</option>
          {['En cours', 'Confirmée (par tél)', 'Livrée au client', 'Retour', 'Annulée'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Orders Table with Clear 3-Step Linked Workflow */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Commande & Source</th>
                <th className="py-3 px-3">Client & Adresse</th>
                <th className="py-3 px-3">Articles & Total (À la livraison)</th>
                <th className="py-3 px-3">1. Statut commande</th>
                <th className="py-3 px-3">2. Livreur (si confirmée)</th>
                <th className="py-3 px-4">3. Livraison client</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucune commande trouvée.
                  </td>
                </tr>
              ) : (
                displayedItems.map((o) => {
                  const isConfirmed = o.status === 'Confirmée (par tél)';
                  const deliveryUnlocked =
                    isConfirmed && (o.courierStatus === 'Prise par le livreur' || o.courierStatus === 'Retour');

                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-4 space-y-1">
                        <div className="font-mono font-bold text-slate-900">{o.orderNumber}</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge label={o.source || 'Site Web'} />
                          {o.stockState && o.stockState !== 'none' && <StatusBadge label={o.stockState} />}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">{formatDateTime(o.createdAt)}</div>
                      </td>

                      <td className="py-3 px-3 space-y-1">
                        <p className="font-bold text-slate-900">{o.customerName}</p>
                        <p className="font-mono text-slate-700">{o.customerPhone}</p>
                        <p className="text-[11px] text-slate-500">
                          {o.city ? `${o.city} — ` : ''}{o.deliveryAddress}
                        </p>
                        {o.duplicateGroup && (
                          <button
                            type="button"
                            onClick={() => setAlertGroup(o.duplicateGroup)}
                            className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold text-[11px] hover:bg-amber-200 cursor-pointer"
                          >
                            Alerte : {o.duplicateGroup.orders.length} cmd en cours
                          </button>
                        )}
                      </td>

                      <td className="py-3 px-3 space-y-1">
                        {(o.items || []).map((it: any, idx: number) => (
                          <div key={idx} className="text-slate-700">
                            {it.quantity} × {it.name}
                          </div>
                        ))}
                        <div className="pt-1 font-mono font-extrabold text-slate-900 tabular-nums">
                          {formatTnd(o.totalAmount)}
                        </div>
                      </td>

                      {/* Step 1: En cours -> Annulée | Confirmée (par tél) */}
                      <td className="py-3 px-3">
                        <select
                          value={o.status}
                          onChange={(e) => updateWorkflow(o.id, { status: e.target.value })}
                          className="w-full min-w-[155px] px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
                        >
                          <option value="En cours">En cours</option>
                          <option value="Confirmée (par tél)">Confirmée (par tél)</option>
                          <option value="Annulée">Annulée</option>
                        </select>
                      </td>

                      {/* Step 2: Courier status (unlocked when Confirmée par tél) */}
                      <td className="py-3 px-3">
                        {isConfirmed ? (
                          <select
                            value={o.courierStatus || 'Pas encore prise par le livreur'}
                            onChange={(e) => updateWorkflow(o.id, { courierStatus: e.target.value })}
                            className="w-full min-w-[190px] px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                          >
                            <option value="Pas encore prise par le livreur">Pas encore prise par le livreur</option>
                            <option value="Prise par le livreur">Prise par le livreur</option>
                            <option value="Retour">Retour</option>
                          </select>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            {o.status === 'Annulée' ? 'Commande annulée' : 'Confirmez par tél d’abord'}
                          </span>
                        )}
                      </td>

                      {/* Step 3: Delivery status (unlocked when Prise par le livreur / Retour) */}
                      <td className="py-3 px-4">
                        {deliveryUnlocked ? (
                          <div className="space-y-1">
                            <select
                              value={o.deliveryStatus || 'En cours de livraison'}
                              onChange={(e) => updateWorkflow(o.id, { deliveryStatus: e.target.value })}
                              className="w-full min-w-[175px] px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="En cours de livraison">En cours de livraison</option>
                              <option value="Livrée au client">Livrée au client</option>
                              <option value="Retour">Retour</option>
                            </select>
                            {o.deliveryStatus === 'Retour' && (
                              <p className="text-[10px] text-red-600 font-medium">
                                Retour lié : livreur passé en Retour
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            {isConfirmed ? 'Attente prise livreur' : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Duplicate / Multi-Source Ongoing Orders Alert Popup */}
      <Modal
        open={Boolean(alertGroup)}
        onClose={() => setAlertGroup(null)}
        title="Alerte : Commandes en cours détectées pour le même client"
        subtitle={
          alertGroup
            ? `${alertGroup.customerName} (${alertGroup.customerPhone})`
            : ''
        }
        size="xl"
      >
        {alertGroup && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 space-y-1">
              {alertGroup.exactMatch && (
                <p className="font-bold">
                  • Commande exactement identique détectée (même client et mêmes articles en cours).
                </p>
              )}
              {alertGroup.differentSources && (
                <p className="font-bold">
                  • Plusieurs commandes en cours provenant de sources différentes : {(alertGroup.sources || []).join(' · ')}.
                </p>
              )}
              {!alertGroup.exactMatch && !alertGroup.differentSources && (
                <p className="font-bold">
                  • Ce client possède plusieurs commandes actives simultanément.
                </p>
              )}
              <p className="text-amber-800">
                Vérifiez avec le client avant d’expédier pour éviter un double envoi ou une erreur.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {(alertGroup.orders || []).map((ord: any) => (
                <div key={ord.id} className="p-3.5 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{ord.orderNumber}</span>
                      <StatusBadge label={ord.source || 'Site Web'} />
                      <StatusBadge label={ord.status} />
                    </div>
                    <p className="text-slate-600">
                      {(ord.items || []).map((it: any) => `${it.quantity}× ${it.name}`).join(', ')}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(ord.createdAt)}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 tabular-nums mr-1">
                      {formatTnd(ord.totalAmount)}
                    </span>
                    {ord.status === 'En cours' && (
                      <button
                        type="button"
                        onClick={() => updateWorkflow(ord.id, { status: 'Confirmée (par tél)' })}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
                      >
                        Confirmer (tél)
                      </button>
                    )}
                    {ord.status !== 'Annulée' && (
                      <button
                        type="button"
                        onClick={() => updateWorkflow(ord.id, { status: 'Annulée' })}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold cursor-pointer"
                      >
                        Annuler celle-ci
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAlertGroup(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => handleMarkReviewed(alertGroup)}
                className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer"
              >
                J’ai vérifié, garder ces commandes
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Order Modal (Facebook / TikTok / Instagram / Site Web - COD only) */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle commande client"
        subtitle="Enregistrez une commande reçue sur Facebook, TikTok, Instagram ou par téléphone (paiement à la livraison uniquement)."
        size="lg"
      >
        <form onSubmit={handleCreateManualOrder} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source de la commande *</label>
              <select
                value={orderForm.source}
                onChange={(e) => setOrderForm({ ...orderForm, source: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="Facebook">Facebook</option>
                <option value="TikTok">TikTok</option>
                <option value="Instagram">Instagram</option>
                <option value="Site Web">Site Web</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Autre">Autre</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du client *</label>
              <input
                type="text"
                required
                value={orderForm.customerName}
                onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })}
                placeholder="Ex: Mohamed Ali"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone *</label>
              <input
                type="tel"
                required
                value={orderForm.customerPhone}
                onChange={(e) => setOrderForm({ ...orderForm, customerPhone: e.target.value })}
                placeholder="Ex: 22334455"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ville / Gouvernorat</label>
              <input
                type="text"
                value={orderForm.city}
                onChange={(e) => setOrderForm({ ...orderForm, city: e.target.value })}
                placeholder="Ex: Tunis, Sfax..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse de livraison *</label>
              <input
                type="text"
                required
                value={orderForm.deliveryAddress}
                onChange={(e) => setOrderForm({ ...orderForm, deliveryAddress: e.target.value })}
                placeholder="Rue, numéro, repère..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Articles commandés *</label>
              <button
                type="button"
                onClick={() =>
                  setOrderForm((f) => ({
                    ...f,
                    items: [...f.items, { itemType: 'product', itemId: '', quantity: 1 }],
                  }))
                }
                className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer"
              >
                + Ajouter un article
              </button>
            </div>
            {orderForm.items.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={row.itemType}
                  onChange={(e) => {
                    const next = [...orderForm.items];
                    next[idx] = { ...next[idx], itemType: e.target.value as 'product' | 'pack', itemId: '' };
                    setOrderForm({ ...orderForm, items: next });
                  }}
                  className="col-span-3 px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="product">Produit</option>
                  <option value="pack">Pack</option>
                </select>
                <select
                  required
                  value={row.itemId}
                  onChange={(e) => {
                    const next = [...orderForm.items];
                    next[idx] = { ...next[idx], itemId: e.target.value };
                    setOrderForm({ ...orderForm, items: next });
                  }}
                  className="col-span-6 px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">Sélectionner...</option>
                  {row.itemType === 'product'
                    ? products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatTnd(p.storePrice)} (Stock: {p.stockAvailable})
                        </option>
                      ))
                    : packs.map((pk) => (
                        <option key={pk.id} value={pk.id}>
                          {pk.name} — {formatTnd(pk.storePrice)}
                        </option>
                      ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={row.quantity}
                  onChange={(e) => {
                    const next = [...orderForm.items];
                    next[idx] = { ...next[idx], quantity: Math.max(1, Number(e.target.value) || 1) };
                    setOrderForm({ ...orderForm, items: next });
                  }}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-200 rounded-xl font-mono text-center"
                />
                <button
                  type="button"
                  disabled={orderForm.items.length <= 1}
                  onClick={() =>
                    setOrderForm((f) => ({
                      ...f,
                      items: f.items.filter((_, i) => i !== idx),
                    }))
                  }
                  className="col-span-1 text-xs text-red-500 disabled:opacity-30 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-blue-50 border border-blue-100 px-3.5 py-2.5 text-xs text-slate-700">
            Règlement : <strong>Paiement à la livraison uniquement</strong> · Statut initial : <strong>En cours</strong>.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {creating ? 'Création...' : 'Créer la commande'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
