import React, { useEffect, useState } from 'react';
import {
  Activity,
  BadgePercent,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FolderTree,
  Handshake,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { MultiShopLogo } from '../components/ui/BrandLogo.tsx';
import { api } from '../lib/api.ts';
import { formatTnd } from '../lib/format.ts';
import { useApp } from '../lib/appContext.tsx';
import { Link, useRouter } from '../lib/router.tsx';

interface NavGroup {
  title: string;
  items: Array<{
    label: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
    superAdminOnly?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Pilotage',
    items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard }],
  },
  {
    title: 'Sourcing',
    items: [
      { label: 'Future Products', to: '/admin/future-products', icon: Sparkles },
      { label: 'Fournisseurs', to: '/admin/suppliers', icon: Truck },
      { label: 'Offres fournisseurs', to: '/admin/offers', icon: ClipboardList },
      { label: 'Achats', to: '/admin/purchases', icon: ShoppingCart },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { label: 'Produits', to: '/admin/products', icon: Package },
      { label: 'Stock', to: '/admin/stock', icon: Boxes },
      { label: 'Packs', to: '/admin/packs', icon: Layers },
    ],
  },
  {
    title: 'Prospection',
    items: [
      { label: 'Clients', to: '/admin/clients', icon: Users },
      { label: 'Interactions', to: '/admin/interactions', icon: MessageSquare },
      { label: 'Follow-ups', to: '/admin/follow-ups', icon: Bell },
      { label: 'Ventes', to: '/admin/sales', icon: Handshake },
    ],
  },
  {
    title: 'Boutique',
    items: [{ label: 'Commandes', to: '/admin/orders', icon: ShoppingBag }],
  },
  {
    title: 'Configuration',
    items: [
      { label: 'Types & Catégories', to: '/admin/config', icon: FolderTree },
      { label: 'Pricing (Confidentiel)', to: '/admin/pricing', icon: BadgePercent, superAdminOnly: true },
      { label: 'Collaborateurs', to: '/admin/collaborators', icon: UserCog, superAdminOnly: true },
      { label: 'Journal d’activité', to: '/admin/activity', icon: Activity },
      { label: 'Paramètres', to: '/admin/settings', icon: Settings },
    ],
  },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { path, navigate } = useRouter();
  const { staffUser, logoutStaff } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(() => {
      setSearching(true);
      api.staff
        .get(`/api/admin/search?q=${encodeURIComponent(q)}`)
        .then((res) => setSearchResults(res))
        .catch(() => setSearchResults(null))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  if (!staffUser) return null;

  const isSuperAdmin = staffUser.role === 'super_admin';

  const isActiveRoute = (to: string) => {
    if (to === '/admin') return path === '/admin';
    return path === to || path.startsWith(`${to}/`);
  };

  const renderNav = (onItemClick?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((it) => !it.superAdminOnly || isSuperAdmin);
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = isActiveRoute(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onItemClick}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F62FE] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  const hasResults =
    searchResults &&
    (searchResults.products.length > 0 ||
      searchResults.futureProducts.length > 0 ||
      searchResults.suppliers.length > 0 ||
      searchResults.clients.length > 0 ||
      searchResults.packs.length > 0 ||
      searchResults.orders.length > 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-slate-200 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[74px]' : 'w-[256px]'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between gap-2">
          {!collapsed && (
            <Link to="/admin">
              <MultiShopLogo size="sm" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer ml-auto"
            aria-label="Replier la barre latérale"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderNav()}

        <div className="p-3 border-t border-slate-100 space-y-2">
          {!collapsed && (
            <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
              <p className="text-xs font-bold text-slate-900 truncate">{staffUser.name}</p>
              <p className="text-[11px] text-slate-500">
                {isSuperAdmin ? 'Super Admin' : 'Collaborateur'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              logoutStaff();
              navigate('/admin/login');
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 bg-white h-full flex flex-col z-10 shadow-xl">
            <div className="h-16 px-4 border-b border-slate-100 flex items-center justify-between">
              <MultiShopLogo size="sm" />
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNav(() => setMobileOpen(false))}
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  logoutStaff();
                  navigate('/admin/login');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Recherche globale (produit, référence, client, tél, commande...)"
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#0F62FE]"
              />
              {searchTerm.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 max-h-96 overflow-y-auto p-3 space-y-3">
                  {searching ? (
                    <p className="text-xs text-slate-500 p-2">Recherche en cours...</p>
                  ) : !hasResults ? (
                    <p className="text-xs text-slate-500 p-2">Aucun résultat trouvé.</p>
                  ) : (
                    <>
                      {searchResults.futureProducts.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">
                            Future Products
                          </p>
                          {searchResults.futureProducts.map((fp: any) => (
                            <button
                              key={fp.id}
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                navigate(`/admin/future-products/${fp.id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex justify-between"
                            >
                              <span className="font-semibold text-slate-800">{fp.name}</span>
                              <span className="text-slate-500">{fp.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.products.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Produits</p>
                          {searchResults.products.map((p: any) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                navigate(`/admin/products/${p.id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex justify-between"
                            >
                              <span className="font-semibold text-slate-800">
                                {p.name} <span className="font-mono text-slate-400">({p.reference})</span>
                              </span>
                              <span className="font-mono">{formatTnd(p.storePrice)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.suppliers.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Fournisseurs</p>
                          {searchResults.suppliers.map((s: any) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                navigate(`/admin/suppliers/${s.id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex justify-between"
                            >
                              <span className="font-semibold text-slate-800">{s.name}</span>
                              <span className="text-slate-500">{s.phone}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.clients.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">Clients</p>
                          {searchResults.clients.map((c: any) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                navigate(`/admin/clients/${c.id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex justify-between"
                            >
                              <span className="font-semibold text-slate-800">{c.name}</span>
                              <span className="text-slate-500">{c.phone}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.orders.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-slate-400 px-2 mb-1">
                            Commandes Boutique
                          </p>
                          {searchResults.orders.map((o: any) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => {
                                setSearchTerm('');
                                navigate('/admin/orders');
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex justify-between"
                            >
                              <span className="font-mono font-semibold text-slate-800">{o.orderNumber}</span>
                              <span>{o.customerName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#0F62FE]" />
              <span className="hidden sm:inline">Voir Boutique</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
