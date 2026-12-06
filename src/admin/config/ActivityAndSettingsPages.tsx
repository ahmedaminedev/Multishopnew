import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, getStaffToken } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/format.ts';
import { useApp } from '../../lib/appContext.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import type { HeroSlide } from '../../lib/types.ts';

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

const EMPTY_SLIDE: HeroSlide = {
  badge: 'Offre Spéciale',
  titleStart: 'Découvrez notre sélection ',
  titleHighlight: 'au meilleur prix !',
  subtitle: 'Qualité, choix et paiement à la livraison partout en Tunisie.',
  ctaLabel: 'Voir nos produits',
  ctaTo: '/produits',
  image: '',
};

export function SettingsPage() {
  const { staffUser, notify, refreshStoreSettings } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    storeName: 'MultiShop',
    logoUrl: '',
    heroSlides: [] as HeroSlide[],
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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dbStatus, setDbStatus] = useState<{
    db: {
      connected: boolean;
      mode: 'external' | 'local' | 'embedded' | 'disconnected';
      dbName: string;
      host: string;
      port: number | null;
      error: string | null;
    };
    stats: Record<string, number>;
    totalDocuments: number;
  } | null>(null);
  const [dbLoading, setDbLoading] = useState(false);
  const [dbBusy, setDbBusy] = useState<'seed' | 'import' | 'export' | null>(null);
  const [confirmSeedOpen, setConfirmSeedOpen] = useState(false);
  const [pendingJsonImport, setPendingJsonImport] = useState<{
    fileName: string;
    payload: unknown;
    collectionCount: number;
    totalDocuments: number;
  } | null>(null);

  const loadSettingsForm = () =>
    api.staff.get('/api/admin/settings').then((res) => {
      if (res.settings) {
        setForm({
          storeName: res.settings.storeName || 'MultiShop',
          logoUrl: res.settings.logoUrl || '',
          heroSlides: Array.isArray(res.settings.heroSlides) ? res.settings.heroSlides : [],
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
    });

  const loadDbStatus = async () => {
    if (!isSuperAdmin) return;
    setDbLoading(true);
    try {
      const res = await api.staff.get('/api/admin/database/status');
      setDbStatus(res);
    } catch (err: any) {
      notify('error', err?.message || 'Impossible de lire le statut MongoDB.');
    } finally {
      setDbLoading(false);
    }
  };

  useEffect(() => {
    loadSettingsForm()
      .catch((err) => notify('error', err?.message || 'Erreur de chargement.'))
      .finally(() => setLoading(false));
    if (isSuperAdmin) {
      loadDbStatus();
    }
  }, [isSuperAdmin]);

  const addHeroSlide = () => {
    setForm((f) => ({ ...f, heroSlides: [...f.heroSlides, { ...EMPTY_SLIDE }] }));
  };

  const updateHeroSlide = (idx: number, patch: Partial<HeroSlide>) => {
    setForm((f) => ({
      ...f,
      heroSlides: f.heroSlides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const removeHeroSlide = (idx: number) => {
    setForm((f) => ({
      ...f,
      heroSlides: f.heroSlides.filter((_, i) => i !== idx),
    }));
  };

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
      await refreshStoreSettings();
      notify('success', 'Paramètres MultiShop enregistrés.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible de sauvegarder.');
    } finally {
      setSaving(false);
    }
  };

  const RECOGNIZED_COLLECTION_KEYS = [
    'storesettings',
    'pricingconfigs',
    'producttypes',
    'categories',
    'ageranges',
    'suppliers',
    'futureproducts',
    'supplieroffers',
    'purchaseorders',
    'products',
    'stockmovements',
    'packs',
    'prospectclients',
    'interactions',
    'followups',
    'sales',
    'storeorders',
    'activitylogs',
  ];

  const handleConfirmImportSeed = async () => {
    setDbBusy('seed');
    try {
      const res = await api.staff.post('/api/admin/database/import-seed', {});
      setDbStatus({ db: res.db, stats: res.stats, totalDocuments: res.totalDocuments });
      await Promise.all([loadSettingsForm(), refreshStoreSettings()]);
      setConfirmSeedOpen(false);
      notify(
        'success',
        `Base multishopnews réinitialisée (${res.totalDocuments} document(s) présents).`
      );
    } catch (err: any) {
      notify('error', err?.message || 'Échec de la réinitialisation depuis multishopnews.json.');
    } finally {
      setDbBusy(null);
    }
  };

  const handleJsonFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      notify('error', 'Fichier trop volumineux (limite maximale : 10 Mo).');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        notify('error', 'Structure JSON invalide : un objet JSON multishopnews est requis.');
        return;
      }

      const source =
        parsed.collections && typeof parsed.collections === 'object' && !Array.isArray(parsed.collections)
          ? parsed.collections
          : parsed;

      let collectionCount = 0;
      let totalDocuments = 0;
      for (const key of RECOGNIZED_COLLECTION_KEYS) {
        if (Array.isArray(source[key])) {
          collectionCount += 1;
          totalDocuments += source[key].length;
        }
      }

      if (collectionCount === 0 || totalDocuments === 0) {
        notify(
          'error',
          'Aucune collection ou donnée multishopnews reconnue dans ce fichier JSON.'
        );
        return;
      }

      setPendingJsonImport({
        fileName: file.name,
        payload: parsed,
        collectionCount,
        totalDocuments,
      });
    } catch {
      notify('error', 'Impossible de lire ce fichier : vérifiez que le JSON est valide.');
    }
  };

  const handleConfirmJsonImport = async () => {
    if (!pendingJsonImport) return;
    setDbBusy('import');
    try {
      const res = await api.staff.post('/api/admin/database/import-json', pendingJsonImport.payload);
      setDbStatus({ db: res.db, stats: res.stats, totalDocuments: res.totalDocuments });
      await Promise.all([loadSettingsForm(), refreshStoreSettings()]);
      setPendingJsonImport(null);
      notify(
        'success',
        `Import JSON réussi dans multishopnews (${res.totalDocuments} document(s)).`
      );
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de l’import JSON.');
    } finally {
      setDbBusy(null);
    }
  };

  const handleExportJson = async () => {
    setDbBusy('export');
    try {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      const token = getStaffToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/admin/database/export', {
        method: 'GET',
        headers,
        credentials: 'include',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Erreur serveur (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const dateStamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `multishopnews-backup-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify('success', 'Export JSON multishopnews téléchargé.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible d’exporter la base en JSON.');
    } finally {
      setDbBusy(null);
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

          {/* Apparence Boutique : Logo & Affiches Accueil */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#0F62FE]" />
                <div>
                  <h2 className="font-bold text-slate-900">Apparence Boutique (Logo & Affiches Accueil)</h2>
                  <p className="text-xs text-slate-500">
                    Importez un fichier ou collez une URL pour le logo du site et les bannières de la page d’accueil.
                  </p>
                </div>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={addHeroSlide}
                  className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0F62FE] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une affiche</span>
                </button>
              )}
            </div>

            {isSuperAdmin ? (
              <ImageInput
                label="Logo du site (optionnel — remplace le logo SVG MultiShop)"
                value={form.logoUrl}
                onChange={(url) => setForm((f) => ({ ...f, logoUrl: url }))}
                placeholder="https://... ou importer votre logo PNG/JPG/WEBP"
              />
            ) : form.logoUrl ? (
              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-700 block">Logo actuel</span>
                <img src={form.logoUrl} alt="Logo" referrerPolicy="no-referrer" className="h-12 object-contain" />
              </div>
            ) : null}

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-800">
                Affiches / Bannières de la page d’accueil ({form.heroSlides.length})
              </p>
              {form.heroSlides.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4 border border-dashed border-slate-200">
                  Aucune affiche enregistrée dans MongoDB. Cliquez sur « Ajouter une affiche » pour créer ou importer vos bannières de page d’accueil.
                </p>
              ) : (
                <div className="space-y-4">
                  {form.heroSlides.map((slide, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">Affiche #{idx + 1}</span>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => removeHeroSlide(idx)}
                            className="text-xs text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Retirer</span>
                          </button>
                        )}
                      </div>

                      {isSuperAdmin && (
                        <ImageInput
                          label="Image de l’affiche (importer ou URL)"
                          value={slide.image || ''}
                          onChange={(url) => updateHeroSlide(idx, { image: url })}
                          placeholder="https://... ou importer une affiche produit"
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Badge</label>
                          <input
                            type="text"
                            disabled={!isSuperAdmin}
                            value={slide.badge}
                            onChange={(e) => updateHeroSlide(idx, { badge: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Bouton CTA & Lien</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              disabled={!isSuperAdmin}
                              value={slide.ctaLabel}
                              onChange={(e) => updateHeroSlide(idx, { ctaLabel: e.target.value })}
                              placeholder="Voir nos produits"
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                            />
                            <input
                              type="text"
                              disabled={!isSuperAdmin}
                              value={slide.ctaTo}
                              onChange={(e) => updateHeroSlide(idx, { ctaTo: e.target.value })}
                              placeholder="/produits"
                              className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Titre (début)</label>
                          <input
                            type="text"
                            disabled={!isSuperAdmin}
                            value={slide.titleStart}
                            onChange={(e) => updateHeroSlide(idx, { titleStart: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-medium text-slate-600 mb-1">Titre (partie bleue mise en avant)</label>
                          <input
                            type="text"
                            disabled={!isSuperAdmin}
                            value={slide.titleHighlight}
                            onChange={(e) => updateHeroSlide(idx, { titleHighlight: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-medium text-slate-600 mb-1">Sous-titre</label>
                          <input
                            type="text"
                            disabled={!isSuperAdmin}
                            value={slide.subtitle}
                            onChange={(e) => updateHeroSlide(idx, { subtitle: e.target.value })}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                  className="px-5 py-2.5 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Enregistrement...' : 'Enregistrer les paramètres'}</span>
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {isSuperAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#0F62FE] shrink-0" />
              <div>
                <h2 className="font-bold text-slate-900">Base de données MongoDB (multishopnews)</h2>
                <p className="text-xs text-slate-500">
                  État de connexion en direct, réinitialisation et synchronisation JSON entre aperçu et PC local.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadDbStatus}
              disabled={dbLoading}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>

          {dbStatus ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-3.5 border-y border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block mb-1">Base active</span>
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {dbStatus.db.dbName}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 font-medium block mb-1">Mode de connexion</span>
                  {dbStatus.db.mode === 'local' ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>MongoDB local (Compass)</span>
                    </span>
                  ) : dbStatus.db.mode === 'external' ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F62FE]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>MongoDB externe</span>
                    </span>
                  ) : dbStatus.db.mode === 'embedded' ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                      <HardDrive className="w-4 h-4 shrink-0" />
                      <span>Base intégrée (aperçu)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Déconnectée</span>
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-slate-400 font-medium block mb-1">Hôte & Port</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {dbStatus.db.host
                      ? dbStatus.db.port
                        ? `${dbStatus.db.host}:${dbStatus.db.port}`
                        : dbStatus.db.host
                      : 'Stockage intégré'}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 font-medium block mb-1">Total documents</span>
                  <span className="font-bold text-sm text-slate-900 tabular-nums">
                    {dbStatus.totalDocuments}
                  </span>
                </div>
              </div>

              {dbStatus.db.mode === 'embedded' && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  Cet environnement utilise la base intégrée <span className="font-mono font-semibold">multishopnews</span>. Pour transférer vos données vers votre MongoDB Compass local, cliquez sur <strong>Exporter la base (JSON)</strong> puis importez le fichier en local.
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                {[
                  { label: 'Produits', value: dbStatus.stats.products ?? 0 },
                  { label: 'Future Products', value: dbStatus.stats.futureproducts ?? 0 },
                  { label: 'Fournisseurs', value: dbStatus.stats.suppliers ?? 0 },
                  { label: 'Packs', value: dbStatus.stats.packs ?? 0 },
                  {
                    label: 'Prospects & Ventes',
                    value: (dbStatus.stats.prospectclients ?? 0) + (dbStatus.stats.sales ?? 0),
                  },
                  { label: 'Commandes boutique', value: dbStatus.stats.storeorders ?? 0 },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                  >
                    <span className="text-[11px] text-slate-500 block truncate">{metric.label}</span>
                    <span className="text-base font-extrabold text-slate-900 tabular-nums mt-0.5 block">
                      {metric.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-6 text-center text-xs text-slate-500">
              {dbLoading ? 'Lecture des statistiques MongoDB...' : 'Statistiques indisponibles.'}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleJsonFileSelected}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={dbBusy !== null}
              onClick={() => setConfirmSeedOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>Réinitialiser / Importer multishopnews.json</span>
            </button>

            <button
              type="button"
              disabled={dbBusy !== null}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Importer un fichier JSON</span>
            </button>

            <button
              type="button"
              disabled={dbBusy !== null}
              onClick={handleExportJson}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{dbBusy === 'export' ? 'Export en cours...' : 'Exporter la base (JSON)'}</span>
            </button>
          </div>
        </div>
      )}

      <Modal
        open={confirmSeedOpen}
        onClose={() => !dbBusy && setConfirmSeedOpen(false)}
        title="Réinitialiser la base multishopnews"
        subtitle="Importation complète depuis le fichier multishopnews.json du projet"
        size="md"
      >
        <div className="space-y-4 text-sm text-slate-600">
          <p>
            Cette action va remplacer les collections métier de la base{' '}
            <strong className="font-mono text-slate-900">multishopnews</strong> (produits, catégories, fournisseurs, prospects, ventes, commandes et paramètres) par le jeu de données initial de{' '}
            <strong className="font-mono text-slate-900">multishopnews.json</strong>.
          </p>
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
            Vos comptes Super Admin, collaborateurs et comptes clients restent conservés.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={dbBusy === 'seed'}
              onClick={() => setConfirmSeedOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={dbBusy === 'seed'}
              onClick={handleConfirmImportSeed}
              className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {dbBusy === 'seed' ? 'Importation...' : 'Confirmer la réinitialisation'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(pendingJsonImport)}
        onClose={() => !dbBusy && setPendingJsonImport(null)}
        title="Importer un fichier JSON dans multishopnews"
        subtitle={pendingJsonImport?.fileName}
        size="md"
      >
        {pendingJsonImport && (
          <div className="space-y-4 text-sm text-slate-600">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
              <div>
                <span className="text-slate-500 block">Collections détectées</span>
                <span className="font-bold text-base text-slate-900 tabular-nums">
                  {pendingJsonImport.collectionCount}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Documents à importer</span>
                <span className="font-bold text-base text-slate-900 tabular-nums">
                  {pendingJsonImport.totalDocuments}
                </span>
              </div>
            </div>
            <p>
              Les données actuelles des collections détectées dans{' '}
              <strong className="font-mono text-slate-900">multishopnews</strong> seront remplacées par le contenu de ce fichier JSON. Les comptes utilisateurs ne seront pas supprimés.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={dbBusy === 'import'}
                onClick={() => setPendingJsonImport(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={dbBusy === 'import'}
                onClick={handleConfirmJsonImport}
                className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {dbBusy === 'import' ? 'Importation...' : 'Lancer l’import JSON'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
