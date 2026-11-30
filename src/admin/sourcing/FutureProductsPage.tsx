import React, { useEffect, useState } from 'react';
import { Archive, ChevronLeft, ChevronRight, ExternalLink, Eye, Plus, RotateCcw, Search, Sparkles } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';

const FP_STATUSES = [
  'Nouveau',
  'À étudier',
  'Recherche de grossistes',
  'En négociation',
  'Offre disponible',
  'Achat décidé',
  'Commandé',
  'En attente de réception',
  'Converti en produit',
  'Abandonné',
];
const SOURCES = ['Facebook', 'TikTok', 'Instagram', 'Site Web', 'WhatsApp', 'Grossiste', 'Autre'];
const PRIORITIES = ['Basse', 'Normale', 'Haute', 'Urgente'];

export function FutureProductsPage() {
  const { navigate } = useRouter();
  const { notify } = useApp();

  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [priority, setPriority] = useState('');
  const [typeId, setTypeId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [storeDecision, setStoreDecision] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [showArchived, setShowArchived] = useState(false);

  const [types, setTypes] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [discoverySources, setDiscoverySources] = useState<string[]>(SOURCES);

  const [createOpen, setCreateOpen] = useState(false);
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [form, setForm] = useState({
    name: '',
    mainImage: '',
    extraImagesText: '',
    videosText: '',
    discoverySource: 'Facebook',
    sourceUrl: '',
    sourcePublisher: '',
    priority: 'Normale',
    status: 'Nouveau',
    storeDecision: 'À décider',
    typeId: '',
    categoryId: '',
    ageRangeId: '',
    description: '',
    notes: '',
  });
  const [ageRanges, setAgeRanges] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.staff.get('/api/admin/types'),
      api.staff.get('/api/admin/categories'),
      api.staff.get('/api/admin/age-ranges'),
      api.staff.get('/api/admin/suppliers'),
      api.staff.get('/api/admin/options'),
    ]).then(([t, c, a, s, opt]) => {
      setTypes(t.items || []);
      setCategories(c.items || []);
      setAgeRanges(a.items || []);
      setSuppliers(s.items || []);
      if (Array.isArray(opt?.discoverySources) && opt.discoverySources.length > 0) {
        setDiscoverySources(opt.discoverySources);
      }
    }).catch(() => {});
  }, []);

  const loadList = async () => {
    setLoading(true);
    try {
      const [sortBy, sortDir] = sortOption.split(':');
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
        archived: String(showArchived),
        sortBy: sortBy || 'createdAt',
        sortDir: sortDir || 'desc',
      });
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      if (source) params.set('source', source);
      if (priority) params.set('priority', priority);
      if (typeId) params.set('typeId', typeId);
      if (categoryId) params.set('categoryId', categoryId);
      if (storeDecision) params.set('storeDecision', storeDecision);
      if (supplierId) params.set('supplierId', supplierId);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const res = await api.staff.get(`/api/admin/future-products?${params.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      notify('error', err?.message || 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [page, q, status, source, priority, typeId, categoryId, storeDecision, supplierId, dateFrom, dateTo, sortOption, showArchived]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parseUrls = (raw: string) =>
        raw
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
      const res = await api.staff.post('/api/admin/future-products', {
        ...form,
        extraImages: parseUrls(form.extraImagesText),
        videos: parseUrls(form.videosText),
      });
      notify('success', 'Future Product enregistré.');
      setCreateOpen(false);
      setForm({
        name: '',
        mainImage: '',
        extraImagesText: '',
        videosText: '',
        discoverySource: discoverySources[0] || 'Facebook',
        sourceUrl: '',
        sourcePublisher: '',
        priority: 'Normale',
        status: 'Nouveau',
        storeDecision: 'À décider',
        typeId: '',
        categoryId: '',
        ageRangeId: '',
        description: '',
        notes: '',
      });
      loadList();
      if (res.item?.id) navigate(`/admin/future-products/${res.item.id}`);
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la création.');
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async (id: string, archive: boolean) => {
    try {
      await api.staff.post(`/api/admin/future-products/${id}/archive`, { archive });
      notify('success', archive ? 'Future Product archivé.' : 'Future Product restauré.');
      loadList();
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  const formCats = form.typeId
    ? categories.filter((c) => (c.typeId?._id || c.typeId) === form.typeId)
    : categories;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Future Products — Sourcing</h1>
          <p className="text-sm text-slate-500">
            Capture rapide de produits repérés sur les réseaux et suivi jusqu’à l’achat ({total} élément(s)).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowArchived((v) => !v);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              showArchived ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {showArchived ? 'Voir actifs' : 'Archives'}
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter rapidement</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <div className="relative xl:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Nom, page, notes..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Tous statuts</option>
            {FP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Toutes sources</option>
            {discoverySources.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Toutes priorités</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={typeId} onChange={(e) => { setTypeId(e.target.value); setCategoryId(''); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Tous types</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select value={storeDecision} onChange={(e) => { setStoreDecision(e.target.value); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Boutique (tous)</option>
            <option value="Oui">Boutique : Oui</option>
            <option value="Non">Boutique : Non</option>
            <option value="À décider">À décider</option>
          </select>
          <select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); setPage(1); }} className="px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white">
            <option value="">Tous fournisseurs</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Du</span>
            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white" />
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-600">
            <span>Au</span>
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white" />
          </label>
          <select value={sortOption} onChange={(e) => { setSortOption(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white ml-auto">
            <option value="createdAt:desc">Plus récents d’abord</option>
            <option value="discoveryDate:desc">Date découverte (récent → ancien)</option>
            <option value="discoveryDate:asc">Date découverte (ancien → récent)</option>
            <option value="name:asc">Nom (A → Z)</option>
            <option value="priority:desc">Priorité</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Produit</th>
                <th className="py-3 px-3">Source</th>
                <th className="py-3 px-3 text-right">Prix prévisionnel</th>
                <th className="py-3 px-3 text-center">Fournisseurs</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3">Priorité</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-400">Chargement...</td></tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center space-y-2">
                    <Sparkles className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700">Aucun Future Product trouvé</p>
                    <button type="button" onClick={() => setCreateOpen(true)} className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer">
                      + Enregistrer votre premier produit potentiel
                    </button>
                  </td>
                </tr>
              ) : (
                items.map((fp) => (
                  <tr key={fp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {fp.mainImage ? (
                            <img src={fp.mainImage} alt={fp.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <Sparkles className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/future-products/${fp.id}`)}
                            className="font-semibold text-slate-900 hover:text-[#0F62FE] text-left truncate block max-w-[220px] cursor-pointer"
                          >
                            {fp.name}
                          </button>
                          <p className="text-[11px] text-slate-500">
                            {fp.typeId?.name || 'Non classé'} {fp.categoryId?.name ? `· ${fp.categoryId.name}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      <div className="flex items-center gap-1">
                        <span>{fp.discoverySource}</span>
                        {fp.sourceUrl && (
                          <a href={fp.sourceUrl} target="_blank" rel="noreferrer" className="text-[#0F62FE]">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {fp.sourcePublisher && <p className="text-[11px] text-slate-400 truncate max-w-[120px]">{fp.sourcePublisher}</p>}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {fp.pricingPreview?.forecastPrice ? formatTnd(fp.pricingPreview.forecastPrice) : '—'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums text-xs">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        {fp.offersCount || 0}
                      </span>
                    </td>
                    <td className="py-3 px-3"><StatusBadge label={fp.status} /></td>
                    <td className="py-3 px-3"><StatusBadge label={fp.priority} /></td>
                    <td className="py-3 px-3 text-xs text-slate-500 font-mono tabular-nums">{formatDate(fp.discoveryDate)}</td>
                    <td className="py-3 px-4 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/future-products/${fp.id}`)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F62FE] hover:bg-blue-50 cursor-pointer"
                        title="Ouvrir la fiche"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchive(fp.id, !fp.isArchived)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        title={fp.isArchived ? 'Restaurer' : 'Archiver'}
                      >
                        {fp.isArchived ? <RotateCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Page {page} sur {totalPages}</span>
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

      {/* Fast Progressive Add Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouveau Future Product (Saisie rapide)"
        subtitle="Enregistrez l'essentiel en quelques secondes, complétez le reste plus tard."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du produit *</label>
              <input
                type="text"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex: Mini projecteur LED portable"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source de découverte</label>
              <select
                value={form.discoverySource}
                onChange={(e) => setForm({ ...form, discoverySource: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {discoverySources.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lien URL source</label>
              <input
                type="url"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder="https://facebook.com/... ou tiktok.com/..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Page / Site / Éditeur</label>
              <input
                type="text"
                value={form.sourcePublisher}
                onChange={(e) => setForm({ ...form, sourcePublisher: e.target.value })}
                placeholder="Nom de la page ou vendeur"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priorité</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            <div className="sm:col-span-2">
              <ImageInput
                label="Image principale (optionnel)"
                value={form.mainImage}
                onChange={(url) => setForm({ ...form, mainImage: url })}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMoreFields((v) => !v)}
            className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer"
          >
            {showMoreFields ? 'Masquer les champs optionnels' : '+ Classification, médias & notes optionnelles'}
          </button>

          {showMoreFields && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
                <select
                  value={form.typeId}
                  onChange={(e) => setForm({ ...form, typeId: e.target.value, categoryId: '' })}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">À définir plus tard</option>
                  {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Catégorie</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">À définir plus tard</option>
                  {formCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Boutique ?</label>
                <select
                  value={form.storeDecision}
                  onChange={(e) => setForm({ ...form, storeDecision: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="À décider">À décider</option>
                  <option value="Oui">Oui</option>
                  <option value="Non">Non</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Liens vidéos (TikTok, Reels, YouTube — 1 URL par ligne ou virgule)</label>
                <input
                  type="text"
                  value={form.videosText}
                  onChange={(e) => setForm({ ...form, videosText: e.target.value })}
                  placeholder="https://tiktok.com/... , https://instagram.com/reel/..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Images supplémentaires (URLs séparées par virgule)</label>
                <input
                  type="text"
                  value={form.extraImagesText}
                  onChange={(e) => setForm({ ...form, extraImagesText: e.target.value })}
                  placeholder="https://... , https://..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer">
              Annuler
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer">
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
