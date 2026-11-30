import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Shield, UserCheck } from 'lucide-react';
import { MultiShopLogo } from '../components/ui/BrandLogo.tsx';
import { api } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { Link, useRouter } from '../lib/router.tsx';

interface BootstrapStatus {
  needsSetup: boolean;
  needsPasswordSetup: boolean;
  requiresSetupCode: boolean;
  superAdmin: {
    firstName: string;
    lastName: string;
    name: string;
    email: string;
    phone: string;
  } | null;
}

export function AdminAuthPage() {
  const { navigate } = useRouter();
  const { setStaffSession, notify } = useApp();

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [needsPasswordSetup, setNeedsPasswordSetup] = useState(false);
  const [requiresSetupCode, setRequiresSetupCode] = useState(false);
  const [seededAdmin, setSeededAdmin] = useState<BootstrapStatus['superAdmin']>(null);

  const [activateForm, setActivateForm] = useState({
    password: '',
    confirmPassword: '',
    setupCode: '',
  });
  const [setupForm, setSetupForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    setupCode: '',
  });
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadStatus = () => {
    api.public
      .get<BootstrapStatus>('/api/auth/staff/bootstrap-status')
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setNeedsPasswordSetup(res.needsPasswordSetup);
        setRequiresSetupCode(res.requiresSetupCode);
        setSeededAdmin(res.superAdmin);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (activateForm.password !== activateForm.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.public.post('/api/auth/staff/activate-super-admin', activateForm);
      setStaffSession(res.token, res.user);
      notify('success', `Bienvenue ${res.user.name} ! Mot de passe Super Admin activé.`);
      navigate('/admin');
    } catch (err: any) {
      setError(err?.message || 'Impossible d’activer le compte Super Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.public.post('/api/auth/staff/bootstrap', setupForm);
      setStaffSession(res.token, res.user);
      notify('success', 'Compte Super Admin configuré avec succès.');
      navigate('/admin');
    } catch (err: any) {
      setError(err?.message || 'Impossible de créer le compte Super Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.public.post('/api/auth/staff/login', loginForm);
      setStaffSession(res.token, res.user);
      notify('success', `Connexion Back Office réussie (${res.user.name}).`);
      navigate('/admin');
    } catch (err: any) {
      setError(err?.message || 'Identifiants invalides.');
      if (err?.message?.toLowerCase().includes('définir votre mot de passe')) {
        loadStatus();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <MultiShopLogo size="lg" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Espace Back Office · Gestion Commerciale
          </span>
        </div>

        {checking ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Vérification de l’espace de gestion...
          </div>
        ) : needsPasswordSetup && seededAdmin ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-950">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Base & Compte Super Admin initialisés automatiquement</p>
                <p className="text-emerald-900">
                  <strong>{seededAdmin.firstName} {seededAdmin.lastName}</strong> · {seededAdmin.email} · Tél :{' '}
                  <span className="font-mono">{seededAdmin.phone}</span>
                </p>
                <p className="text-emerald-800">
                  Définissez votre mot de passe personnel pour activer votre accès Back Office.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleActivate} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <span className="text-slate-400 block">Prénom & Nom</span>
                  <span className="font-semibold text-slate-900">
                    {seededAdmin.firstName} {seededAdmin.lastName}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <span className="text-slate-400 block">Téléphone</span>
                  <span className="font-mono font-semibold text-slate-900">{seededAdmin.phone}</span>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">
                <span className="text-slate-400 block">Email Super Admin</span>
                <span className="font-semibold text-slate-900">{seededAdmin.email}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Choisir un mot de passe * (6 car. min.)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={activateForm.password}
                  onChange={(e) => setActivateForm({ ...activateForm, password: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmer le mot de passe *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={activateForm.confirmPassword}
                  onChange={(e) =>
                    setActivateForm({ ...activateForm, confirmPassword: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              {requiresSetupCode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Code de configuration *
                  </label>
                  <input
                    type="password"
                    required
                    value={activateForm.setupCode}
                    onChange={(e) => setActivateForm({ ...activateForm, setupCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{submitting ? 'Activation...' : 'Activer et accéder au Back Office'}</span>
              </button>
            </form>
          </div>
        ) : needsSetup ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-2.5 text-xs text-blue-900">
              <Shield className="w-4 h-4 text-[#0F62FE] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Premier démarrage — Configuration Super Admin</p>
                <p className="mt-0.5 text-blue-800">
                  La base MongoDB est prête et vierge. Créez votre compte Super Admin principal pour accéder au Back Office.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleBootstrap} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
                <input
                  type="text"
                  required
                  value={setupForm.name}
                  onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })}
                  placeholder="Ex: Ahmed Amine Nafti"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email professionnel *</label>
                <input
                  type="email"
                  required
                  value={setupForm.email}
                  onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                  placeholder="nafti.ahmed.amine@gmail.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={setupForm.phone}
                  onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mot de passe * (6 car. min.)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={setupForm.password}
                  onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              {requiresSetupCode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Code de configuration *</label>
                  <input
                    type="password"
                    required
                    value={setupForm.setupCode}
                    onChange={(e) => setSetupForm({ ...setupForm, setupCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{submitting ? 'Création...' : 'Créer le compte Super Admin'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email ou Téléphone Back Office
                </label>
                <input
                  type="text"
                  required
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  placeholder="nafti.ahmed.amine@gmail.com ou 92702533"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mot de passe</label>
                <input
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Connexion...' : 'Accéder au Back Office'}</span>
              </button>
            </form>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 text-center">
          <Link to="/" className="text-xs font-medium text-[#0F62FE] hover:underline">
            ← Retour à la boutique MultiShop
          </Link>
        </div>
      </div>
    </div>
  );
}
