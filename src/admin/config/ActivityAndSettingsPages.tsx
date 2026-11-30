import React, { useEffect, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, Lock, Save, Settings } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import { useApp } from '../../lib/appContext.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

const ENTITY_OPTIONS = [
  { value: '', label: 'Toutes les entités' },
  { value: 'FutureProduct', label: 'Future Products' },
  { value: 'Supplier', label: 'Fournisseurs' },
  { value: 'SupplierOffer', label: 'Offres fournisseurs' },
  { value: 'PurchaseOrder', label: 'Achats' },
  { value: 'Product', label: 'Produits & Stock' },
  { value: 'Pack', label: 'Packs' },
  { value: 'ProspectClient', label: 'Prospects & Clients' },
  { value: 'Interaction', label: 'Interactions' },
  { value: 'FollowUp', label: 'Follow-ups' },
  { value: 'Sale', label: 'Ventes' },
  { value: 'StoreOrder', label: 'Commandes boutique' },
  { value: 'PricingConfig', label: 'Pricing' },
  { value: 'User', label: 'Collaborateurs' },
];

export function ActivityLogPage() {
  const [items, setItems] = useState<any[]>([]);
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (entityType) params.set('entityType', entityType);
    api.staff
      .get(`/api/admin/activity?${params.toString()}`)
      .then((res) => {
        setItems(res.items || []);
        setTotalPages(res.totalPages || 1);
        setTotal(res.total || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [entityType, page]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Journal d’activité</h1>
          <p className="text-sm text-slate-500">
            Traçabilité complète des actions effectuées par le Super Admin, les collaborateurs et les clients ({total} entrées).
          </p>
        </div>
        <select
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
        >
          {ENTITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Date & Heure</th>
                <th className="py-3 px-3">Acteur</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Entité</th>
                <th className="py-3 px-4">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Chargement du journal...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucune activité enregistrée pour ce filtre.
                  </td>
                </tr>
              ) : (
                items.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{log.actorName}</p>
                      <p className="text-[11px] text-slate-400">
                        {log.actorRole === 'super_admin'
                          ? 'Super Admin'
                          : log.actorRole === 'collaborator'
                          ? 'Collaborateur'
                          : 'Client boutique'}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{log.action}</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={log.entityType} />
                      {log.entityLabel && (
                        <p className="text-[11px] text-slate-600 mt-0.5">{log.entityLabel}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-md">{log.details || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Page {page} sur {totalPages}
            </span>
            <div className="flex items-center gap-2">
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

export function SettingsPage() {
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    storeName: 'MultiShop',
    currency: 'DT',
    allowNegativeStock: false,
    allowCollaboratorViewCost: true,
    blockBelowMinForCollaborator: true,
    aboutText: '',
    contactPhone: '',
    contactEmail: '',
    contactAddress: '',
    customDiscoverySources: [] as string[],
    customClientStatuses: [] as string[],
    customInteractionStatuses: [] as string[],
    customPaymentStatuses: [] as string[],
  });
  const [newListInputs, setNewListInputs] = useState({
    customDiscoverySources: '',
    customClientStatuses: '',
    customInteractionStatuses: '',
    customPaymentStatuses: '',
  });

  useEffect(() => {
    api.staff
      .get('/api/admin/settings')
      .then((res) => {
        if (res.settings) {
          setForm({
            storeName: res.settings.storeName || 'MultiShop',
            currency: res.settings.currency || 'DT',
            allowNegativeStock: Boolean(res.settings.allowNegativeStock),
            allowCollaboratorViewCost: res.settings.allowCollaboratorViewCost !== false,
            blockBelowMinForCollaborator: res.settings.blockBelowMinForCollaborator !== false,
            aboutText: res.settings.aboutText || '',
            contactPhone: res.settings.contactPhone || '',
            contactEmail: res.settings.contactEmail || '',
            contactAddress: res.settings.contactAddress || '',
            customDiscoverySources: res.settings.customDiscoverySources || [],
            customClientStatuses: res.settings.customClientStatuses || [],
            customInteractionStatuses: res.settings.customInteractionStatuses || [],
            customPaymentStatuses: res.settings.customPaymentStatuses || [],
          });
        }
      })
      .catch((err) => notify('error', err?.message || 'Erreur de chargement.'))
      .finally(() => setLoading(false));
  }, []);

  const addCustomValue = (
    key: 'customDiscoverySources' | 'customClientStatuses' | 'customInteractionStatuses' | 'customPaymentStatuses'
  ) => {
    const val = newListInputs[key].trim();
    if (!val) return;
    if (!form[key].includes(val)) {
      setForm((f) => ({ ...f, [key]: [...f[key], val] }));
    }
    setNewListInputs((n) => ({ ...n, [key]: '' }));
  };

  const removeCustomValue = (
    key: 'customDiscoverySources' | 'customClientStatuses' | 'customInteractionStatuses' | 'customPaymentStatuses',
    val: string
  ) => {
    setForm((f) => ({ ...f, [key]: f[key].filter((item) => item !== val) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    try {
      await api.staff.put('/api/admin/settings', form);
      notify('success', 'Paramètres MultiShop enregistrés.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible de sauvegarder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Paramètres généraux</h1>
        <p className="text-sm text-slate-500">
          Configuration de la boutique MultiShop, règles de stock et gouvernance commerciale.
        </p>
      </div>

      {!isSuperAdmin && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Consultation seule — seul le Super Admin peut modifier les paramètres généraux.</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Chargement...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#0F62FE]" />
              <h2 className="font-bold text-slate-900">Identité & Coordonnées Boutique</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom de la boutique</label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={form.storeName}
                  onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Devise principale</label>
                <input
                  type="text"
                  disabled
                  value="Dinar Tunisien (DT)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone support</label>
                <input
                  type="text"
                  disabled={!isSuperAdmin}
                  value={form.contactPhone}
                  onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email de contact</label>
                <input
                  type="email"
                  disabled={!isSuperAdmin}
                  value={form.contactEmail}
                  onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="text-sm">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={form.contactAddress}
                onChange={(e) => setForm((f) => ({ ...f, contactAddress: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-50"
              />
            </div>

            <div className="text-sm">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Texte « À propos » (Front Office)</label>
              <textarea
                rows={3}
                disabled={!isSuperAdmin}
                value={form.aboutText}
                onChange={(e) => setForm((f) => ({ ...f, aboutText: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h2 className="font-bold text-slate-900 text-sm">Règles de contrôle Stock & Ventes</h2>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.blockBelowMinForCollaborator}
                onChange={(e) =>
                  setForm((f) => ({ ...f, blockBelowMinForCollaborator: e.target.checked }))
                }
                className="mt-0.5"
              />
              <span>
                <strong className="text-slate-900 block">
                  Bloquer ou soumettre à exception les ventes sous le prix minimum pour les collaborateurs
                </strong>
                <span className="text-slate-500">
                  Si activé, toute proposition inférieure au prix minimum nécessite une validation Super Admin.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.allowCollaboratorViewCost}
                onChange={(e) =>
                  setForm((f) => ({ ...f, allowCollaboratorViewCost: e.target.checked }))
                }
                className="mt-0.5"
              />
              <span>
                <strong className="text-slate-900 block">
                  Autoriser les collaborateurs à voir le coût estimé
                </strong>
                <span className="text-slate-500">
                  Les coefficients et marges secrètes restent toujours masqués aux collaborateurs.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={form.allowNegativeStock}
                onChange={(e) => setForm((f) => ({ ...f, allowNegativeStock: e.target.checked }))}
                className="mt-0.5"
              />
              <span>
                <strong className="text-slate-900 block">Autoriser le stock négatif globalement</strong>
                <span className="text-slate-500">
                  Désactivé par défaut pour éviter toute vente sur un produit en rupture réelle.
                </span>
              </span>
            </label>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
            <div>
              <h2 className="font-bold text-slate-900 text-sm">Listes & Statuts personnalisables</h2>
              <p className="text-slate-500 mt-0.5">
                Ajoutez vos propres valeurs en complément des options standards (disponibles immédiatement dans les menus déroulants).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  {
                    key: 'customDiscoverySources',
                    label: 'Sources de découverte (Sourcing)',
                    placeholder: 'Ex: Salon pro, Alibaba...',
                  },
                  {
                    key: 'customClientStatuses',
                    label: 'Statuts clients / prospects',
                    placeholder: 'Ex: VIP, Revendeur...',
                  },
                  {
                    key: 'customInteractionStatuses',
                    label: 'Statuts d’interactions',
                    placeholder: 'Ex: Devis envoyé...',
                  },
                  {
                    key: 'customPaymentStatuses',
                    label: 'Statuts paiement achats',
                    placeholder: 'Ex: Virement en cours...',
                  },
                ] as const
              ).map((cfg) => (
                <div key={cfg.key} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <p className="font-bold text-slate-800">{cfg.label}</p>
                  {isSuperAdmin && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newListInputs[cfg.key]}
                        onChange={(e) => setNewListInputs((n) => ({ ...n, [cfg.key]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomValue(cfg.key);
                          }
                        }}
                        placeholder={cfg.placeholder}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomValue(cfg.key)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                      >
                        Ajouter
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {form[cfg.key].length === 0 ? (
                      <span className="text-slate-400 italic">Aucune valeur personnalisée</span>
                    ) : (
                      form[cfg.key].map((val) => (
                        <span
                          key={val}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium"
                        >
                          <span>{val}</span>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => removeCustomValue(cfg.key, val)}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                              aria-label="Supprimer"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isSuperAdmin && (
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Enregistrement...' : 'Enregistrer les paramètres'}</span>
                </button>
              </div>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
