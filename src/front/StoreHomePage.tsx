import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Flame,
  Headphones,
  Heart,
  Layers,
  Package,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Truck,
} from 'lucide-react';
import { HeroBanner } from './HeroBanner.tsx';
import { api } from '../lib/api.ts';
import { formatTnd } from '../lib/format.ts';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../lib/appContext.tsx';
import { updatePageMeta } from '../lib/seo.ts';
import type { CategoryItem, PublicPack, PublicProduct } from '../lib/types.ts';

const PASTEL_PALETTE = [
  'bg-[#EFF6FF]',
  'bg-[#FDF2F8]',
  'bg-[#F1F5F9]',
  'bg-[#FFF7ED]',
  'bg-[#FAF5FF]',
  'bg-[#ECFDF5]',
];

export function StoreHomePage() {
  const { navigate } = useRouter();
  const { customer, setPendingAction, refreshCart, wishlistIds, refreshWishlist, notify } = useApp();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [promoProducts, setPromoProducts] = useState<PublicProduct[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [packs, setPacks] = useState<PublicPack[]>([]);

  useEffect(() => {
    updatePageMeta(
      'MultiShop — Boutique en ligne Tunisie',
      'Découvrez notre sélection de produits et packs au meilleur prix en Tunisie avec paiement à la livraison.'
    );
    setLoading(true);
    api.public
      .get<{
        categories: CategoryItem[];
        promoProducts: PublicProduct[];
        products: PublicProduct[];
        packs: PublicPack[];
      }>('/api/store/public/home')
      .then((res) => {
        setCategories(res.categories || []);
        setPromoProducts(res.promoProducts || []);
        setProducts(res.products || []);
        setPacks(res.packs || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAddToCart = async (itemType: 'product' | 'pack', itemId: string) => {
    if (!customer) {
      setPendingAction({ type: 'add_to_cart', itemType, itemId, quantity: 1 });
      notify('info', 'Connectez-vous ou inscrivez-vous pour ajouter cet article à votre panier.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/cart', { itemType, itemId, quantity: 1 });
      await refreshCart();
      notify('success', 'Article ajouté au panier.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible d’ajouter au panier.');
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!customer) {
      notify('info', 'Connectez-vous pour enregistrer vos articles favoris.');
      navigate('/connexion');
      return;
    }
    try {
      await api.customer.post('/api/store/customer/wishlist/toggle', { productId });
      await refreshWishlist();
    } catch {}
  };

  const featuredList = promoProducts.length > 0 ? promoProducts : products;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-10">
      {/* Hero Banner */}
      <HeroBanner />

      {/* 4-Column Trust Features Strip */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-sm px-6 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Livraison rapide</p>
            <p className="text-xs text-slate-500">Partout en Tunisie</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Paiement à la livraison</p>
            <p className="text-xs text-slate-500">En toute sécurité</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Support client</p>
            <p className="text-xs text-slate-500">Toujours à votre écoute</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0F62FE] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Qualité garantie</p>
            <p className="text-xs text-slate-500">Pour toute la famille</p>
          </div>
        </div>
      </section>

      {/* Section: Nos Catégories */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-1 h-6 rounded-full bg-[#0F62FE]" />
            <h2 className="text-xl font-bold text-slate-900">Nos Catégories</h2>
          </div>
          <Link
            to="/categories"
            className="text-sm font-semibold text-[#0F62FE] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Voir toutes les catégories</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Aucune catégorie n’est encore publiée dans la boutique.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Créez vos types et catégories dans le Back Office pour les afficher ici.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
            {categories.slice(0, 8).map((cat, idx) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/produits?categoryId=${cat.id}`)}
                className={`group rounded-2xl p-4 flex flex-col items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 cursor-pointer border border-slate-100 ${
                  PASTEL_PALETTE[idx % PASTEL_PALETTE.length]
                }`}
              >
                <div className="w-16 h-16 flex items-center justify-center overflow-hidden rounded-xl">
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <Tag className="w-8 h-8 text-[#0F62FE]/80" />
                  )}
                </div>
                <span className="text-xs font-bold text-slate-800 text-center line-clamp-1">
                  {cat.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Section: Promotions du moment / Produits Boutique */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-1 h-6 rounded-full bg-[#0F62FE]" />
            <Flame className="w-5 h-5 text-orange-500" />
            <h2 className="text-xl font-bold text-slate-900">
              {promoProducts.length > 0 ? 'Promotions du moment' : 'Nos Produits'}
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

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : featuredList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center space-y-2">
            <Package className="w-9 h-9 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              Aucun produit visible en boutique pour le moment
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Ajoutez ou convertissez des produits dans votre Back Office et activez « Visible en boutique : Oui » pour alimenter automatiquement la vitrine.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {featuredList.slice(0, 8).map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                isWishlisted={wishlistIds.includes(prod.id)}
                onToggleWishlist={() => handleToggleWishlist(prod.id)}
                onAddToCart={() => handleAddToCart('product', prod.id)}
                onOpen={() => navigate(`/produit/${prod.id}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section: Packs Commerciaux (si disponibles en boutique) */}
      {packs.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="w-1 h-6 rounded-full bg-[#0F62FE]" />
              <Layers className="w-5 h-5 text-[#0F62FE]" />
              <h2 className="text-xl font-bold text-slate-900">Nos Packs Avantageux</h2>
            </div>
            <Link
              to="/packs"
              className="text-sm font-semibold text-[#0F62FE] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Tous les packs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {packs.slice(0, 6).map((pack) => (
              <div
                key={pack.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  <div
                    onClick={() => navigate(`/pack/${pack.id}`)}
                    className="h-44 rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center cursor-pointer"
                  >
                    {pack.images?.[0] ? (
                      <img
                        src={pack.images[0]}
                        alt={pack.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain p-3"
                      />
                    ) : (
                      <Layers className="w-12 h-12 text-blue-500/50" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{pack.items.length} article(s) inclus</p>
                    <h3
                      onClick={() => navigate(`/pack/${pack.id}`)}
                      className="text-base font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer mt-0.5"
                    >
                      {pack.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {pack.items.map((it) => `${it.quantity}× ${it.name}`).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                      {formatTnd(pack.storePrice)}
                    </span>
                    {pack.promoOldPrice && pack.promoOldPrice > pack.storePrice && (
                      <span className="ml-2 text-xs text-slate-400 line-through tabular-nums">
                        {formatTnd(pack.promoOldPrice)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!pack.inStock}
                    onClick={() => handleAddToCart('pack', pack.id)}
                    className="px-4 py-2 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>{pack.inStock ? 'Ajouter' : 'Rupture'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onOpen,
}: {
  product: PublicProduct;
  isWishlisted: boolean;
  onToggleWishlist: () => void;
  onAddToCart: () => void;
  onOpen: () => void;
}) {
  return (
    <article className="group bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col justify-between gap-3 hover:shadow-md hover:-translate-y-0.5 transition-all">
      <div>
        <div className="relative h-48 rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center mb-3">
          {product.promoDiscount > 0 && (
            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-bold tabular-nums">
              -{product.promoDiscount}%
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist();
            }}
            aria-label="Ajouter aux favoris"
            className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/90 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />
          </button>

          <div onClick={onOpen} className="w-full h-full flex items-center justify-center cursor-pointer p-3">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
              />
            ) : (
              <Package className="w-12 h-12 text-slate-300" />
            )}
          </div>
        </div>

        <div className="space-y-1">
          {product.category && (
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              {product.category.name}
            </p>
          )}
          <h3
            onClick={onOpen}
            className="text-sm font-bold text-slate-900 hover:text-[#0F62FE] cursor-pointer line-clamp-2 leading-snug"
          >
            {product.name}
          </h3>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
        <div>
          <p className="text-base font-extrabold text-slate-900 tabular-nums">
            {formatTnd(product.storePrice)}
          </p>
          {product.promoOldPrice && product.promoOldPrice > product.storePrice && (
            <p className="text-xs text-slate-400 line-through tabular-nums">
              {formatTnd(product.promoOldPrice)}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={!product.inStock}
          onClick={onAddToCart}
          className="px-3.5 py-2 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          <span>{product.inStock ? 'Ajouter' : 'Rupture'}</span>
        </button>
      </div>
    </article>
  );
}
