import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface RouterContextValue {
  path: string;
  query: URLSearchParams;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  path: '/',
  query: new URLSearchParams(),
  navigate: () => {},
});

const ORDER_SOURCE_KEY = 'ms_order_source';

function mapSourceParam(raw: string | null): string | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (v.includes('facebook') || v === 'fb') return 'Facebook';
  if (v.includes('tiktok') || v === 'tt') return 'TikTok';
  if (v.includes('instagram') || v === 'ig' || v === 'insta') return 'Instagram';
  if (v.includes('whatsapp') || v === 'wa') return 'WhatsApp';
  if (v === 'site' || v === 'site web' || v === 'web') return 'Site Web';
  return 'Autre';
}

export function getTrackedOrderSource(): string {
  try {
    return window.sessionStorage.getItem(ORDER_SOURCE_KEY) || 'Site Web';
  } catch {
    return 'Site Web';
  }
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    path: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  useEffect(() => {
    const params = new URLSearchParams(locationState.search);
    const tracked = mapSourceParam(params.get('source') || params.get('utm_source'));
    if (tracked) {
      try {
        window.sessionStorage.setItem(ORDER_SOURCE_KEY, tracked);
      } catch {}
    }
  }, [locationState.search]);

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        path: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', url.pathname + url.search);
    setLocationState({
      path: url.pathname || '/',
      search: url.search || '',
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <RouterContext.Provider
      value={{
        path: locationState.path,
        query: new URLSearchParams(locationState.search),
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  return useContext(RouterContext);
}

export function Link({
  to,
  className = '',
  children,
  onClick,
}: {
  to: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onClick?.();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
