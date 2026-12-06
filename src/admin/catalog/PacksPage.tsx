import React, { useEffect, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatTnd } from '../../lib/format.ts';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { MultiImageInput } from '../../components/ui/ImageInput.tsx';

const EMPTY_PACK_FORM = {
  name: '',
  reference: '',
  description: '',
  images: [] as string[],
  storePrice: '',
  promoOldPrice: '',
  visibleInStore: true,
  usePreassembledStock: false,
  preassembledStock: '0',
  items: [{ productId: '', quantity: 1 }],
};

export function PacksPage() {
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [packs, setPacks] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_PACK_FORM });

  const load = async () => {
    const [pk, pr] = await Promise.all([
      api.staff.get('/api/admin/packs'),
      api.staff.get('/api/admin/products?limit=100'),
    ]);
    setPacks(pk.items || []);
    setProducts(pr.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingPackId(null);
    setForm({ ...EMPTY_PACK_FORM, items: [{ productId: '', quantity: 1 }] });
    setModalOpen(true);
  };

  const openEdit = (pk: any) => {
    setEditingPackId(pk.id);
    setForm({
      name: pk.name || '',
      reference: pk.reference || '',
      description: pk.description || '',
      images: Array.isArray(pk.images) ? pk.images : [],
      storePrice: String(pk.storePrice ?? ''),
      promoOldPrice: pk.promoOldPrice ? String(pk.promoOldPrice) : '',
      visibleInStore: Boolean(pk.visibleInStore),
      usePreassembledStock: Boolean(pk.usePreassembledStock),
      preassembledStock: String(pk.preassembledStock ?? 0),
      items:
        Array.isArray(pk.items) && pk.items.length > 0
          ? pk.items.map((it: any) => ({
              productId: it.productId?._id || it.productId || '',
              quantity: Number(it.quantity) || 1,
            }))
          : [{ productId: '', quantity: 1 }],
    });
    setModalOpen(true);
  };

  const addItemRow = () => {
    setForm((f) => ({ ...f, items: [...f.items, { productId: '', quantity: 1 }] }));
  };

  const removeItemRow = (idx: number) => {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        reference: form.reference.trim() || `PACK-${Date.now().toString(36).toUpperCase()}`,
      };
      if (editingPackId) {
        await api.staff.patch(`/api/admin/packs/${editingPackId}`, payload);
        notify('success', 'Pack commercial mis à jour.');
      } else {
        await api.staff.post('/api/admin/packs', payload);
        notify('success', 'Pack commercial créé.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de l’enregistrement.');
    }
  };

  const toggleVisibility = async (pack: any) => {
    try {
      await api.staff.patch(`/api/admin/packs/${pack.id}`, { visibleInStore: !pack.visibleInStore });
      load();
    } catch {}
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Packs commerciaux</h1>
          <p className="text-sm text-slate-500">
            Composition multi-produits avec calcul automatique du coût, prix minimum et déduction coordonnée du stock.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Créer un pack</span>
        </button>
      </div>

      {packs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Layers className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Aucun pack commercial configuré</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {packs.map((pk) => (
            <div key={pk.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                      {pk.images?.[0] ? (
                        <img src={pk.images[0]} alt={pk.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <Layers className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-slate-400">{pk.reference}</p>
                      <h2 className="text-base font-bold text-slate-900 truncate">{pk.name}</h2>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge label={pk.status} />
                    <button
                      type="button"
                      onClick={() => openEdit(pk)}
                      title="Modifier le pack"
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#0F62FE] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs text-slate-700">
                  {(pk.items || []).map((it: any, idx: number) => (
                    <div key={idx} className="flex justify-between">
                      <span>{it.productId?.name || 'Produit'}</span>
                      <span className="font-mono font-bold">× {it.quantity}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {pk.pricing?.estimatedCost !== undefined && (
                    <div className="p-2 rounded-lg bg-slate-50">
                      <span className="text-slate-500 block text-[11px]">Coût estimé</span>
                      <span className="font-mono font-semibold">{formatTnd(pk.pricing.estimatedCost)}</span>
                    </div>
                  )}
                  <div className="p-2 rounded-lg bg-emerald-50">
                    <span className="text-emerald-700 block text-[11px]">Prix min. autorisé</span>
                    <span className="font-mono font-bold text-emerald-800">{formatTnd(pk.pricing?.minAllowedPrice)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50">
                    <span className="text-blue-700 block text-[11px]">Prix vente pack</span>
                    <span className="font-mono font-bold text-[#0F62FE]">{formatTnd(pk.storePrice)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <span className="text-slate-500 block text-[11px]">Disponibilité</span>
                    <span className="font-mono font-bold">{pk.maxAvailable} pack(s)</span>
                  </div>
                </div>
                {isSuperAdmin && pk.estimatedGrossMargin !== undefined && (
                  <p className="text-xs text-emerald-700 font-mono">
                    Marge brute estimée : <strong>{formatTnd(pk.estimatedGrossMargin)}</strong>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => toggleVisibility(pk)}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    pk.visibleInStore ? 'bg-blue-50 text-[#0F62FE]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Boutique : {pk.visibleInStore ? 'Oui' : 'Non'}
                </button>
                <span className="text-slate-400">
                  {pk.usePreassembledStock ? 'Stock pré-assemblé' : 'Déduction composants'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPackId ? 'Modifier le pack commercial' : 'Nouveau pack commercial'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du pack *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Référence</label>
              <input type="text" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Auto si vide" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix de vente global (DT) *</label>
              <input type="number" step="0.001" min="0" required value={form.storePrice} onChange={(e) => setForm({ ...form, storePrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ancien prix barré (optionnel)</label>
              <input type="number" step="0.001" min="0" value={form.promoOldPrice} onChange={(e) => setForm({ ...form, promoOldPrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Composition du pack *</label>
              <button type="button" onClick={addItemRow} className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer">
                + Ajouter un produit
              </button>
            </div>
            {form.items.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  required
                  value={row.productId}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].productId = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">Sélectionner un produit...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Dispo: {p.stockAvailable})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  value={row.quantity}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].quantity = Math.max(1, Number(e.target.value));
                    setForm({ ...form, items: next });
                  }}
                  className="w-20 px-2.5 py-2 text-xs border border-slate-200 rounded-xl font-mono"
                />
                {form.items.length > 1 && (
                  <button type="button" onClick={() => removeItemRow(idx)} className="p-2 text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
          </div>

          <MultiImageInput
            label="Images du pack (importer ou URL)"
            values={form.images}
            onChange={(urls) => setForm({ ...form, images: urls })}
          />

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.visibleInStore} onChange={(e) => setForm({ ...form, visibleInStore: e.target.checked })} />
              <span>Visible en boutique</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.usePreassembledStock} onChange={(e) => setForm({ ...form, usePreassembledStock: e.target.checked })} />
              <span>Stock pré-assemblé distinct</span>
            </label>
          </div>

          {form.usePreassembledStock && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité pré-assemblée en stock</label>
              <input type="number" min="0" value={form.preassembledStock} onChange={(e) => setForm({ ...form, preassembledStock: e.target.value })} className="w-40 px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">
              {editingPackId ? 'Enregistrer' : 'Créer le pack'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
