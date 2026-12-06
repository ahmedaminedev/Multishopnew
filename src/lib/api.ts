// In-memory session token store (never persisted in localStorage/sessionStorage)
let staffTokenInMemory: string | null = null;
let customerTokenInMemory: string | null = null;

export function setStaffToken(token: string | null) {
  staffTokenInMemory = token;
}

export function getStaffToken(): string | null {
  return staffTokenInMemory;
}

export function setCustomerToken(token: string | null) {
  customerTokenInMemory = token;
}

export function getCustomerToken(): string | null {
  return customerTokenInMemory;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  authScope: 'staff' | 'customer' | 'none' = 'none'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authScope === 'staff' && staffTokenInMemory) {
    headers.Authorization = `Bearer ${staffTokenInMemory}`;
  } else if (authScope === 'customer' && customerTokenInMemory) {
    headers.Authorization = `Bearer ${customerTokenInMemory}`;
  }

  const res = await fetch(url, { ...options, headers, credentials: 'include' });
  const text = await res.text();
  let json: any = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    throw new ApiError(json.error || `Erreur serveur (${res.status})`, res.status, json);
  }
  return json as T;
}

export const api = {
  staff: {
    get: <T = any>(url: string) => request<T>(url, { method: 'GET' }, 'staff'),
    post: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) }, 'staff'),
    patch: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'PATCH', body: JSON.stringify(body ?? {}) }, 'staff'),
    put: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'PUT', body: JSON.stringify(body ?? {}) }, 'staff'),
    delete: <T = any>(url: string) => request<T>(url, { method: 'DELETE' }, 'staff'),
    uploadVideo: async (file: File): Promise<{ url: string }> => {
      const headers: Record<string, string> = {
        'Content-Type': file.type || 'video/mp4',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (staffTokenInMemory) {
        headers.Authorization = `Bearer ${staffTokenInMemory}`;
      }
      const res = await fetch('/api/admin/upload-video', {
        method: 'POST',
        headers,
        body: file,
        credentials: 'include',
      });
      const text = await res.text();
      let json: any = {};
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        json = {};
      }
      if (!res.ok) {
        throw new ApiError(json.error || `Erreur serveur (${res.status})`, res.status, json);
      }
      return json as { url: string };
    },
  },
  customer: {
    get: <T = any>(url: string) => request<T>(url, { method: 'GET' }, 'customer'),
    post: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) }, 'customer'),
    patch: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'PATCH', body: JSON.stringify(body ?? {}) }, 'customer'),
    delete: <T = any>(url: string) => request<T>(url, { method: 'DELETE' }, 'customer'),
  },
  public: {
    get: <T = any>(url: string) => request<T>(url, { method: 'GET' }, 'none'),
    post: <T = any>(url: string, body?: any) =>
      request<T>(url, { method: 'POST', body: JSON.stringify(body ?? {}) }, 'none'),
  },
};
