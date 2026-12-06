import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  Flame,
  Headphones,
  Home,
  Menu,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import { MultiShopLogo } from '../components/ui/BrandLogo.tsx';
import { Link, useRouter } from '../lib/router.tsx';
import { useApp } from '../lib/appContext.tsx';
import { api } from '../lib/api.ts';
import type { CategoryItem } from '../lib/types.ts';

export function FrontLayout({ children }: { children: React.ReactNode }) {
  const { path, navigate } = useRouter();
  const { customer, cartCount, notify, storeSettings } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [catOpen, setCatOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    api.public
      .get<{ categories: CategoryItem[] }>('/api/store/public/home')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, [path]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/produits?q=${encodeURIComponent(q)}` : '/produits');
    setMobileMenuOpen(false);
  };

  const handleCartClick = () => {
    if (!customer) {
      notify('info', 'Veuillez vous connecter ou créer un compte client pour accéder à votre panier.');
      navigate('/connexion');
      return;
    }
    navigate('/panier');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Top Announcement Bar matching MultiShop capture */}
      <div className="bg-[#F8FAFC] border-b border-slate-100 text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <Truck className="w-3.5 h-3.5 text-[#0F62FE]" />
            <span>Livraison partout en Tunisie</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F62FE]" />
            <span>Paiement à la livraison</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <Headphones className="w-3.5 h-3.5 text-[#0F62FE]" />
            <span>Support client 7j/7</span>
          </div>
        </div>
      </div>

      {/* Main Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <Link to="/" className="shrink-0">
            <MultiShopLogo size="md" logoUrl={storeSettings?.logoUrl} storeName={storeSettings?.storeName} />
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-2 text-sm font-medium">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                path === '/'
                  ? 'bg-[#0F62FE] text-white font-semibold'
                  : 'text-slate-700 hover:text-[#0F62FE] hover:bg-slate-50'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Accueil</span>
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setCatOpen(true)}
              onMouseLeave={() => setCatOpen(false)}
            >
              <button
                type="button"
                onClick={() => navigate('/categories')}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  path.startsWith('/categories')
                    ? 'bg-blue-50 text-[#0F62FE] font-semibold'
                    : 'text-slate-700 hover:text-[#0F62FE]'
                }`}
              >
                <span>Catégories</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {catOpen && (
                <div className="absolute left-0 top-full pt-1 w-64 z-50">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-lg p-2 space-y-1">
                    {categories.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-500">
                        Aucune catégorie publiée pour le moment.
                      </div>
                    ) : (
                      categories.slice(0, 8).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCatOpen(false);
                            navigate(`/produits?categoryId=${cat.id}`);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-blue-50 hover:text-[#0F62FE] transition-colors flex items-center justify-between"
                        >
                          <span>{cat.name}</span>
                        </button>
                      ))
                    )}
                    <div className="border-t border-slate-100 pt-1 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCatOpen(false);
                          navigate('/categories');
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs font-semibold text-[#0F62FE] hover:underline"
                      >
                        Voir toutes les catégories →
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/produits?promo=true"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-slate-700 hover:text-[#0F62FE] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Promotions</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded">
                Hot
              </span>
            </Link>

            <Link
              to="/packs"
              className={`px-3 py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                path.startsWith('/packs') || path.startsWith('/pack/')
                  ? 'bg-blue-50 text-[#0F62FE] font-semibold'
                  : 'text-slate-700 hover:text-[#0F62FE]'
              }`}
            >
              Packs
            </Link>

            <Link
              to="/a-propos"
              className={`px-3 py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                path === '/a-propos'
                  ? 'bg-blue-50 text-[#0F62FE] font-semibold'
                  : 'text-slate-700 hover:text-[#0F62FE]'
              }`}
            >
              À propos
            </Link>

            <Link
              to="/contact"
              className={`px-3 py-2 rounded-full transition-colors whitespace-nowrap shrink-0 ${
                path === '/contact'
                  ? 'bg-blue-50 text-[#0F62FE] font-semibold'
                  : 'text-slate-700 hover:text-[#0F62FE]'
              }`}
            >
              Contact
            </Link>
          </nav>

          {/* Right Search + Account + Cart */}
          <div className="flex items-center gap-3 shrink-0">
            <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un produit..."
                className="w-56 xl:w-64 pl-4 pr-10 py-2 text-sm bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:bg-white focus:border-[#0F62FE] transition-colors"
              />
              <button
                type="submit"
                aria-label="Rechercher"
                className="absolute right-3 text-slate-500 hover:text-[#0F62FE] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <Link
              to={customer ? '/mon-compte' : '/connexion'}
              className="inline-flex items-center gap-1.5 p-2 rounded-full text-slate-700 hover:bg-slate-100 hover:text-[#0F62FE] transition-colors"
              aria-label={customer ? 'Mon compte' : 'Se connecter'}
            >
              <User className="w-5 h-5" />
              {customer && (
                <span className="hidden xl:inline text-xs font-medium max-w-[90px] truncate">
                  {customer.firstName}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={handleCartClick}
              className="relative p-2 rounded-full text-slate-700 hover:bg-slate-100 hover:text-[#0F62FE] transition-colors cursor-pointer"
              aria-label="Panier"
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-3">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un produit..."
                className="w-full pl-4 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:border-[#0F62FE]"
              />
              <button type="submit" className="absolute right-3 top-2.5 text-slate-500">
                <Search className="w-4 h-4" />
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800"
              >
                Accueil
              </Link>
              <Link
                to="/categories"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800"
              >
                Catégories
              </Link>
              <Link
                to="/produits?promo=true"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800 flex items-center gap-1"
              >
                <Flame className="w-4 h-4 text-red-500" />
                Promotions
              </Link>
              <Link
                to="/packs"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800"
              >
                Packs
              </Link>
              <Link
                to="/a-propos"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800"
              >
                À propos
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-slate-50 text-slate-800"
              >
                Contact
              </Link>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              {customer ? (
                <Link
                  to="/mon-compte"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-lg bg-[#0F62FE] text-white text-sm font-semibold"
                >
                  Mon compte ({customer.firstName})
                </Link>
              ) : (
                <>
                  <Link
                    to="/connexion"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 text-center py-2.5 rounded-lg border border-slate-200 text-slate-800 text-sm font-semibold"
                  >
                    Se connecter
                  </Link>
                  <Link
                    to="/inscription"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 text-center py-2.5 rounded-lg bg-[#0F62FE] text-white text-sm font-semibold"
                  >
                    S’inscrire
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Clean MultiShop Footer */}
      <footer className="bg-slate-900 text-slate-300 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="inline-block bg-white px-3 py-1.5 rounded-xl">
              <MultiShopLogo size="sm" logoUrl={storeSettings?.logoUrl} storeName={storeSettings?.storeName} />
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Votre boutique en ligne en Tunisie. Qualité, choix et paiement à la livraison en toute sécurité.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Boutique</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/produits" className="hover:text-white transition-colors">Tous les produits</Link></li>
              <li><Link to="/categories" className="hover:text-white transition-colors">Catégories</Link></li>
              <li><Link to="/produits?promo=true" className="hover:text-white transition-colors">Promotions</Link></li>
              <li><Link to="/packs" className="hover:text-white transition-colors">Packs commerciaux</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Espace Client</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link to="/connexion" className="hover:text-white transition-colors">Se connecter</Link></li>
              <li><Link to="/inscription" className="hover:text-white transition-colors">Créer un compte</Link></li>
              <li><Link to="/mon-compte" className="hover:text-white transition-colors">Mes commandes</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Support client 7j/7</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Informations</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>Livraison partout en Tunisie</li>
              <li>Paiement à la livraison</li>
              <li><Link to="/a-propos" className="hover:text-white transition-colors">À propos de {storeSettings?.storeName || 'MultiShop'}</Link></li>
              <li className="pt-2">
                <Link
                  to="/admin"
                  className="text-xs text-slate-400 hover:text-blue-400 underline underline-offset-4 transition-colors"
                >
                  Espace Gestion (Back Office)
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} {storeSettings?.storeName || 'MultiShop'} Tunisie. Tous droits réservés.
        </div>
      </footer>
    </div>
  );
}
