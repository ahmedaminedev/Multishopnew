import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatDateTime, formatTnd } from '../lib/format.ts';
import { Link, getTrackedOrderSource, useRouter } from '../lib/router.tsx';
import { useApp } from '../lib/appContext.tsx';
import { StatusBadge } from '../components/ui/StatusBadge.tsx';

export function CustomerLoginPage() {
  const { navigate } = useRouter();
  const { setCustomerSession, pendingAction, executePendingAction, notify } = useApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.public.post('/api/auth/customer/login', { identifier, password });
      setCustomerSession(res.token, res.customer);
      notify('success', `Bienvenue ${res.customer.firstName} !`);
      if (pendingAction) {
        await executePendingAction(navigate);
      } else {
        navigate('/mon-compte');
      }
    } catch (err: any) {
      setError(err?.message || 'Identifiants incorrects.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Connexion Client</h1>
          <p className="text-sm text-slate-500">
            Accédez à votre panier, vos favoris et le suivi de vos commandes MultiShop.
          </p>
        </div>

        {pendingAction && (
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
            Connectez-vous pour finaliser l’ajout de votre article au panier.
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Téléphone ou Email</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Ex: 20123456 ou client@email.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Mot de passe</label>
              <Link to="/mot-de-passe-oublie" className="text-xs text-[#0F62FE] hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#0F62FE] hover:bg-blue-700 text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Nouveau sur MultiShop ?{' '}
          <Link to="/inscription" className="font-bold text-[#0F62FE] hover:underline">
            Créer un compte
          </Link>
        </p>

        <div className="pt-3 border-t border-slate-100 text-center">
          <Link to="/admin" className="text-xs font-medium text-slate-500 hover:text-[#0F62FE]">
            Espace équipe & Super Admin → Back Office
          </Link>
        </div>
      </div>
    </div>
  );
}

export function CustomerRegisterPage() {
  const { navigate } = useRouter();
  const { setCustomerSession, pendingAction, executePendingAction, notify } = useApp();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.public.post('/api/auth/customer/register', form);
      setCustomerSession(res.token, res.customer);
      notify('success', 'Compte client créé avec succès !');
      if (pendingAction) {
        await executePendingAction(navigate);
      } else {
        navigate('/mon-compte');
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’inscription.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Créer un compte</h1>
          <p className="text-sm text-slate-500">Inscrivez-vous en 30 secondes pour commander sur MultiShop.</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Prénom *</label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Nom *</label>
              <input
                type="text"
                required
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Téléphone *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Ex: 20 123 456"
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Email (optionnel)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Mot de passe * (6 car. min.)</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Confirmer le mot de passe *</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0F62FE]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#0F62FE] hover:bg-blue-700 text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Inscription...' : 'Créer mon compte'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Déjà inscrit ?{' '}
          <Link to="/connexion" className="font-bold text-[#0F62FE] hover:underline">
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}

export function CustomerForgotPasswordPage() {
  const { navigate } = useRouter();
  const { notify } = useApp();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.public.post('/api/auth/customer/forgot-password', { identifier });
      setInfoMsg(
        res.previewResetCode
          ? `${res.message} Code temporaire : ${res.previewResetCode}`
          : res.message
      );
      setStep('reset');
    } catch (err: any) {
      setError(err?.message || 'Erreur.');
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.public.post('/api/auth/customer/reset-password', { identifier, code, newPassword });
      notify('success', 'Mot de passe réinitialisé.');
      navigate('/connexion');
    } catch (err: any) {
      setError(err?.message || 'Code invalide.');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-5">
        <h1 className="text-xl font-extrabold text-slate-900">Mot de passe oublié</h1>
        {infoMsg && <div className="p-3 rounded-xl bg-blue-50 text-xs text-blue-800">{infoMsg}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700">{error}</div>}

        {step === 'request' ? (
          <form onSubmit={requestReset} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Téléphone ou Email</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <button type="submit" className="w-full py-3 rounded-full bg-[#0F62FE] text-white font-bold text-sm cursor-pointer">
              Envoyer le code
            </button>
          </form>
        ) : (
          <form onSubmit={submitReset} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Code à 6 chiffres</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Nouveau mot de passe</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <button type="submit" className="w-full py-3 rounded-full bg-[#0F62FE] text-white font-bold text-sm cursor-pointer">
              Valider le nouveau mot de passe
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function CustomerAccountPage() {
  const { navigate } = useRouter();
  const { authChecked, customer, setCustomerSession, logoutCustomer, notify } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [profile, setProfile] = useState({
    firstName: customer?.firstName || '',
    lastName: customer?.lastName || '',
    email: customer?.email || '',
    address: customer?.address || '',
    city: customer?.city || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authChecked) return;
    if (!customer) {
      navigate('/connexion');
      return;
    }
    setProfile({
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email || '',
      address: customer.address || '',
      city: customer.city || '',
    });
    api.customer.get('/api/store/customer/orders').then((res) => setOrders(res.items || [])).catch(() => {});
  }, [authChecked, customer?.id]);

  if (!authChecked) return <div className="max-w-6xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement de votre compte...</div>;
  if (!customer) return null;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.customer.patch('/api/auth/customer/profile', profile);
      const { getCustomerToken } = await import('../lib/api.ts');
      setCustomerSession(getCustomerToken(), res.customer);
      notify('success', 'Informations mises à jour.');
    } catch (err: any) {
      notify('error', err?.message || 'Erreur de mise à jour.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Bonjour, {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-sm text-slate-500">Téléphone : {customer.phone}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logoutCustomer();
            navigate('/');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Se déconnecter</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Mes informations de livraison</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Prénom</label>
              <input
                type="text"
                value={profile.firstName}
                onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nom</label>
              <input
                type="text"
                value={profile.lastName}
                onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ville / Gouvernorat</label>
              <input
                type="text"
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Adresse complète</label>
              <textarea
                rows={2}
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-[#0F62FE] text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Historique de mes commandes</h2>
          {orders.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Vous n’avez encore passé aucune commande.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => {
                const displayStatus =
                  ord.status === 'Annulée'
                    ? 'Annulée'
                    : ord.courierStatus === 'Retour' || ord.deliveryStatus === 'Retour'
                    ? 'Retour'
                    : ord.status === 'Confirmée (par tél)'
                    ? ord.courierStatus === 'Prise par le livreur'
                      ? ord.deliveryStatus || 'En cours de livraison'
                      : ord.courierStatus || 'Confirmée (par tél)'
                    : ord.status || 'En cours';
                return (
                  <div key={ord.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-sm text-slate-900">{ord.orderNumber}</span>
                        <span className="text-xs text-slate-500 ml-3">{formatDateTime(ord.createdAt)}</span>
                      </div>
                      <StatusBadge label={displayStatus} />
                    </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    {(ord.items || []).map((it: any, idx: number) => (
                      <div key={idx} className="flex justify-between">
                        <span>{it.quantity} × {it.name}</span>
                        <span className="font-mono tabular-nums">{formatTnd(it.totalPrice)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm">
                    <span className="text-xs text-slate-500">Paiement à la livraison · {ord.city || ord.deliveryAddress}</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">{formatTnd(ord.totalAmount)}</span>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CartPage() {
  const { navigate } = useRouter();
  const { authChecked, customer, cartItems, cartTotal, refreshCart, notify } = useApp();

  useEffect(() => {
    if (!authChecked) return;
    if (!customer) {
      notify('info', 'Veuillez vous connecter pour consulter votre panier.');
      navigate('/connexion');
    } else {
      refreshCart();
    }
  }, [authChecked, customer?.id]);

  if (!authChecked) return <div className="max-w-6xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement du panier...</div>;
  if (!customer) return null;

  const updateQty = async (itemType: 'product' | 'pack', itemId: string, quantity: number) => {
    try {
      await api.customer.patch('/api/store/customer/cart', { itemType, itemId, quantity });
      await refreshCart();
    } catch (err: any) {
      notify('error', err?.message || 'Modification impossible.');
    }
  };

  const removeItem = async (itemType: 'product' | 'pack', itemId: string) => {
    await api.customer.delete(`/api/store/customer/cart/${itemType}/${itemId}`);
    await refreshCart();
  };

  const hasStockIssue = cartItems.some((it) => !it.inStock || it.availableQty < it.quantity);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Mon Panier</h1>

      {cartItems.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="text-base font-bold text-slate-800">Votre panier est vide</p>
          <Link
            to="/produits"
            className="inline-flex px-6 py-2.5 rounded-full bg-[#0F62FE] text-white text-sm font-semibold"
          >
            Découvrir nos produits
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-3">
            {cartItems.map((it) => (
              <div
                key={`${it.itemType}-${it.itemId}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4"
              >
                <div className="w-20 h-20 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 overflow-hidden p-2">
                  {it.image ? (
                    <img src={it.image} alt={it.name} referrerPolicy="no-referrer" className="max-h-full object-contain" />
                  ) : (
                    <Package className="w-8 h-8 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{it.name}</p>
                  <p className="text-xs text-slate-500 font-mono">{formatTnd(it.unitPrice)} / unité</p>
                  {(!it.inStock || it.availableQty < it.quantity) && (
                    <p className="text-xs text-red-600 font-medium mt-1">
                      Stock insuffisant (disponible : {it.availableQty})
                    </p>
                  )}
                </div>
                <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                  <button
                    type="button"
                    onClick={() => updateQty(it.itemType, it.itemId, it.quantity - 1)}
                    className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-sm font-bold tabular-nums">{it.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(it.itemType, it.itemId, it.quantity + 1)}
                    className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-right min-w-[90px]">
                  <p className="text-sm font-extrabold text-slate-900 tabular-nums">{formatTnd(it.lineTotal)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(it.itemType, it.itemId)}
                  className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="Supprimer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Récapitulatif</h2>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Sous-total</span>
              <span className="font-mono tabular-nums">{formatTnd(cartTotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Paiement</span>
              <span>À la livraison</span>
            </div>
            <div className="pt-3 border-t border-slate-100 flex justify-between text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span className="tabular-nums">{formatTnd(cartTotal)}</span>
            </div>
            <button
              type="button"
              disabled={hasStockIssue}
              onClick={() => navigate('/commander')}
              className="w-full py-3 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm cursor-pointer"
            >
              Passer la commande
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const { navigate } = useRouter();
  const { authChecked, customer, cartItems, cartTotal, refreshCart, notify } = useApp();
  const [form, setForm] = useState({
    customerName: customer ? `${customer.firstName} ${customer.lastName}` : '',
    customerPhone: customer?.phone || '',
    city: customer?.city || '',
    deliveryAddress: customer?.address || '',
    deliveryNotes: '',
  });
  const [idempotencyKey] = useState(() => `ord_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<any>(null);

  useEffect(() => {
    if (!authChecked) return;
    if (!customer) {
      navigate('/connexion');
      return;
    }
    setForm((prev) => ({
      customerName: prev.customerName || `${customer.firstName} ${customer.lastName}`,
      customerPhone: prev.customerPhone || customer.phone || '',
      city: prev.city || customer.city || '',
      deliveryAddress: prev.deliveryAddress || customer.address || '',
      deliveryNotes: prev.deliveryNotes,
    }));
  }, [authChecked, customer?.id]);

  if (!authChecked) return <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">Chargement...</div>;
  if (!customer) return null;

  if (confirmedOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Commande enregistrée !</h1>
          <p className="text-sm text-slate-600">
            Référence <span className="font-mono font-bold text-slate-900">{confirmedOrder.orderNumber}</span> · Montant total :{' '}
            <span className="font-bold text-slate-900 tabular-nums">{formatTnd(confirmedOrder.totalAmount)}</span>
          </p>
          <p className="text-xs text-slate-500">
            Notre équipe va confirmer votre commande par téléphone avant l’expédition. Paiement en espèces à la livraison.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/mon-compte" className="px-5 py-2.5 rounded-full bg-[#0F62FE] text-white text-sm font-semibold">
              Suivre ma commande
            </Link>
            <Link to="/" className="px-5 py-2.5 rounded-full border border-slate-200 text-slate-700 text-sm font-semibold">
              Retour à la boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.customer.post('/api/store/customer/orders', {
        ...form,
        source: getTrackedOrderSource(),
        idempotencyKey,
      });
      await refreshCart();
      setConfirmedOrder(res.item);
      notify('success', 'Votre commande a été enregistrée.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible de valider la commande.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Finaliser ma commande</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Coordonnées de livraison</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone *</label>
              <input
                type="tel"
                required
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ville / Gouvernorat *</label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Ex: Tunis, Ariana, Sfax, Sousse..."
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse de livraison complète *</label>
            <textarea
              rows={2}
              required
              value={form.deliveryAddress}
              onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes de livraison (optionnel)</label>
            <input
              type="text"
              value={form.deliveryNotes}
              onChange={(e) => setForm({ ...form, deliveryNotes: e.target.value })}
              placeholder="Ex: Appeler avant passage, disponibilité après 17h..."
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 flex items-center gap-3 text-xs text-slate-700">
            <ShieldCheck className="w-5 h-5 text-[#0F62FE] shrink-0" />
            <span>Mode de règlement : <strong>Paiement à la livraison</strong> partout en Tunisie.</span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Votre commande ({cartItems.length})</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto text-sm">
            {cartItems.map((it) => (
              <div key={`${it.itemType}-${it.itemId}`} className="flex justify-between gap-2">
                <span className="text-slate-700 truncate">
                  {it.quantity} × {it.name}
                </span>
                <span className="font-mono tabular-nums shrink-0">{formatTnd(it.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-between text-base font-extrabold text-slate-900">
            <span>Total à payer à la livraison</span>
            <span className="tabular-nums">{formatTnd(cartTotal)}</span>
          </div>
          <button
            type="submit"
            disabled={submitting || cartItems.length === 0}
            className="w-full py-3.5 rounded-full bg-[#0F62FE] hover:bg-blue-700 disabled:bg-slate-200 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>{submitting ? 'Confirmation...' : 'Confirmer la commande'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
