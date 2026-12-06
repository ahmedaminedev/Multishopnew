import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput, MultiImageInput, VideoInput } from '../../components/ui/ImageInput.tsx';
import type { ProductFaq } from '../../lib/types.ts';

interface ProductFormState {
  name: string;
  reference: string;
  sku: string;
  images: string[];
  posterImage: string;
  videoUrl: string;
  shortDescription: string;
  description: string;
  highlights: string[];
  faqs: ProductFaq[];
  similarProductIds: string[];
  typeId: string;
  categoryId: string;
  ageRangeId: string;
  mainSupplierId: string;
  purchasePrice: string;
  transportFee: string;
  extraFees: string;
  storePrice: string;
  promoOldPrice: string;
  isHotPromo: boolean;
  stockAvailable: string;
  stockMinimum: string;
  status: string;
  visibleInStore: boolean;
  notes: string;
}

const DEFAULT_CREATE_FORM: ProductFormState = {
  name: '',
  reference: '',
  sku: '',
  images: [],
  posterImage: '',
  videoUrl: '',
  shortDescription: '',
  description: '',
  highlights: [],
  faqs: [],
  similarProductIds: [],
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
  status: 'Actif',
  visibleInStore: false,
  notes: '',
};

function computeDiscountPct(storePriceStr: string, oldPriceStr: string): string {
  const store = Number(storePriceStr);
  const old = Number(oldPriceStr);
  if (!Number.isFinite(store) || !Number.isFinite(old) || old <= 0 || old <= store) return '';
  return String(Math.round(((old - store) / old) * 100));
}

function ProductFormTabs({
  mode,
  form,
  setForm,
  types,
  categories,
  ageRanges,
  suppliers,
  allProducts,
  excludeProductId,
}: {
  mode: 'create' | 'edit';
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  types: any[];
  categories: any[];
  ageRanges: any[];
  suppliers: any[];
  allProducts: any[];
  excludeProductId?: string;
}) {
  const [tab, setTab] = useState<'infos' | 'media' | 'details'>('infos');
  const [highlightDraft, setHighlightDraft] = useState('');
  const [similarQuery, setSimilarQuery] = useState('');

  const filteredCats = form.typeId
    ? categories.filter((c) => (c.typeId?._id || c.typeId) === form.typeId)
    : categories;

  const currentDiscountPct = computeDiscountPct(form.storePrice, form.promoOldPrice);

  const handleDiscountPctChange = (rawPct: string) => {
    const pct = Number(rawPct);
    if (!rawPct.trim() || !Number.isFinite(pct) || pct <= 0) {
      setForm((f) => ({ ...f, promoOldPrice: '' }));
      return;
    }
    const clampedPct = Math.min(95, Math.max(1, pct));
    const oldVal = Number(form.promoOldPrice);
    const netVal = Number(form.storePrice);

    if (Number.isFinite(oldVal) && oldVal > 0) {
      const nextNet = +(oldVal * (1 - clampedPct / 100)).toFixed(3);
      setForm((f) => ({ ...f, storePrice: String(nextNet) }));
    } else if (Number.isFinite(netVal) && netVal > 0) {
      const nextOld = +(netVal / (1 - clampedPct / 100)).toFixed(3);
      setForm((f) => ({ ...f, promoOldPrice: String(nextOld) }));
    }
  };

  const addHighlight = () => {
    const clean = highlightDraft.trim();
    if (!clean) return;
    setForm((f) => ({ ...f, highlights: [...f.highlights, clean] }));
    setHighlightDraft('');
  };

  const addFaq = () => {
    setForm((f) => ({ ...f, faqs: [...f.faqs, { question: '', answer: '' }] }));
  };

  const candidateSimilar = useMemo(() => {
    const term = similarQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (excludeProductId && p.id === excludeProductId) return false;
      if (!term) return true;
      return (
        String(p.name || '').toLowerCase().includes(term) ||
        String(p.reference || '').toLowerCase().includes(term)
      );
    });
  }, [allProducts, excludeProductId, similarQuery]);

  const toggleSimilar = (id: string) => {
    setForm((f) => {
      const exists = f.similarProductIds.includes(id);
      return {
        ...f,
        similarProductIds: exists
          ? f.similarProductIds.filter((x) => x !== id)
          : [...f.similarProductIds, id],
      };
    });
  };

  return (
    <div className="space-y-4">
      {/* Clean 3-tab switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setTab('infos')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'infos' ? 'bg-white text-[#0F62FE] shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          1. Infos & Prix / Remise
        </button>
        <button
          type="button"
          onClick={() => setTab('media')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'media' ? 'bg-white text-[#0F62FE] shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          2. Images, Affiche & Vidéo
        </button>
        <button
          type="button"
          onClick={() => setTab('details')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'details' ? 'bg-white text-[#0F62FE] shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          3. Détails, FAQ & Similaires
        </button>
      </div>

      {/* Tab 1: Infos & Prix / Remise */}
      {tab === 'infos' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du produit *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {mode === 'create' ? 'Référence (auto si vide)' : 'Référence *'}
              </label>
              <input
                type="text"
                required={mode === 'edit'}
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
              <select
                required
                value={form.typeId}
                onChange={(e) => setForm({ ...form, typeId: e.target.value, categoryId: '' })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Sélectionner...</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catégorie *</label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Sélectionner...</option>
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tranche d’âge</label>
              <select
                value={form.ageRangeId}
                onChange={(e) => setForm({ ...form, ageRangeId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Facultatif</option>
                {ageRanges.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'create' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Prix d’achat (DT)</label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fournisseur principal</label>
              <select
                value={form.mainSupplierId}
                onChange={(e) => setForm({ ...form, mainSupplierId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Aucun</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'create' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Stock initial</label>
                <input
                  type="number"
                  min="0"
                  value={form.stockAvailable}
                  onChange={(e) => setForm({ ...form, stockAvailable: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Statut</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="Actif">Actif</option>
                  <option value="Inactif">Inactif</option>
                  <option value="Archivé">Archivé</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Seuil stock minimum</label>
              <input
                type="number"
                min="0"
                value={form.stockMinimum}
                onChange={(e) => setForm({ ...form, stockMinimum: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>

            {mode === 'edit' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SKU</label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
                />
              </div>
            )}
          </div>

          {/* Pricing & Remise % card */}
          <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Prix boutique & Remise client</span>
              {currentDiscountPct && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-xs font-bold">
                  Remise affichée : -{currentDiscountPct}%
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prix net boutique (DT)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={form.storePrice}
                  onChange={(e) => setForm({ ...form, storePrice: e.target.value })}
                  placeholder={mode === 'create' ? 'Auto si vide' : '0.000'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ancien prix avant remise (DT)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={form.promoOldPrice}
                  onChange={(e) => setForm({ ...form, promoOldPrice: e.target.value })}
                  placeholder="Optionnel (ex: 79.900)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Calcul rapide remise (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="95"
                  value={currentDiscountPct}
                  onChange={(e) => handleDiscountPctChange(e.target.value)}
                  placeholder="Ex: 25"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono bg-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.visibleInStore}
                onChange={(e) => setForm({ ...form, visibleInStore: e.target.checked })}
              />
              <span>Visible en boutique : Oui</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isHotPromo}
                onChange={(e) => setForm({ ...form, isHotPromo: e.target.checked })}
              />
              <span>Mettre en avant dans Promotions du moment</span>
            </label>
          </div>
        </div>
      )}

      {/* Tab 2: Médias (Galerie Images, Affiche, Vidéo) */}
      {tab === 'media' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <MultiImageInput
              label="Galerie d’images produit (la 1ère image est affichée en principal)"
              values={form.images}
              onChange={(urls) => setForm({ ...form, images: urls })}
            />
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <ImageInput
              label="Affiche promotionnelle produit (optionnelle — affichée dans l’onglet Description)"
              value={form.posterImage}
              onChange={(url) => setForm({ ...form, posterImage: url })}
              placeholder="https://... ou importer une affiche JPG/PNG/WEBP"
            />
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <VideoInput
              label="Vidéo de démonstration (optionnelle — importer MP4/WebM/MOV max 25 Mo ou coller URL YouTube/Vimeo/MP4)"
              value={form.videoUrl}
              onChange={(url) => setForm({ ...form, videoUrl: url })}
            />
          </div>
        </div>
      )}

      {/* Tab 3: Détails, Points forts, FAQ & Produits Similaires */}
      {tab === 'details' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sous-titre / Description courte (affichée sous le titre)
            </label>
            <input
              type="text"
              value={form.shortDescription}
              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
              placeholder="Ex: Son immersif, autonomie longue durée, design élégant."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description complète</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>

          {/* Highlights (blue checkmarks on storefront) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              Points forts / Avantages clés (puces bleues sous la description)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={highlightDraft}
                onChange={(e) => setHighlightDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addHighlight();
                  }
                }}
                placeholder="Ex: Autonomie jusqu'à 30h, Garanti 1 an..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
              />
              <button
                type="button"
                onClick={addHighlight}
                className="px-3 py-1.5 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer"
              >
                Ajouter
              </button>
            </div>
            {form.highlights.length > 0 && (
              <div className="space-y-1.5">
                {form.highlights.map((h, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
                    <span className="flex items-center gap-2 text-slate-800">
                      <Check className="w-3.5 h-3.5 text-[#0F62FE]" />
                      {h}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          highlights: f.highlights.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* FAQs */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800">
                Questions fréquentes (onglet FAQ produit)
              </label>
              <button
                type="button"
                onClick={addFaq}
                className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer"
              >
                + Ajouter une question
              </button>
            </div>
            {form.faqs.length === 0 ? (
              <p className="text-xs text-slate-500">Aucune question spécifique ajoutée (des questions générales MultiShop seront affichées par défaut).</p>
            ) : (
              <div className="space-y-2.5">
                {form.faqs.map((faq, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...form.faqs];
                          next[idx] = { ...next[idx], question: e.target.value };
                          setForm({ ...form, faqs: next });
                        }}
                        placeholder="Question (ex: Est-il compatible iPhone et Android ?)"
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            faqs: f.faqs.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => {
                        const next = [...form.faqs];
                        next[idx] = { ...next[idx], answer: e.target.value };
                        setForm({ ...form, faqs: next });
                      }}
                      placeholder="Réponse claire pour vos clients..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Curated Similar Products */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800">
                Produits similaires sélectionnés ({form.similarProductIds.length})
              </label>
              <input
                type="search"
                value={similarQuery}
                onChange={(e) => setSimilarQuery(e.target.value)}
                placeholder="Filtrer par nom..."
                className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white w-44"
              />
            </div>
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
              {candidateSimilar.length === 0 ? (
                <p className="text-xs text-slate-400 col-span-2 py-2">Aucun autre produit disponible.</p>
              ) : (
                candidateSimilar.slice(0, 30).map((cand) => {
                  const checked = form.similarProductIds.includes(cand.id);
                  return (
                    <label
                      key={cand.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50 border-blue-200 text-slate-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSimilar(cand.id)}
                      />
                      <span className="truncate flex-1">{cand.name}</span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {formatTnd(cand.storePrice)}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes internes (non affichées en boutique)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function ProductsPage() {
  const { navigate } = useRouter();
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [items, setItems] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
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
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>({ ...DEFAULT_CREATE_FORM });

  useEffect(() => {
    Promise.all([
      api.staff.get('/api/admin/types'),
      api.staff.get('/api/admin/categories'),
      api.staff.get('/api/admin/age-ranges'),
      api.staff.get('/api/admin/suppliers'),
      api.staff.get('/api/admin/products?limit=100'),
    ])
      .then(([t, c, a, s, p]) => {
        setTypes(t.items || []);
        setCategories(c.items || []);
        setAgeRanges(a.items || []);
        setSuppliers(s.items || []);
        setAllProducts(p.items || []);
      })
      .catch(() => {});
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
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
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
  }, [page, q, typeId, categoryId, visibleInStore, status, dateFrom, dateTo, sortOption]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.post('/api/admin/products', {
        ...form,
        reference: form.reference.trim() || `PRD-${Date.now().toString(36).toUpperCase()}`,
        promoOldPrice: form.promoOldPrice ? Number(form.promoOldPrice) : null,
        faqs: form.faqs.filter((fq) => fq.question.trim() && fq.answer.trim()),
      });
      notify('success', 'Produit créé.');
      setCreateOpen(false);
      setForm({ ...DEFAULT_CREATE_FORM });
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Création impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Produits réels</h1>
          <p className="text-sm text-slate-500">Catalogue actif, tarification boutique, médias enrichis et visibilité en ligne.</p>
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

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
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
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-semibold">Date de création :</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
          />
          <span>→</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
          />
          {(dateFrom || dateTo || q || typeId || categoryId || visibleInStore || status) && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setTypeId('');
                setCategoryId('');
                setVisibleInStore('');
                setStatus('');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
              className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer"
            >
              Réinitialiser
            </button>
          )}
        </div>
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
          <ProductFormTabs
            mode="create"
            form={form}
            setForm={setForm}
            types={types}
            categories={categories}
            ageRanges={ageRanges}
            suppliers={suppliers}
            allProducts={allProducts}
          />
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
  const [types, setTypes] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [ageRanges, setAgeRanges] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({ type: 'Entrée', quantity: '1', reason: '' });
  const [editModal, setEditModal] = useState(false);
  const [editForm, setEditForm] = useState<ProductFormState>({ ...DEFAULT_CREATE_FORM });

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

  useEffect(() => {
    Promise.all([
      api.staff.get('/api/admin/types'),
      api.staff.get('/api/admin/categories'),
      api.staff.get('/api/admin/age-ranges'),
      api.staff.get('/api/admin/suppliers'),
      api.staff.get('/api/admin/products?limit=100'),
    ])
      .then(([t, c, a, s, p]) => {
        setTypes(t.items || []);
        setCategories(c.items || []);
        setAgeRanges(a.items || []);
        setSuppliers(s.items || []);
        setAllProducts(p.items || []);
      })
      .catch(() => {});
  }, []);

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

  const openEditModal = () => {
    setEditForm({
      name: product.name || '',
      reference: product.reference || '',
      sku: product.sku || '',
      images: Array.isArray(product.images) ? product.images : [],
      posterImage: product.posterImage || '',
      videoUrl: product.videoUrl || '',
      shortDescription: product.shortDescription || '',
      description: product.description || '',
      highlights: Array.isArray(product.highlights) ? product.highlights : [],
      faqs: Array.isArray(product.faqs)
        ? product.faqs.map((fq: any) => ({ question: fq.question || '', answer: fq.answer || '' }))
        : [],
      similarProductIds: Array.isArray(product.similarProductIds)
        ? product.similarProductIds.map((id: any) => String(id?._id || id))
        : [],
      typeId: product.typeId?._id || product.typeId || '',
      categoryId: product.categoryId?._id || product.categoryId || '',
      ageRangeId: product.ageRangeId?._id || product.ageRangeId || '',
      mainSupplierId: product.mainSupplierId?._id || product.mainSupplierId || '',
      purchasePrice: String(product.purchasePrice ?? 0),
      transportFee: String(product.transportFee ?? 0),
      extraFees: String(product.extraFees ?? 0),
      storePrice: String(product.storePrice ?? 0),
      promoOldPrice: product.promoOldPrice ? String(product.promoOldPrice) : '',
      isHotPromo: Boolean(product.isHotPromo),
      stockAvailable: String(product.stockAvailable ?? 0),
      stockMinimum: String(product.stockMinimum ?? 5),
      status: product.status || 'Actif',
      visibleInStore: Boolean(product.visibleInStore),
      notes: product.notes || '',
    });
    setEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProduct({
      name: editForm.name,
      reference: editForm.reference,
      sku: editForm.sku,
      images: editForm.images,
      posterImage: editForm.posterImage,
      videoUrl: editForm.videoUrl,
      shortDescription: editForm.shortDescription,
      description: editForm.description,
      highlights: editForm.highlights,
      faqs: editForm.faqs.filter((fq) => fq.question.trim() && fq.answer.trim()),
      similarProductIds: editForm.similarProductIds,
      typeId: editForm.typeId,
      categoryId: editForm.categoryId,
      ageRangeId: editForm.ageRangeId || null,
      mainSupplierId: editForm.mainSupplierId || null,
      storePrice: Number(editForm.storePrice) || 0,
      promoOldPrice: editForm.promoOldPrice ? Number(editForm.promoOldPrice) : null,
      isHotPromo: editForm.isHotPromo,
      stockMinimum: Number(editForm.stockMinimum) || 0,
      status: editForm.status,
      visibleInStore: editForm.visibleInStore,
      notes: editForm.notes,
    });
    setEditModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('/admin/products')} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer">
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux produits</span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openEditModal}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Modifier fiche & médias</span>
          </button>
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

          {/* Vitrine médias & contenu summary */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#0F62FE]" />
              <span>{(product.images || []).length} image(s) · {product.posterImage ? 'Affiche oui' : 'Pas d’affiche'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-[#0F62FE]" />
              <span>{product.videoUrl ? 'Vidéo configurée' : 'Pas de vidéo'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#0F62FE]" />
              <span>{(product.faqs || []).length} question(s) FAQ</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#0F62FE]" />
              <span>{(product.similarProductIds || []).length} similaire(s)</span>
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

      <Modal open={editModal} onClose={() => setEditModal(false)} title="Modifier le produit & ses médias" size="xl">
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <ProductFormTabs
            mode="edit"
            form={editForm}
            setForm={setEditForm}
            types={types}
            categories={categories}
            ageRanges={ageRanges}
            suppliers={suppliers}
            allProducts={allProducts}
            excludeProductId={productId}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setEditModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
