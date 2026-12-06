import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCustomerToken, setStaffToken } from './api.ts';
import type { CartItem, PublicStoreSettings, StaffUser, StoreCustomer } from './types.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface PendingStoreAction {
  type: 'add_to_cart' | 'buy_now';
  itemType: 'product' | 'pack';
  itemId: string;
  quantity: number;
}

interface AppContextValue {
  authChecked: boolean;

  staffUser: StaffUser | null;
  setStaffSession: (token: string | null, user: StaffUser | null) => void;
  logoutStaff: () => Promise<void>;

  customer: StoreCustomer | null;
  setCustomerSession: (token: string | null, customer: StoreCustomer | null) => void;
  logoutCustomer: () => Promise<void>;

  storeSettings: PublicStoreSettings | null;
  refreshStoreSettings: () => Promise<void>;

  cartItems: CartItem[];
  cartTotal: number;
  cartCount: number;
  refreshCart: () => Promise<void>;
  wishlistIds: string[];
  refreshWishlist: () => Promise<void>;

  pendingAction: PendingStoreAction | null;
  setPendingAction: (action: PendingStoreAction | null) => void;
  executePendingAction: (navigate: (to: string) => void) => Promise<void>;

  toasts: ToastMessage[];
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);
  const [customer, setCustomer] = useState<StoreCustomer | null>(null);
  const [storeSettings, setStoreSettings] = useState<PublicStoreSettings | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingStoreAction | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const refreshStoreSettings = useCallback(async () => {
    try {
      const data = await api.public.get<{ settings?: PublicStoreSettings }>('/api/store/public/home');
      if (data?.settings) {
        setStoreSettings(data.settings);
      }
    } catch {
      // Keep default branding if public settings fail transiently
    }
  }, []);

  const setStaffSession = useCallback((token: string | null, user: StaffUser | null) => {
    setStaffToken(token);
    setStaffUser(user);
  }, []);

  const logoutStaff = useCallback(async () => {
    try {
      await api.staff.post('/api/auth/staff/logout', {});
    } catch {}
    setStaffToken(null);
    setStaffUser(null);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await api.customer.get<{ items: CartItem[]; totalAmount: number }>(
        '/api/store/customer/cart'
      );
      setCartItems(data.items || []);
      setCartTotal(data.totalAmount || 0);
    } catch {
      setCartItems([]);
      setCartTotal(0);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const data = await api.customer.get<{ wishlist: string[] }>('/api/store/customer/wishlist');
      setWishlistIds(data.wishlist || []);
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const setCustomerSession = useCallback(
    (token: string | null, cust: StoreCustomer | null) => {
      setCustomerToken(token);
      setCustomer(cust);
      if (cust) {
        refreshCart();
        refreshWishlist();
      } else {
        setCartItems([]);
        setCartTotal(0);
        setWishlistIds([]);
      }
    },
    [refreshCart, refreshWishlist]
  );

  const logoutCustomer = useCallback(async () => {
    try {
      await api.customer.post('/api/auth/customer/logout', {});
    } catch {}
    setCustomerToken(null);
    setCustomer(null);
    setCartItems([]);
    setCartTotal(0);
    setWishlistIds([]);
  }, []);

  // Hydrate HttpOnly cookie sessions and public store branding on page load / F5 refresh
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.staff.get<{ user: StaffUser }>('/api/auth/staff/me'),
      api.customer.get<{ customer: StoreCustomer }>('/api/auth/customer/me'),
      api.public.get<{ settings?: PublicStoreSettings }>('/api/store/public/home'),
    ])
      .then(([staffRes, custRes, homeRes]) => {
        if (!active) return;
        if (staffRes.status === 'fulfilled' && staffRes.value?.user) {
          setStaffUser(staffRes.value.user);
        }
        if (custRes.status === 'fulfilled' && custRes.value?.customer) {
          setCustomer(custRes.value.customer);
          refreshCart();
          refreshWishlist();
        }
        if (homeRes.status === 'fulfilled' && homeRes.value?.settings) {
          setStoreSettings(homeRes.value.settings);
        }
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [refreshCart, refreshWishlist]);

  const executePendingAction = useCallback(
    async (navigate: (to: string) => void) => {
      if (!pendingAction) {
        navigate('/');
        return;
      }
      const action = pendingAction;
      setPendingAction(null);
      try {
        const res = await api.customer.post<{ items: CartItem[]; totalAmount: number }>(
          '/api/store/customer/cart',
          {
            itemType: action.itemType,
            itemId: action.itemId,
            quantity: action.quantity,
          }
        );
        setCartItems(res.items || []);
        setCartTotal(res.totalAmount || 0);
        notify('success', 'Article ajouté à votre panier.');
        navigate(action.type === 'buy_now' ? '/commander' : '/panier');
      } catch (err: any) {
        notify('error', err?.message || 'Impossible de reprendre l’ajout au panier.');
        navigate('/');
      }
    },
    [pendingAction, notify]
  );

  const cartCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        authChecked,
        staffUser,
        setStaffSession,
        logoutStaff,
        customer,
        setCustomerSession,
        logoutCustomer,
        storeSettings,
        refreshStoreSettings,
        cartItems,
        cartTotal,
        cartCount,
        refreshCart,
        wishlistIds,
        refreshWishlist,
        pendingAction,
        setPendingAction,
        executePendingAction,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg border flex items-center justify-between gap-3 ${
                t.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : t.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-xs opacity-70 hover:opacity-100 shrink-0"
              >
                Fermer
              </button>
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
