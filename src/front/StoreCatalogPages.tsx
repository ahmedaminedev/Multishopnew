import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Layers,
  Mail,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Truck,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatTnd } from '../lib/format.ts';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../lib/appContext.tsx';
import { updatePageMeta } from '../lib/seo.ts';
import { ProductCard } from './StoreHomePage.tsx';
import type { AgeRangeItem, CategoryItem, ProductTypeItem, PublicPack, PublicProduct } from '../lib/types.ts';

export function StoreCatalogPage() {
  const { query, navigate } = useRouter();
  const { customer, setPendingAction, refreshCart, wishlistIds, refreshWishlist, notify } = useApp();

  const [q, setQ] = useState(query.get('q') || '');
  const [typeId, setTypeId] = useState(query.get('typeId') || '');
  const [categoryId, setCategoryId] = useState(query.get('categoryId') || '');
  const [ageRangeId, setAgeRangeId] = useState(query.get('ageRangeId') || '');
  const [sort, setSort] = useState(query.get('sort') || 'newest');
  const [promoOnly, setPromoOnly] = useState(query.get('promo') === 'true');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [types, setTypes] = useState<ProductTypeItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [ageRanges, setAgeRanges] = useState<AgeRangeItem[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(query.get('q') || '');
    setTypeId(query.get('typeId') || '');
    setCategoryId(query.get('categoryId') || '');
    setAgeRangeId(query.get('ageRangeId') || '');
    setPromoOnly(query.get('promo') === 'true');
  }, [query.toString()]);

  useEffect(() => {
    updatePageMeta(
      promoOnly ? 'Promotions du moment — MultiShop' : 'Catalogue produits — MultiShop',
      'Parcourez le catalogue complet MultiShop avec paiement à la livraison partout en Tunisie.'
    );
  }, [promoOnly]);

  useEffect(() => {
    api.public
      .get<{ types: ProductTypeItem[]; categories: CategoryItem[]; ageRanges: AgeRangeItem[] }>('/api/store/public/home')
      .then((res) => {
        setTypes(res.types || []);
        setCategories(res.categories || []);
        setAgeRanges(res.ageRanges || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (typeId) params.set('typeId', typeId);
    if (categoryId) params.set('categoryId', categoryId);
    if (ageRangeId) params.set('ageRangeId', ageRangeId);
    if (sort) params.set('sort', sort);
    if (promoOnly) params.set('promo', 'true');
    if (inStockOnly) params.set('inStock', 'true');

    api.public
      .get<{ items: PublicProduct[] }>(`/api/store/public/products?${params.toString()}`)
      .then((res) => setProducts(res.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [q, typeId, categoryId, ageRangeId, sort, promoOnly, inStockOnly]);

  const handleAdd = async (itemId: string) => {
    if (!customer) {
      setPendingAction({ type: 'add_to_cart', itemType: 'product', itemId, quantity: 1 });
      notify('info', 'Veuillez vous connecter ou vous inscrire pour ajouter au panier.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', { itemType: 'product', itemId, quantity: 1 });
      await refreshCart();
      notify('success', 'Produit ajouté au panier.');
    } catch (err: any) {
      notify('error', err?.message || 'Ajout impossible.');
    }
  };

  const filteredCategories = typeId
    ? categories.filter((c) => {
        const tid = typeof c.typeId === 'string' ? c.typeId : c.typeId?._id;
        return tid === typeId;
      })
    : categories;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {promoOnly ? 'Promotions du moment' : 'Catalogue MultiShop'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {products.length} produit(s) disponible(s) à la consultation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher..."
              className="pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <select
            value={typeId}
            onChange={(e) => {
              setTypeId(e.target.value);
              setCategoryId('');
            }}
            className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
          >
            <option value="">Tous les types</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
          >
            <option value="">Toutes les catégories</option>
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {ageRanges.length > 0 && (
            <select
              value={ageRangeId}
              onChange={(e) => setAgeRangeId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="">Tous les âges</option>
              {ageRanges.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          )}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
          >
            <option value="newest">Plus récents</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
          </select>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer px-3 py-2 rounded-xl border border-slate-200 bg-white">
            <input
              type="checkbox"
              checked={promoOnly}
              onChange={(e) => setPromoOnly(e.target.checked)}
              className="rounded text-[#0F62FE]"
            />
            <span>Promotions</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer px-3 py-2 rounded-xl border border-slate-200 bg-white">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded text-[#0F62FE]"
            />
            <span>En stock</span>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center space-y-2">
          <Package className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">Aucun produit ne correspond à vos critères.</p>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setTypeId('');
              setCategoryId('');
              setAgeRangeId('');
              setSort('newest');
              setPromoOnly(false);
              setInStockOnly(false);
            }}
            className="text-xs font-semibold text-[#0F62FE] hover:underline cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {products.map((prod) => (
            <ProductCard
              key={prod.id}
              product={prod}
              isWishlisted={wishlistIds.includes(prod.id)}
              onToggleWishlist={async () => {
                if (!customer) {
                  notify('info', 'Connectez-vous pour gérer vos favoris.');
                  navigate('/connexion');
                  return;
                }
                await api.customer.post('/api/store/customer/wishlist/toggle', { productId: prod.id });
                refreshWishlist();
              }}
              onAddToCart={() => handleAdd(prod.id)}
              onOpen={() => navigate(`/produit/${prod.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function StoreCategoriesPage() {
  const { navigate } = useRouter();
  const [types, setTypes] = useState<ProductTypeItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    updatePageMeta(
      'Catégories — MultiShop',
      'Explorez toutes les catégories et univers de produits disponibles sur MultiShop.'
    );
    api.public
      .get<{ types: ProductTypeItem[]; categories: CategoryItem[] }>('/api/store/public/home')
      .then((res) => {
        setTypes(res.types || []);
        setCategories(res.categories || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Toutes nos catégories</h1>
        <p className="text-sm text-slate-500 mt-1">Explorez les univers et familles de produits MultiShop.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
          <p className="text-sm text-slate-600">Aucune catégorie configurée pour le moment.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {types.map((t) => {
            const cats = categories.filter((c) => {
              const tid = typeof c.typeId === 'string' ? c.typeId : c.typeId?._id;
              return tid === t.id;
            });
            if (cats.length === 0) return null;
            return (
              <div key={t.id} className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">{t.name}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {cats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/produits?categoryId=${c.id}`)}
                      className="rounded-2xl border border-slate-200 bg-white hover:border-[#0F62FE] p-4 flex flex-col items-center gap-3 text-center transition-colors cursor-pointer"
                    >
                      <div className="w-16 h-16 rounded-xl bg-blue-50 flex items-center justify-center overflow-hidden">
                        {c.image ? (
                          <img src={c.image} alt={c.name} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                        ) : (
                          <Tag className="w-7 h-7 text-[#0F62FE]" />
                        )}
                      </div>
                      <span className="text-sm font-bold text-slate-900">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProductDetailPage({ productId }: { productId: string }) {
  const { navigate } = useRouter();
  const { customer, setPendingAction, refreshCart, notify } = useApp();
  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.public
      .get<{ item: PublicProduct }>(`/api/store/public/products/${productId}`)
      .then((res) => {
        setProduct(res.item);
        updatePageMeta(
          res.item.name,
          res.item.description || `${res.item.name} disponible sur MultiShop avec paiement à la livraison.`
        );
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [productId]);

  const handleAction = async (mode: 'add_to_cart' | 'buy_now') => {
    if (!product) return;
    if (!customer) {
      setPendingAction({ type: mode, itemType: 'product', itemId: product.id, quantity: qty });
      notify('info', 'Veuillez vous connecter ou vous inscrire pour commander cet article.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', {
        itemType: 'product',
        itemId: product.id,
        quantity: qty,
      });
      await refreshCart();
      if (mode === 'buy_now') {
        navigate('/commander');
      } else {
        notify('success', 'Produit ajouté à votre panier.');
      }
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement du produit...</div>;
  }
  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-slate-900">Produit introuvable ou non disponible</p>
        <Link to="/produits" className="text-sm font-semibold text-[#0F62FE] hover:underline">
          Retourner au catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/produits')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour au catalogue</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square rounded-3xl bg-slate-50 border border-slate-200/80 flex items-center justify-center overflow-hidden p-6">
            {product.images?.[activeImg] ? (
              <img
                src={product.images[activeImg]}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <Package className="w-20 h-20 text-slate-300" />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-16 h-16 rounded-xl border p-1 bg-slate-50 overflow-hidden cursor-pointer ${
                    i === activeImg ? 'border-[#0F62FE] ring-2 ring-blue-500/20' : 'border-slate-200'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {product.type && <span>{product.type.name}</span>}
              {product.type && product.category && <span>·</span>}
              {product.category && <span>{product.category.name}</span>}
              {product.ageRange && (
                <>
                  <span>·</span>
                  <span>{product.ageRange.label}</span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{product.name}</h1>
            <p className="text-xs font-mono text-slate-400">Réf : {product.reference}</p>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
              {formatTnd(product.storePrice)}
            </span>
            {product.promoOldPrice && product.promoOldPrice > product.storePrice && (
              <>
                <span className="text-lg text-slate-400 line-through tabular-nums">
                  {formatTnd(product.promoOldPrice)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold tabular-nums">
                  -{product.promoDiscount}%
                </span>
              </>
            )}
          </div>

          <div>
            {product.inStock ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                En stock ({product.availableQty} disponible{product.availableQty > 1 ? 's' : ''})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-1 rounded-full">
                Rupture de stock temporaire
              </span>
            )}
          </div>

          {product.description && (
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          )}

          {/* Quantity + Buttons */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-slate-700">Quantité :</span>
              <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.availableQty), q + 1))}
                  className="p-2.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAction('add_to_cart')}
                className="w-full py-3.5 px-5 rounded-full border-2 border-[#0F62FE] text-[#0F62FE] hover:bg-blue-50 disabled:border-slate-200 disabled:text-slate-400 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Ajouter au panier</span>
              </button>
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAction('buy_now')}
                className="w-full py-3.5 px-5 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Acheter maintenant</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0F62FE]" />
              <span>Livraison partout en Tunisie</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F62FE]" />
              <span>Paiement à la livraison</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StorePacksPage() {
  const { navigate } = useRouter();
  const { customer, setPendingAction, refreshCart, notify } = useApp();
  const [packs, setPacks] = useState<PublicPack[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    updatePageMeta(
      'Packs commerciaux — MultiShop',
      'Découvrez nos packs commerciaux avantageux livrés partout en Tunisie avec paiement à la livraison.'
    );
    api.public
      .get<{ packs: PublicPack[] }>('/api/store/public/home')
      .then((res) => setPacks(res.packs || []))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (packId: string) => {
    if (!customer) {
      setPendingAction({ type: 'add_to_cart', itemType: 'pack', itemId: packId, quantity: 1 });
      notify('info', 'Veuillez vous connecter ou vous inscrire pour commander ce pack.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', { itemType: 'pack', itemId: packId, quantity: 1 });
      await refreshCart();
      notify('success', 'Pack ajouté au panier.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible d’ajouter le pack.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Nos Packs Commerciaux</h1>
        <p className="text-sm text-slate-500 mt-1">Des lots complets prêts à commander au meilleur tarif.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : packs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center space-y-2">
          <Layers className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Aucun pack n’est actuellement publié en boutique.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packs.map((pack) => (
            <div key={pack.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div
                  onClick={() => navigate(`/pack/${pack.id}`)}
                  className="h-44 rounded-xl bg-slate-50 flex items-center justify-center overflow-hidden cursor-pointer"
                >
                  {pack.images?.[0] ? (
                    <img src={pack.images[0]} alt={pack.name} referrerPolicy="no-referrer" className="w-full h-full object-contain p-3" />
                  ) : (
                    <Layers className="w-12 h-12 text-blue-500/50" />
                  )}
                </div>
                <h2
                  onClick={() => navigate(`/pack/${pack.id}`)}
                  className="text-lg font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer"
                >
                  {pack.name}
                </h2>
                <ul className="space-y-1 text-xs text-slate-600">
                  {pack.items.map((it, idx) => (
                    <li key={idx}>• {it.quantity} × {it.name}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatTnd(pack.storePrice)}
                </span>
                <button
                  type="button"
                  disabled={!pack.inStock}
                  onClick={() => handleAdd(pack.id)}
                  className="px-4 py-2 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {pack.inStock ? 'Ajouter au panier' : 'Indisponible'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PackDetailPage({ packId }: { packId: string }) {
  const { navigate } = useRouter();
  const { customer, setPendingAction, refreshCart, notify } = useApp();
  const [pack, setPack] = useState<PublicPack | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.public
      .get<{ item: PublicPack }>(`/api/store/public/packs/${packId}`)
      .then((res) => {
        setPack(res.item);
        if (res.item) {
          updatePageMeta(
            res.item.name,
            res.item.description || `Pack ${res.item.name} sur MultiShop — paiement à la livraison.`
          );
        }
      })
      .catch(() => setPack(null))
      .finally(() => setLoading(false));
  }, [packId]);

  const handleAction = async (mode: 'add_to_cart' | 'buy_now') => {
    if (!pack) return;
    if (!customer) {
      setPendingAction({ type: mode, itemType: 'pack', itemId: pack.id, quantity: 1 });
      notify('info', 'Veuillez vous connecter ou vous inscrire pour commander ce pack.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', { itemType: 'pack', itemId: pack.id, quantity: 1 });
      await refreshCart();
      navigate(mode === 'buy_now' ? '/commander' : '/panier');
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement...</div>;
  if (!pack) return <div className="max-w-5xl mx-auto px-4 py-12 text-center">Pack introuvable.</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={() => navigate('/packs')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Retour aux packs</span>
      </button>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="aspect-square rounded-2xl bg-slate-50 flex items-center justify-center p-6">
          {pack.images?.[0] ? (
            <img src={pack.images[0]} alt={pack.name} referrerPolicy="no-referrer" className="max-h-full object-contain" />
          ) : (
            <Layers className="w-20 h-20 text-blue-500/40" />
          )}
        </div>
        <div className="space-y-5">
          <div>
            <p className="text-xs font-mono text-slate-400">Réf : {pack.reference}</p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{pack.name}</h1>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{formatTnd(pack.storePrice)}</div>
          {pack.description && <p className="text-sm text-slate-600">{pack.description}</p>}
          <div className="bg-slate-50 rounded-2xl p-4 space-y-2 border border-slate-100">
            <p className="text-xs font-bold text-slate-700 uppercase">Composition du pack</p>
            <ul className="space-y-1.5 text-sm text-slate-800">
              {pack.items.map((it, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <span>{it.name}</span>
                  <span className="font-mono font-semibold">× {it.quantity}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={!pack.inStock}
              onClick={() => handleAction('add_to_cart')}
              className="py-3 rounded-full border-2 border-[#0F62FE] text-[#0F62FE] font-bold text-sm cursor-pointer disabled:border-slate-200 disabled:text-slate-400"
            >
              Ajouter au panier
            </button>
            <button
              type="button"
              disabled={!pack.inStock}
              onClick={() => handleAction('buy_now')}
              className="py-3 rounded-full bg-[#0F62FE] text-white font-bold text-sm cursor-pointer disabled:bg-slate-200 disabled:text-slate-500"
            >
              Commander
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AboutContactPage({ mode }: { mode: 'about' | 'contact' }) {
  const [settings, setSettings] = useState<any>(null);
  useEffect(() => {
    updatePageMeta(
      mode === 'about' ? 'À propos de MultiShop' : 'Contactez MultiShop',
      mode === 'about'
        ? 'À propos de MultiShop — Boutique tunisienne avec livraison nationale et paiement à la livraison.'
        : 'Contactez le support client MultiShop par téléphone ou email.'
    );
    api.public.get('/api/store/public/home').then((res) => setSettings(res.settings)).catch(() => {});
  }, [mode]);

  if (mode === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-extrabold text-slate-900">À propos de MultiShop</h1>
        <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
          <p className="text-slate-700 leading-relaxed">
            {settings?.aboutText ||
              'MultiShop sélectionne des produits fiables et tendance au meilleur prix en Tunisie, avec livraison rapide et paiement à la livraison.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div className="p-4 rounded-2xl bg-slate-50">
              <p className="font-bold text-slate-900 text-sm">Livraison Nationale</p>
              <p className="text-xs text-slate-600 mt-1">Expédition rapide vers les 24 gouvernorats.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50">
              <p className="font-bold text-slate-900 text-sm">Paiement à la livraison</p>
              <p className="text-xs text-slate-600 mt-1">Réglez en espèces à la réception du colis.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50">
              <p className="font-bold text-slate-900 text-sm">Support 7j/7</p>
              <p className="text-xs text-slate-600 mt-1">Équipe dédiée avant et après votre achat.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-extrabold text-slate-900">Contactez MultiShop</h1>
      <div className="bg-white rounded-3xl border border-slate-200 p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Téléphone</p>
            <p className="text-sm text-slate-600 mt-0.5">{settings?.contactPhone || '+216 00 000 000'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Email</p>
            <p className="text-sm text-slate-600 mt-0.5">{settings?.contactEmail || 'contact@multishop.tn'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Adresse</p>
            <p className="text-sm text-slate-600 mt-0.5">{settings?.contactAddress || 'Tunis, Tunisie'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
