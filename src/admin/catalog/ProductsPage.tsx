import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Package, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';

export function ProductsPage() {
  const { navigate } = useRouter();
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [types, setTypes] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [ageRanges, setAgeRanges] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  const [q, setQ] = useState('');
  const [typeId, setTypeId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [visibleInStore, setVisibleInStore] = useState('');
  const [status, setStatus] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    reference: '',
    sku: '',
    image: '',
    description: '',
    typeId: '',
    categoryId: '',
    ageRangeId: '',
    mainSupplierId: '',
    purchasePrice: '0',
    transportFee: '0',
    extraFees: '0',
    storePrice: '',
    promoOldPrice: '',
    isHotPromo: false,
    stockAvailable: '0',
    stockMinimum: '5',
    visibleInStore: false,
    notes: '',
  });

  useEffect(() => {
    Promise.all([
      api.staff.get('/api/admin/types'),
      api.staff.get('/api/admin/categories'),
      api.staff.get('/api/admin/age-ranges'),
      api.staff.get('/api/admin/suppliers'),
    ]).then(([t, c, a, s]) => {
      setTypes(t.items || []);
      setCategories(c.items || []);
      setAgeRanges(a.items || []);
      setSuppliers(s.items || []);
    }).catch(() => {});
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const [sortBy, sortDir] = sortOption.split(':');
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        sortBy: sortBy || 'createdAt',
        sortDir: sortDir || 'desc',
      });
      if (q.trim()) params.set('q', q.trim());
      if (typeId) params.set('typeId', typeId);
      if (categoryId) params.set('categoryId', categoryId);
      if (visibleInStore) params.set('visibleInStore', visibleInStore);
      if (status) params.set('status', status);
      const res = await api.staff.get(`/api/admin/products?${params.toString()}`);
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
    load();
  }, [page, q, typeId, categoryId, visibleInStore, status, sortOption]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post('/api/admin/products', {
        ...form,
        images: form.image ? [form.image] : [],
        reference: form.reference.trim() || `PRD-${Date.now().toString(36).toUpperCase()}`,
      });
      notify('success', 'Produit créé.');
      setCreateOpen(false);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Création impossible.');
    }
  };

  const formCats = form.typeId
    ? categories.filter((c) => (c.typeId?._id || c.typeId) === form.typeId)
    : categories;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Produits réels</h1>
          <p className="text-sm text-slate-500">Catalogue actif, tarification boutique, prix minimum et visibilité en ligne.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau produit</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Nom, réf, SKU..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        <select value={typeId} onChange={(e) => { setTypeId(e.target.value); setCategoryId(''); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Tous types</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Toutes catégories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={visibleInStore} onChange={(e) => { setVisibleInStore(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Boutique : Tous</option>
          <option value="true">Visible en boutique : Oui</option>
          <option value="false">Interne uniquement : Non</option>
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="">Actifs & Inactifs</option>
          <option value="Actif">Actif</option>
          <option value="Inactif">Inactif</option>
          <option value="Archivé">Archivé</option>
        </select>
        <select value={sortOption} onChange={(e) => { setSortOption(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="createdAt:desc">Plus récents</option>
          <option value="name:asc">Nom (A → Z)</option>
          <option value="storePrice:asc">Prix croissant</option>
          <option value="storePrice:desc">Prix décroissant</option>
          <option value="stockAvailable:asc">Stock le plus faible</option>
          <option value="stockAvailable:desc">Stock le plus élevé</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Produit</th>
                <th className="py-3 px-3">Type / Catégorie</th>
                {isSuperAdmin && <th className="py-3 px-3 text-right">Coût estimé</th>}
                <th className="py-3 px-3 text-right">Prix min.</th>
                <th className="py-3 px-3 text-right">Prix boutique</th>
                <th className="py-3 px-3 text-center">Stock Dispo / Rés / Att</th>
                <th className="py-3 px-3">Boutique</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4 text-right">Détail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-400">Chargement...</td></tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucun produit enregistré. Créez un produit ou convertissez un Future Product.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.images?.[0] ? (
                            <img src={p.images[0]} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/products/${p.id}`)}
                            className="font-bold text-slate-900 hover:text-[#0F62FE] text-left cursor-pointer"
                          >
                            {p.name}
                          </button>
                          <p className="font-mono text-[11px] text-slate-400">{p.reference}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {p.typeId?.name} · {p.categoryId?.name}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-3 px-3 text-right font-mono tabular-nums">{formatTnd(p.estimatedCost)}</td>
                    )}
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatTnd(p.minAllowedPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatTnd(p.storePrice)}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums">
                      <span className={p.stockAvailable <= p.stockMinimum ? 'text-red-600 font-bold' : 'text-slate-900 font-semibold'}>
                        {p.stockAvailable}
                      </span>
                      {' / '}
                      <span className="text-amber-600">{p.stockReserved}</span>
                      {' / '}
                      <span className="text-blue-600">{p.stockPending}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${p.visibleInStore ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                        {p.visibleInStore ? 'Oui' : 'Non'}
                      </span>
                    </td>
                    <td className="py-3 px-3"><StatusBadge label={p.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/products/${p.id}`)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F62FE] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Page {page} sur {totalPages} ({total} produits)</span>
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nouveau produit" size="xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du produit *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Référence (auto si vide)</label>
              <input type="text" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
              <select required value={form.typeId} onChange={(e) => setForm({ ...form, typeId: e.target.value, categoryId: '' })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner...</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catégorie *</label>
              <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner...</option>
                {formCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tranche d’âge</label>
              <select value={form.ageRangeId} onChange={(e) => setForm({ ...form, ageRangeId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Facultatif</option>
                {ageRanges.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix d’achat (DT)</label>
              <input type="number" step="0.001" min="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix de vente boutique (DT)</label>
              <input type="number" step="0.001" min="0" value={form.storePrice} onChange={(e) => setForm({ ...form, storePrice: e.target.value })} placeholder="Auto si vide" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ancien prix promo (DT)</label>
              <input type="number" step="0.001" min="0" value={form.promoOldPrice} onChange={(e) => setForm({ ...form, promoOldPrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock initial</label>
              <input type="number" min="0" value={form.stockAvailable} onChange={(e) => setForm({ ...form, stockAvailable: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Seuil stock minimum</label>
              <input type="number" min="0" value={form.stockMinimum} onChange={(e) => setForm({ ...form, stockMinimum: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fournisseur principal</label>
              <select value={form.mainSupplierId} onChange={(e) => setForm({ ...form, mainSupplierId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Aucun</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <ImageInput label="Image du produit" value={form.image} onChange={(url) => setForm({ ...form, image: url })} />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.visibleInStore} onChange={(e) => setForm({ ...form, visibleInStore: e.target.checked })} />
              <span>Visible en boutique : Oui</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.isHotPromo} onChange={(e) => setForm({ ...form, isHotPromo: e.target.checked })} />
              <span>Mettre en avant dans Promotions du moment</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Créer le produit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ProductDetailPageAdmin({ productId }: { productId: string }) {
  const { navigate } = useRouter();
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [product, setProduct] = useState<any>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({ type: 'Entrée', quantity: '1', reason: '' });

  const load = () => {
    setLoading(true);
    api.staff
      .get(`/api/admin/products/${productId}`)
      .then((res) => {
        setProduct(res.item);
        setMovements(res.movements || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [productId]);

  if (loading) return <div className="py-10 text-sm text-slate-500">Chargement...</div>;
  if (!product) return <div className="py-10 text-center text-sm text-red-600">Produit introuvable.</div>;

  const updateProduct = async (patch: Record<string, unknown>) => {
    try {
      await api.staff.patch(`/api/admin/products/${productId}`, patch);
      notify('success', 'Produit mis à jour.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur.');
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post(`/api/admin/products/${productId}/stock-adjust`, adjustForm);
      notify('success', 'Stock mis à jour avec traçabilité.');
      setAdjustModal(false);
      setAdjustForm({ type: 'Entrée', quantity: '1', reason: '' });
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur d’ajustement.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('/admin/products')} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux produits</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateProduct({ visibleInStore: !product.visibleInStore })}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
              product.visibleInStore ? 'bg-blue-50 border-blue-200 text-[#0F62FE]' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            Boutique : {product.visibleInStore ? 'Oui (Visible)' : 'Non (Interne)'}
          </button>
          <button
            type="button"
            onClick={() => setAdjustModal(true)}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Mouvement de stock</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              {product.images?.[0] ? (
                <img src={product.images[0]} alt={product.name} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
              ) : (
                <Package className="w-8 h-8 text-slate-300" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">{product.name}</h1>
              <p className="text-xs font-mono text-slate-500">Réf : {product.reference}</p>
              <p className="text-xs text-slate-500 mt-1">
                {product.typeId?.name} · {product.categoryId?.name} {product.ageRangeId ? `· ${product.ageRangeId.label}` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-[11px] text-emerald-700 font-semibold">Disponible</p>
              <p className="text-xl font-extrabold text-emerald-900 font-mono tabular-nums">{product.stockAvailable}</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-[11px] text-amber-700 font-semibold">Réservé</p>
              <p className="text-xl font-extrabold text-amber-900 font-mono tabular-nums">{product.stockReserved}</p>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-center">
              <p className="text-[11px] text-blue-700 font-semibold">En attente</p>
              <p className="text-xl font-extrabold text-blue-900 font-mono tabular-nums">{product.stockPending}</p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            {isSuperAdmin && (
              <div className="flex justify-between">
                <span className="text-slate-500">Prix d’achat</span>
                <span className="font-mono font-semibold">{formatTnd(product.purchasePrice)}</span>
              </div>
            )}
            {product.estimatedCost !== undefined && (
              <div className="flex justify-between">
                <span className="text-slate-500">Coût estimé</span>
                <span className="font-mono font-semibold">{formatTnd(product.estimatedCost)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Prix prévisionnel</span>
              <span className="font-mono font-semibold">{formatTnd(product.forecastPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Prix minimum autorisé</span>
              <span className="font-mono font-bold text-emerald-700">{formatTnd(product.minAllowedPrice)}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              <span className="text-slate-700 font-semibold">Prix de vente boutique (DT)</span>
              <input
                type="number"
                step="0.001"
                defaultValue={product.storePrice}
                onBlur={(e) => {
                  const val = Number(e.target.value);
                  if (val !== product.storePrice) updateProduct({ storePrice: val });
                }}
                className="w-28 px-2.5 py-1 text-right font-mono font-bold border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {product.futureProductId && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center">
              <span>Issu du Future Product : <strong>{product.futureProductId.name}</strong></span>
              <button
                type="button"
                onClick={() => navigate(`/admin/future-products/${product.futureProductId._id}`)}
                className="text-[#0F62FE] font-semibold hover:underline cursor-pointer"
              >
                Voir source
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Historique des mouvements de stock</h2>
          {movements.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Aucun mouvement enregistré.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {movements.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={m.type} />
                      <span className="font-semibold text-slate-800">{m.reason}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {m.userName} · {formatDateTime(m.createdAt)} {m.referenceLabel ? `· ${m.referenceLabel}` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <span className={m.quantity >= 0 ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {m.previousAvailable} → {m.newAvailable}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={adjustModal} onClose={() => setAdjustModal(false)} title="Enregistrer un mouvement de stock">
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Type de mouvement</label>
            <select value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
              <option value="Entrée">Entrée de stock</option>
              <option value="Sortie">Sortie de stock</option>
              <option value="Ajustement">Ajustement (+ ou -)</option>
              <option value="Retour">Retour client</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité *</label>
            <input type="number" required value={adjustForm.quantity} onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Motif obligatoire *</label>
            <input type="text" required value={adjustForm.reason} onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })} placeholder="Ex: Inventaire physique, casse, réassort..." className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Appliquer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
