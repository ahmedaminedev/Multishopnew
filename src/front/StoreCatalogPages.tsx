import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Headphones,
  Heart,
  HelpCircle,
  Layers,
  Mail,
  MapPin,
  Minus,
  Package,
  Phone,
  Play,
  PlayCircle,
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
import { MultiShopLogo } from '../components/ui/BrandLogo.tsx';
import { isDirectVideoFileUrl } from '../components/ui/ImageInput.tsx';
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
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(query.get('q') || '');
    setTypeId(query.get('typeId') || '');
    setCategoryId(query.get('categoryId') || '');
    setAgeRangeId(query.get('ageRangeId') || '');
    setPromoOnly(query.get('promo') === 'true');
    setPage(1);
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
    setPage(1);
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
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.slice((page - 1) * 12, page * 12).map((prod) => (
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

          {Math.ceil(products.length / 12) > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Précédent</span>
              </button>
              <span className="text-xs font-medium text-slate-600">
                Page {page} sur {Math.ceil(products.length / 12)}
              </span>
              <button
                type="button"
                disabled={page >= Math.ceil(products.length / 12)}
                onClick={() => {
                  setPage((p) => Math.min(Math.ceil(products.length / 12), p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Suivant</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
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

function getVideoEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/')) return rawUrl;
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`;
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
      }
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

function ProductVideoPlayer({ url, poster }: { url: string; poster?: string }) {
  if (isDirectVideoFileUrl(url)) {
    return (
      <video
        src={url}
        poster={poster || undefined}
        controls
        playsInline
        className="w-full h-full max-h-[460px] rounded-2xl bg-slate-950 object-contain"
      />
    );
  }
  const embedUrl = getVideoEmbedUrl(url);
  if (embedUrl) {
    return (
      <iframe
        src={embedUrl}
        title="Vidéo de présentation du produit"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full aspect-video max-h-[460px] rounded-2xl border-0 bg-slate-950"
      />
    );
  }
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3">
      <PlayCircle className="w-10 h-10 text-[#0F62FE] mx-auto" />
      <p className="text-sm font-semibold text-slate-800">Vidéo de démonstration disponible</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F62FE] text-white text-xs font-bold hover:bg-blue-700 transition-colors"
      >
        <span>Lire la vidéo</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}

export function ProductDetailPage({ productId }: { productId: string }) {
  const { navigate } = useRouter();
  const {
    customer,
    setPendingAction,
    refreshCart,
    wishlistIds,
    refreshWishlist,
    storeSettings,
    notify,
  } = useApp();

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [similarProducts, setSimilarProducts] = useState<PublicProduct[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [showVideoInGallery, setShowVideoInGallery] = useState(false);
  const [activeTab, setActiveTab] = useState<'description' | 'faq' | 'video'>('description');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setActiveImg(0);
    setShowVideoInGallery(false);
    setActiveTab('description');
    setOpenFaqIdx(0);
    setQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    api.public
      .get<{ item: PublicProduct; similarProducts?: PublicProduct[] }>(
        `/api/store/public/products/${productId}`
      )
      .then((res) => {
        setProduct(res.item);
        setSimilarProducts(res.similarProducts || []);
        updatePageMeta(
          res.item.name,
          res.item.shortDescription ||
            res.item.description ||
            `${res.item.name} disponible sur MultiShop avec paiement à la livraison.`
        );
      })
      .catch(() => {
        setProduct(null);
        setSimilarProducts([]);
      })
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
        notify('success', `${qty} × ${product.name} ajouté au panier.`);
      }
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  const handleToggleWishlist = async (targetId: string) => {
    if (!customer) {
      notify('info', 'Connectez-vous pour enregistrer vos articles favoris.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/wishlist/toggle', { productId: targetId });
      await refreshWishlist();
    } catch {}
  };

  const handleSimilarAddToCart = async (item: PublicProduct) => {
    if (!customer) {
      setPendingAction({ type: 'add_to_cart', itemType: 'product', itemId: item.id, quantity: 1 });
      notify('info', 'Connectez-vous pour ajouter cet article à votre panier.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', {
        itemType: 'product',
        itemId: item.id,
        quantity: 1,
      });
      await refreshCart();
      notify('success', 'Article ajouté au panier.');
    } catch (err: any) {
      notify('error', err?.message || 'Ajout impossible.');
    }
  };

  if (loading) {
    return (
      <div className="bg-gradient-to-b from-[#F4F8FF] via-[#F9FBFF] to-[#EEF4FF] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 aspect-square rounded-[28px] bg-white/70 animate-pulse" />
          <div className="lg:col-span-6 space-y-4 pt-6">
            <div className="h-10 w-3/4 rounded-xl bg-white/80 animate-pulse" />
            <div className="h-6 w-1/2 rounded-xl bg-white/80 animate-pulse" />
            <div className="h-12 w-1/3 rounded-xl bg-white/80 animate-pulse" />
            <div className="h-14 w-full rounded-full bg-white/80 animate-pulse" />
          </div>
        </div>
      </div>
    );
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

  const maxQty = Math.max(1, product.availableQty || 1);
  const netTotal = product.storePrice * qty;
  const hasDiscount = Boolean(product.promoOldPrice && product.promoOldPrice > product.storePrice);
  const oldTotal = hasDiscount ? (product.promoOldPrice as number) * qty : null;
  const discountPct =
    product.promoDiscount > 0
      ? product.promoDiscount
      : hasDiscount
      ? Math.round(((product.promoOldPrice! - product.storePrice) / product.promoOldPrice!) * 100)
      : 0;

  const isWishlisted = wishlistIds.includes(product.id);
  const faqsToShow = Array.isArray(product.faqs) ? product.faqs : [];
  const highlights = (product.highlights || []).filter(Boolean);

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#F4F8FF] via-[#F7FAFF] to-[#EEF4FF]">
      {/* Organic soft blue corner waves matching studio aesthetic */}
      <svg
        viewBox="0 0 420 260"
        className="pointer-events-none absolute -top-6 -left-10 w-72 h-48 text-[#0F62FE]/10"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M0,0 L320,0 C220,70 150,155 0,210 Z" />
      </svg>
      <svg
        viewBox="0 0 380 420"
        className="pointer-events-none hidden lg:block absolute top-[340px] -right-12 w-72 h-96 text-[#0F62FE]"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          opacity="0.92"
          d="M380,40 C265,65 250,190 120,255 C35,298 15,365 80,420 L380,420 Z"
        />
      </svg>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-14 space-y-10">
        {/* Top Row: Studio Gallery + Product Purchase Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Main 3D Studio Stage + Thumbnail Strip */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative aspect-square rounded-[28px] bg-gradient-to-br from-[#F3F7FF] via-[#E9F1FF] to-[#DCE8FF] border border-white/90 shadow-[0_20px_50px_-20px_rgba(15,98,254,0.18)] flex items-center justify-center overflow-hidden p-6 sm:p-10">
              <button
                type="button"
                onClick={() => handleToggleWishlist(product.id)}
                aria-label="Ajouter aux favoris"
                className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-slate-100 shadow-sm flex items-center justify-center text-slate-600 hover:text-red-500 transition-colors cursor-pointer"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />
              </button>

              {showVideoInGallery && product.videoUrl ? (
                <div className="w-full h-full flex items-center justify-center">
                  <ProductVideoPlayer url={product.videoUrl} poster={product.images?.[0]} />
                </div>
              ) : product.images?.[activeImg] ? (
                <img
                  src={product.images[activeImg]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain drop-shadow-[0_22px_30px_rgba(15,23,42,0.16)] transition-transform duration-300"
                />
              ) : (
                <Package className="w-24 h-24 text-blue-200" />
              )}
            </div>

            {(product.images.length > 1 || Boolean(product.videoUrl)) && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {product.images.map((img, i) => {
                  const selected = !showVideoInGallery && i === activeImg;
                  return (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => {
                        setShowVideoInGallery(false);
                        setActiveImg(i);
                      }}
                      className={`w-20 h-20 rounded-2xl border-2 p-1.5 bg-gradient-to-br from-[#F3F7FF] to-[#E6EFFF] overflow-hidden shrink-0 cursor-pointer transition-all ${
                        selected
                          ? 'border-[#0F62FE] ring-4 ring-blue-500/15 shadow-sm'
                          : 'border-white hover:border-blue-200'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.name} ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </button>
                  );
                })}
                {product.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowVideoInGallery(true)}
                    className={`w-20 h-20 rounded-2xl border-2 p-2 bg-gradient-to-br from-[#EEF4FF] to-[#DCE8FF] flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer transition-all ${
                      showVideoInGallery
                        ? 'border-[#0F62FE] ring-4 ring-blue-500/15 shadow-sm text-[#0F62FE]'
                        : 'border-white hover:border-blue-200 text-slate-700'
                    }`}
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span className="text-[11px] font-bold">Vidéo</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Title, Subtitle, Live Qty Price & Discount, Qty + Actions, Guarantees */}
          <div className="lg:col-span-6 lg:pt-4 space-y-6">
            <div className="space-y-2.5">
              {(product.type || product.category || product.ageRange) && (
                <p className="text-xs font-semibold text-slate-500">
                  {[product.type?.name, product.category?.name, product.ageRange?.label]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              <h1 className="font-display text-3xl sm:text-[38px] font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                {product.name}
              </h1>
              {(product.shortDescription || product.description) && (
                <p className="text-base text-slate-600 leading-relaxed max-w-lg">
                  {product.shortDescription ||
                    product.description.split('\n')[0].slice(0, 160)}
                </p>
              )}
            </div>

            {/* Real-time Price & Discount */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-3xl sm:text-[34px] font-extrabold text-[#0F62FE] tabular-nums tracking-tight">
                  {formatTnd(netTotal)}
                </span>
                {hasDiscount && oldTotal !== null && (
                  <>
                    <span className="text-lg text-slate-400 line-through tabular-nums">
                      {formatTnd(oldTotal)}
                    </span>
                    {discountPct > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-[#FFE4E6] text-[#E11D48] text-xs font-extrabold tabular-nums">
                        -{discountPct}%
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                {qty > 1 && (
                  <span className="font-medium text-slate-600 tabular-nums">
                    Prix unitaire : {formatTnd(product.storePrice)} × {qty}
                  </span>
                )}
                {product.inStock ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    En stock ({product.availableQty} disponible{product.availableQty > 1 ? 's' : ''})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    Rupture de stock temporaire
                  </span>
                )}
              </div>
            </div>

            {/* Quantity Stepper + Add to Cart + Buy Now */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-full h-12 px-2 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={qty <= 1}
                    aria-label="Diminuer la quantité"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-base font-bold text-slate-900 tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    disabled={!product.inStock || qty >= maxQty}
                    aria-label="Augmenter la quantité"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => handleAction('add_to_cart')}
                  className="flex-1 min-w-[200px] h-12 px-7 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm shadow-blue-600/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Ajouter au panier</span>
                </button>
              </div>

              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAction('buy_now')}
                className="w-full sm:w-auto min-w-[240px] h-11 px-7 rounded-full border-2 border-[#0F62FE] bg-white hover:bg-blue-50 disabled:border-slate-200 disabled:text-slate-400 text-[#0F62FE] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Commander maintenant</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Guarantee Lines matching capture */}
            <div className="space-y-3 pt-2 text-sm text-slate-700 font-medium">
              <div className="flex items-center gap-3">
                <Truck className="w-5 h-5 text-[#0F62FE] shrink-0" />
                <span>Livraison rapide en Tunisie</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0F62FE] shrink-0" />
                <span>Paiement à la livraison</span>
              </div>
              <div className="flex items-center gap-3">
                <Headphones className="w-5 h-5 text-[#0F62FE] shrink-0" />
                <span>Support client 7j/7</span>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Elevated Tabbed White Card: Description (+ Poster Affiche), Questions fréquentes, Vidéo */}
        <section className="bg-white rounded-[28px] border border-white shadow-[0_16px_45px_-18px_rgba(15,23,42,0.1)] overflow-hidden">
          <div className="border-b border-slate-100 px-6 sm:px-9 flex items-center gap-7 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('description')}
              className={`py-4 inline-flex items-center gap-2 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'description'
                  ? 'border-[#0F62FE] text-[#0F62FE]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Description</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`py-4 inline-flex items-center gap-2 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'faq'
                  ? 'border-[#0F62FE] text-[#0F62FE]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span>Questions fréquentes</span>
            </button>

            {product.videoUrl && (
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`py-4 inline-flex items-center gap-2 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'video'
                    ? 'border-[#0F62FE] text-[#0F62FE]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <PlayCircle className="w-4 h-4" />
                <span>Vidéo</span>
              </button>
            )}
          </div>

          <div className="p-6 sm:p-9">
            {activeTab === 'description' && (
              <div
                className={
                  product.posterImage
                    ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center'
                    : 'max-w-3xl space-y-6'
                }
              >
                <div className={product.posterImage ? 'lg:col-span-6 space-y-5' : 'space-y-5'}>
                  {product.description ? (
                    <p className="text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
                      {product.description}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Produit sélectionné par {storeSettings?.storeName || 'MultiShop'} avec livraison partout en Tunisie et paiement à la réception.
                    </p>
                  )}

                  {highlights.length > 0 && (
                    <ul className="space-y-3 pt-1">
                      {highlights.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm font-medium text-slate-800">
                          <span className="w-5 h-5 rounded-full bg-[#0F62FE] text-white flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {product.posterImage && (
                  <div className="lg:col-span-6">
                    <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 shadow-md">
                      <img
                        src={product.posterImage}
                        alt={`Affiche ${product.name}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-auto max-h-[360px] object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'faq' && (
              <div className="max-w-3xl divide-y divide-slate-100">
                {faqsToShow.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Aucune question fréquente enregistrée pour ce produit.
                  </p>
                ) : (
                  faqsToShow.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-4 text-left py-1 cursor-pointer"
                        >
                          <span className="text-sm sm:text-base font-bold text-slate-900">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#0F62FE] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                            {faq.answer}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'video' && product.videoUrl && (
              <div className="max-w-3xl mx-auto">
                <ProductVideoPlayer url={product.videoUrl} poster={product.posterImage || product.images?.[0]} />
              </div>
            )}
          </div>
        </section>

        {/* Produits similaires Section */}
        {similarProducts.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-1 h-6 rounded-full bg-[#0F62FE]" />
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                  Produits similaires
                </h2>
              </div>
              <Link
                to="/produits"
                className="text-sm font-semibold text-[#0F62FE] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Voir plus</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similarProducts.slice(0, 4).map((item) => {
                const simWished = wishlistIds.includes(item.id);
                const simDiscount =
                  item.promoDiscount > 0
                    ? item.promoDiscount
                    : item.promoOldPrice && item.promoOldPrice > item.storePrice
                    ? Math.round(((item.promoOldPrice - item.storePrice) / item.promoOldPrice) * 100)
                    : 0;
                return (
                  <article
                    key={item.id}
                    className="group bg-white rounded-3xl p-4 border border-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="relative h-44 rounded-2xl bg-gradient-to-br from-[#F3F7FF] to-[#E6EFFF] overflow-hidden flex items-center justify-center p-4">
                        {simDiscount > 0 && (
                          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-[11px] font-bold tabular-nums">
                            -{simDiscount}%
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWishlist(item.id);
                          }}
                          aria-label="Favoris"
                          className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/95 border border-slate-100 flex items-center justify-center text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${simWished ? 'fill-red-500 text-red-500' : ''}`} />
                        </button>
                        <div
                          onClick={() => navigate(`/produit/${item.id}`)}
                          className="w-full h-full flex items-center justify-center cursor-pointer"
                        >
                          {item.images?.[0] ? (
                            <img
                              src={item.images[0]}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform drop-shadow-sm"
                            />
                          ) : (
                            <Package className="w-12 h-12 text-blue-200" />
                          )}
                        </div>
                      </div>

                      <h3
                        onClick={() => navigate(`/produit/${item.id}`)}
                        className="text-sm font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer line-clamp-1"
                      >
                        {item.name}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-base font-extrabold text-[#0F62FE] tabular-nums">
                        {formatTnd(item.storePrice)}
                      </span>
                      <button
                        type="button"
                        disabled={!item.inStock}
                        onClick={() => handleSimilarAddToCart(item)}
                        aria-label={`Ajouter ${item.name} au panier`}
                        className="w-10 h-9 rounded-xl border border-slate-200 hover:border-[#0F62FE] hover:bg-blue-50 text-[#0F62FE] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ShoppingCart className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Bottom 4-Column Guarantee Bar matching capture */}
        <section className="bg-white/90 backdrop-blur rounded-3xl border border-white shadow-sm px-6 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-center">
          <div className="flex items-center">
            <MultiShopLogo
              size="md"
              logoUrl={storeSettings?.logoUrl}
              storeName={storeSettings?.storeName}
            />
          </div>
          <div className="flex items-center gap-3 lg:border-l lg:border-slate-100 lg:pl-6">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Qualité garantie</p>
              <p className="text-xs text-slate-500">sur tous nos produits</p>
            </div>
          </div>
          <div className="flex items-center gap-3 lg:border-l lg:border-slate-100 lg:pl-6">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Paiement à la livraison</p>
              <p className="text-xs text-slate-500">en toute sécurité</p>
            </div>
          </div>
          <div className="flex items-center gap-3 lg:border-l lg:border-slate-100 lg:pl-6">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Support client</p>
              <p className="text-xs text-slate-500">7j/7</p>
            </div>
          </div>
        </section>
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
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveImg(0);
    setQty(1);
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
      setPendingAction({ type: mode, itemType: 'pack', itemId: pack.id, quantity: qty });
      notify('info', 'Veuillez vous connecter ou vous inscrire pour commander ce pack.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', { itemType: 'pack', itemId: pack.id, quantity: qty });
      await refreshCart();
      navigate(mode === 'buy_now' ? '/commander' : '/panier');
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement...</div>;
  if (!pack) return <div className="max-w-5xl mx-auto px-4 py-12 text-center">Pack introuvable.</div>;

  const maxQty = Math.max(1, pack.availableQty || 1);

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
        <div className="space-y-3">
          <div className="aspect-square rounded-2xl bg-gradient-to-br from-[#F3F7FF] to-[#E6EFFF] flex items-center justify-center p-6 overflow-hidden">
            {pack.images?.[activeImg] ? (
              <img src={pack.images[activeImg]} alt={pack.name} referrerPolicy="no-referrer" className="max-h-full object-contain" />
            ) : (
              <Layers className="w-20 h-20 text-blue-500/40" />
            )}
          </div>
          {pack.images && pack.images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto">
              {pack.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-16 h-16 rounded-xl border-2 p-1 bg-slate-50 overflow-hidden cursor-pointer ${
                    i === activeImg ? 'border-[#0F62FE]' : 'border-slate-200'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-xs font-mono text-slate-400">Réf : {pack.reference}</p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">{pack.name}</h1>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#0F62FE] tabular-nums">
              {formatTnd(pack.storePrice * qty)}
            </span>
            {pack.promoOldPrice && pack.promoOldPrice > pack.storePrice && (
              <span className="text-base text-slate-400 line-through tabular-nums">
                {formatTnd(pack.promoOldPrice * qty)}
              </span>
            )}
          </div>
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

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600">Quantité :</span>
            <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-full h-10 px-1.5">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                disabled={!pack.inStock || qty >= maxQty}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 hover:bg-white disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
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
  const { storeSettings } = useApp();
  const [settings, setSettings] = useState<any>(storeSettings);
  const [loading, setLoading] = useState(!storeSettings);

  useEffect(() => {
    api.public
      .get('/api/store/public/home')
      .then((res) => {
        if (res?.settings) {
          setSettings(res.settings);
          updatePageMeta(
            mode === 'about'
              ? `À propos de ${res.settings.storeName}`
              : `Contactez ${res.settings.storeName}`,
            res.settings.aboutText || ''
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [mode]);

  const activeSettings = settings || storeSettings;
  const storeName = activeSettings?.storeName || 'Boutique';

  if (mode === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-extrabold text-slate-900">À propos de {storeName}</h1>
        <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4">
          {loading ? (
            <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ) : (
            <p className="text-slate-700 leading-relaxed">
              {activeSettings?.aboutText || 'Aucune présentation enregistrée.'}
            </p>
          )}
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
      <h1 className="text-3xl font-extrabold text-slate-900">Contactez {storeName}</h1>
      <div className="bg-white rounded-3xl border border-slate-200 p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Téléphone</p>
            <p className="text-sm text-slate-600 mt-0.5">{activeSettings?.contactPhone || 'Non renseigné'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Email</p>
            <p className="text-sm text-slate-600 mt-0.5">{activeSettings?.contactEmail || 'Non renseigné'}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F62FE]">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Adresse</p>
            <p className="text-sm text-slate-600 mt-0.5">{activeSettings?.contactAddress || 'Non renseigné'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
