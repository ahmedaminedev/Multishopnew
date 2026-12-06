import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

export interface AuthTokenPayload {
  sub: string;
  scope: 'staff' | 'customer';
  role?: 'super_admin' | 'collaborator';
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  staffUser?: {
    id: string;
    name: string;
    email: string;
    role: 'super_admin' | 'collaborator';
    permissions: Record<string, boolean>;
  };
  customerUser?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      const keyBuf = Buffer.from(keyHex, 'hex');
      if (keyBuf.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
    });
  });
}

export function signToken(payload: Omit<AuthTokenPayload, 'exp'>, ttlHours = 24 * 7): string {
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export const STAFF_COOKIE_NAME = 'ms_staff_session';
export const CUSTOMER_COOKIE_NAME = 'ms_customer_session';

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

export function extractCookieToken(req: Request, cookieName: string): string | null {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return null;
  const pairs = rawCookie.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === cookieName) {
      return decodeURIComponent(pair.slice(idx + 1).trim()) || null;
    }
  }
  return null;
}

function isRequestHttps(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || xfProto === 'https';
}

export function setAuthCookie(req: Request, res: Response, cookieName: string, token: string) {
  const maxAgeSec = 7 * 24 * 60 * 60;
  const secure = isRequestHttps(req);
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(req: Request, res: Response, cookieName: string) {
  const secure = isRequestHttps(req);
  const parts = [
    `${cookieName}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function verifyCookieMutationGuard(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Strips any MongoDB operator keys ($gt, $ne, etc.) and prototype pollution keys
 * recursively from untrusted request objects.
 */
export function sanitizeInput<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInput(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizeInput(val);
    }
    return clean as T;
  }
  return value;
}

export function isValidObjectId(id: unknown): id is string {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

export function sanitizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) return trimmed;
  if (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeExternalUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeMediaUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) return trimmed;
  return sanitizeExternalUrl(trimmed);
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createStaffMiddleware(UserModel: mongoose.Model<any>) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const bearer = extractBearerToken(req);
    const cookieTok = !bearer ? extractCookieToken(req, STAFF_COOKIE_NAME) : null;
    const token = bearer || cookieTok;
    if (!token) {
      return res.status(401).json({ error: 'Authentification Back Office requise.' });
    }
    if (!bearer && cookieTok && !verifyCookieMutationGuard(req)) {
      return res.status(403).json({ error: 'Vérification de sécurité de la requête requise.' });
    }
    const payload = verifyToken(token);
    if (!payload || payload.scope !== 'staff' || !isValidObjectId(payload.sub)) {
      return res.status(401).json({ error: 'Session Back Office invalide ou expirée.' });
    }
    const user = await UserModel.findById(payload.sub).lean();
    if (!user || !user.isActive) {
      return res.status(403).json({ error: 'Compte collaborateur désactivé ou introuvable.' });
    }
    req.staffUser = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: user.permissions || {},
    };
    next();
  };
}

export function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.staffUser || req.staffUser.role !== 'super_admin') {
    return res.status(403).json({ error: 'Accès réservé exclusivement au Super Admin.' });
  }
  next();
}

export function createCustomerMiddleware(CustomerModel: mongoose.Model<any>) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const bearer = extractBearerToken(req);
    const cookieTok = !bearer ? extractCookieToken(req, CUSTOMER_COOKIE_NAME) : null;
    const token = bearer || cookieTok;
    if (!token) {
      return res.status(401).json({ error: 'Veuillez vous connecter pour continuer.' });
    }
    if (!bearer && cookieTok && !verifyCookieMutationGuard(req)) {
      return res.status(403).json({ error: 'Vérification de sécurité de la requête requise.' });
    }
    const payload = verifyToken(token);
    if (!payload || payload.scope !== 'customer' || !isValidObjectId(payload.sub)) {
      return res.status(401).json({ error: 'Session client invalide ou expirée.' });
    }
    const customer = await CustomerModel.findById(payload.sub).lean();
    if (!customer || !customer.isActive) {
      return res.status(403).json({ error: 'Compte client désactivé ou introuvable.' });
    }
    req.customerUser = {
      id: String(customer._id),
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      email: customer.email,
    };
    next();
  };
}
