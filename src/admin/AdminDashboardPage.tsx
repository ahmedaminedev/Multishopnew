import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Boxes,
  Clock,
  Handshake,
  Layers,
  Package,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatDate, formatDateTime, formatTnd } from '../lib/format.ts';
import { useRouter } from '../lib/router.tsx';
import { StatusBadge } from '../components/ui/StatusBadge.tsx';

export function AdminDashboardPage() {
  const { navigate } = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.staff
      .get('/api/admin/dashboard')
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="h-24 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const sec = data?.sections || {};
  const reminders = data?.reminders || { supplierReminders: [], clientReminders: [], supplierCount: 0, clientCount: 0 };

  const kpiCards = [
    { label: 'Future Products', value: kpis.totalFutureProducts ?? 0, icon: Sparkles, to: '/admin/future-products', tone: 'text-blue-600 bg-blue-50' },
    { label: 'FP en négociation', value: kpis.fpNegotiating ?? 0, icon: Clock, to: '/admin/future-products', tone: 'text-amber-600 bg-amber-50' },
    { label: 'FP fournisseurs confirmés', value: kpis.fpConfirmedSuppliersCount ?? 0, icon: Truck, to: '/admin/future-products', tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Produits réels', value: kpis.totalProducts ?? 0, icon: Package, to: '/admin/products', tone: 'text-slate-700 bg-slate-100' },
    { label: 'Produits en stock', value: kpis.productsInStock ?? 0, icon: Boxes, to: '/admin/stock', tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Stock faible / alerte', value: kpis.lowStockCount ?? 0, icon: AlertTriangle, to: '/admin/stock', tone: 'text-red-600 bg-red-50' },
    { label: 'Achats en attente', value: kpis.pendingPurchaseOrdersCount ?? 0, icon: ShoppingCart, to: '/admin/purchases', tone: 'text-amber-600 bg-amber-50' },
    { label: 'En attente de réception', value: kpis.awaitingReceptionOrdersCount ?? 0, icon: Truck, to: '/admin/purchases', tone: 'text-indigo-600 bg-indigo-50' },
    { label: 'Prospects / Clients', value: kpis.totalProspects ?? 0, icon: Users, to: '/admin/clients', tone: 'text-blue-600 bg-blue-50' },
    { label: 'Clients intéressés', value: kpis.interestedClientsCount ?? 0, icon: Users, to: '/admin/clients', tone: 'text-sky-600 bg-sky-50' },
    { label: 'Follow-ups du jour', value: kpis.todayFollowUpsCount ?? 0, icon: Bell, to: '/admin/follow-ups', tone: 'text-blue-600 bg-blue-50' },
    { label: 'Follow-ups en retard', value: kpis.overdueFollowUpsCount ?? 0, icon: AlertTriangle, to: '/admin/follow-ups', tone: 'text-red-600 bg-red-50' },
    { label: 'Ventes confirmées', value: kpis.confirmedSalesCount ?? 0, icon: Handshake, to: '/admin/sales', tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Packs disponibles', value: kpis.availablePacksCount ?? 0, icon: Layers, to: '/admin/packs', tone: 'text-purple-600 bg-purple-50' },
    { label: 'Commandes boutique actives', value: kpis.pendingStoreOrdersCount ?? 0, icon: ShoppingBag, to: '/admin/orders', tone: 'text-blue-600 bg-blue-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Tableau de bord</h1>
          <p className="text-sm text-slate-500">Vue temps réel de l’activité sourcing, stock, prospection et boutique.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/admin/future-products')}
            className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            + Future Product
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/interactions')}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            + Interaction client
          </button>
        </div>
      </div>

      {Number(kpis.unreviewedDuplicateOrderAlerts) > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950">
              <p className="font-bold text-sm">
                Alerte commandes clients : {kpis.unreviewedDuplicateOrderAlerts} client(s) à vérifier
              </p>
              <p className="text-amber-800 mt-0.5">
                Des commandes identiques ou multi-sources (Site Web, Facebook, TikTok, Instagram) sont en cours pour le même client.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/orders')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
          >
            Vérifier les commandes →
          </button>
        </div>
      )}

      {/* 15 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.to)}
              className="text-left bg-white rounded-2xl border border-slate-200 p-4 hover:border-[#0F62FE] transition-colors cursor-pointer flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{card.value}</p>
              </div>
              <div className={`p-2 rounded-xl shrink-0 ${card.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* 9 Actionable Dashboard Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Derniers Future Products */}
        <DashboardPanel
          title="Derniers Future Products ajoutés"
          actionLabel="Voir tout"
          onAction={() => navigate('/admin/future-products')}
          empty={!sec.latestFutureProducts?.length}
          emptyText="Aucun Future Product enregistré."
        >
          {(sec.latestFutureProducts || []).map((fp: any) => (
            <div
              key={fp.id}
              onClick={() => navigate(`/admin/future-products/${fp.id}`)}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{fp.name}</p>
                <p className="text-xs text-slate-500">{fp.discoverySource} · {formatDate(fp.createdAt)}</p>
              </div>
              <StatusBadge label={fp.status} />
            </div>
          ))}
        </DashboardPanel>

        {/* 2. Dernières offres fournisseurs */}
        <DashboardPanel
          title="Dernières offres fournisseurs"
          actionLabel="Comparer"
          onAction={() => navigate('/admin/offers')}
          empty={!sec.latestOffers?.length}
          emptyText="Aucune offre fournisseur enregistrée."
        >
          {(sec.latestOffers || []).map((o: any) => (
            <div
              key={o.id}
              onClick={() => navigate('/admin/offers')}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {o.futureProductId?.name || 'Produit'}
                </p>
                <p className="text-xs text-slate-500">{o.supplierId?.name || 'Fournisseur'}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-mono font-bold text-slate-900 tabular-nums">{formatTnd(o.unitPrice)}</p>
                <StatusBadge label={o.status} />
              </div>
            </div>
          ))}
        </DashboardPanel>

        {/* 3. Retours grossistes à suivre (Sourcing - séparé des clients) */}
        <DashboardPanel
          title={`Retours grossistes à suivre (${reminders.supplierCount || 0})`}
          actionLabel="Fournisseurs"
          onAction={() => navigate('/admin/suppliers')}
          empty={!reminders.supplierReminders?.length}
          emptyText="Aucun retour grossiste imminent ou en retard."
        >
          {(reminders.supplierReminders || []).map((r: any) => (
            <div
              key={r.interactionId}
              onClick={() => navigate(`/admin/suppliers/${r.supplierId}`)}
              className={`flex items-center justify-between py-2.5 px-2 rounded-xl cursor-pointer gap-3 ${
                r.urgency === 'overdue' ? 'hover:bg-red-50/50' : 'hover:bg-slate-50'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {r.supplierName}
                  {r.futureProductName && <span className="font-normal text-slate-500"> · {r.futureProductName}</span>}
                </p>
                <p className={`text-xs truncate ${r.urgency === 'overdue' ? 'text-red-600' : 'text-amber-700'}`}>
                  {formatDateTime(r.dueAt)} · {r.note}
                </p>
              </div>
              <span className={`text-xs font-bold shrink-0 ${r.urgency === 'overdue' ? 'text-red-600' : 'text-amber-700'}`}>
                {r.urgency === 'overdue' ? 'En retard' : 'Bientôt'}
              </span>
            </div>
          ))}
        </DashboardPanel>

        {/* 4. Relances clients actives & Follow-ups du jour (Prospection) */}
        <DashboardPanel
          title={`Relances clients actives (${reminders.clientCount || 0})`}
          actionLabel="Follow-ups"
          onAction={() => navigate('/admin/follow-ups')}
          empty={!reminders.clientReminders?.length && !sec.todayFollowUps?.length && !sec.overdueFollowUps?.length}
          emptyText="Aucune relance client urgente ou prévue aujourd’hui."
        >
          {(reminders.clientReminders?.length
            ? reminders.clientReminders
            : [...(sec.overdueFollowUps || []), ...(sec.todayFollowUps || [])]
          ).map((f: any) => {
            const clientId = f.clientId?._id || f.clientId;
            const clientName = f.clientName || f.clientId?.name;
            const due = f.dueAt || f.scheduledDate;
            const isOverdue = f.urgency === 'overdue' || (due && new Date(due).getTime() < Date.now());
            return (
              <div
                key={f.id}
                onClick={() => navigate(`/admin/clients/${clientId}`)}
                className={`flex items-center justify-between py-2.5 px-2 rounded-xl cursor-pointer gap-3 ${
                  isOverdue ? 'hover:bg-red-50/50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{clientName}</p>
                  <p className={`text-xs truncate ${isOverdue ? 'text-red-600' : 'text-slate-600'}`}>
                    {f.reason} · {formatDateTime(due)}
                  </p>
                </div>
                <span className={`text-xs font-bold shrink-0 ${isOverdue ? 'text-red-600' : 'text-amber-700'}`}>
                  {isOverdue ? 'En retard' : 'Bientôt'}
                </span>
              </div>
            );
          })}
        </DashboardPanel>

        {/* 5. Produits avec stock faible */}
        <DashboardPanel
          title="Produits avec stock faible"
          actionLabel="Gérer stock"
          onAction={() => navigate('/admin/stock')}
          empty={!sec.lowStockProducts?.length}
          emptyText="Aucune alerte de stock faible."
        >
          {(sec.lowStockProducts || []).map((p: any) => (
            <div
              key={p.id}
              onClick={() => navigate(`/admin/products/${p.id}`)}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                <p className="text-xs font-mono text-slate-500">{p.reference}</p>
              </div>
              <span className="text-xs font-bold text-red-600 font-mono tabular-nums">
                {p.stockAvailable} / min {p.stockMinimum}
              </span>
            </div>
          ))}
        </DashboardPanel>

        {/* 6. Commandes fournisseurs en attente de réception */}
        <DashboardPanel
          title="Achats en attente de réception"
          actionLabel="Réceptionner"
          onAction={() => navigate('/admin/purchases')}
          empty={!sec.awaitingReceptionPurchases?.length}
          emptyText="Aucune commande fournisseur en attente de réception."
        >
          {(sec.awaitingReceptionPurchases || []).map((po: any) => (
            <div
              key={po.id}
              onClick={() => navigate('/admin/purchases')}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {po.orderNumber} · {po.futureProductId?.name}
                </p>
                <p className="text-xs text-slate-500">{po.supplierId?.name}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-mono tabular-nums">
                  {po.receivedQuantity}/{po.quantity}
                </p>
                <StatusBadge label={po.orderStatus} />
              </div>
            </div>
          ))}
        </DashboardPanel>

        {/* 7. Fournisseurs en négociation */}
        <DashboardPanel
          title="Fournisseurs en négociation"
          actionLabel="Voir fournisseurs"
          onAction={() => navigate('/admin/suppliers')}
          empty={!sec.negotiatingSuppliers?.length}
          emptyText="Aucun fournisseur en cours de négociation."
        >
          {(sec.negotiatingSuppliers || []).map((s: any) => (
            <div
              key={s.id}
              onClick={() => navigate(`/admin/suppliers/${s.id}`)}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{s.name}</p>
                <p className="text-xs text-slate-500">{s.companyOrPageName || s.phone || '—'}</p>
              </div>
              <StatusBadge label={s.status} />
            </div>
          ))}
        </DashboardPanel>

        {/* 8. Dernières ventes confirmées */}
        <DashboardPanel
          title="Dernières ventes confirmées"
          actionLabel="Voir ventes"
          onAction={() => navigate('/admin/sales')}
          empty={!sec.latestSales?.length}
          emptyText="Aucune vente enregistrée."
        >
          {(sec.latestSales || []).map((v: any) => (
            <div
              key={v.id}
              onClick={() => navigate('/admin/sales')}
              className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 cursor-pointer gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {v.saleNumber} · {v.clientId?.name}
                </p>
                <p className="text-xs text-slate-500">
                  {v.productId?.name || v.packId?.name} (×{v.quantity})
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-mono font-bold text-slate-900 tabular-nums">{formatTnd(v.totalPrice)}</p>
                <StatusBadge label={v.status} />
              </div>
            </div>
          ))}
        </DashboardPanel>
      </div>

      {/* 9. Dernières activités collaborateurs */}
      <DashboardPanel
        title="Dernières activités de l’équipe"
        actionLabel="Journal complet"
        onAction={() => navigate('/admin/activity')}
        empty={!sec.recentActivities?.length}
        emptyText="Aucune activité récente."
      >
        <div className="divide-y divide-slate-100">
          {(sec.recentActivities || []).map((a: any) => (
            <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-slate-900">{a.actorName}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-700">{a.action}</span>
                {a.entityLabel && (
                  <span className="font-medium text-[#0F62FE] truncate">({a.entityLabel})</span>
                )}
              </div>
              <span className="text-slate-400 font-mono tabular-nums">{formatDateTime(a.createdAt)}</span>
            </div>
          ))}
        </div>
      </DashboardPanel>
    </div>
  );
}

function DashboardPanel({
  title,
  actionLabel,
  onAction,
  empty,
  emptyText,
  children,
}: {
  title: string;
  actionLabel: string;
  onAction: () => void;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-2">
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onAction}
            className="text-xs font-semibold text-[#0F62FE] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {empty ? (
          <p className="py-6 text-center text-xs text-slate-400">{emptyText}</p>
        ) : (
          <div className="divide-y divide-slate-100">{children}</div>
        )}
      </div>
    </section>
  );
}
