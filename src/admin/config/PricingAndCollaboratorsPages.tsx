import React, { useEffect, useState } from 'react';
import { BadgePercent, Calculator, Lock, Plus, Save, ShieldAlert, Trash2, UserCheck, UserCog, UserX } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDate, formatTnd } from '../../lib/format.ts';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';

export function PricingConfigPage() {
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [types, setTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [config, setConfig] = useState({
    globalCoefficient: 1.45,
    minPriceCoefficient: 1.2,
    defaultTransportFee: 0,
    defaultExtraChargePercent: 0,
    packForecastCoefficient: 1.4,
    packMinPriceCoefficient: 1.18,
    typeRules: [] as Array<{
      typeId: string;
      forecastCoefficient: number;
      minPriceCoefficient: number;
      extraChargePercent: number;
    }>,
  });

  // Live Pricing Simulator
  const [simInput, setSimInput] = useState({
    unitPrice: '50',
    quantity: '10',
    transportFee: '30',
    extraFees: '0',
    typeId: '',
  });
  const [simResult, setSimResult] = useState<any>(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    Promise.all([
      api.staff.get('/api/admin/pricing-config'),
      api.staff.get('/api/admin/types'),
    ])
      .then(([pRes, tRes]) => {
        if (pRes.config) {
          setConfig({
            globalCoefficient: pRes.config.globalCoefficient ?? 1.45,
            minPriceCoefficient: pRes.config.minPriceCoefficient ?? 1.2,
            defaultTransportFee: pRes.config.defaultTransportFee ?? 0,
            defaultExtraChargePercent: pRes.config.defaultExtraChargePercent ?? 0,
            packForecastCoefficient: pRes.config.packForecastCoefficient ?? 1.4,
            packMinPriceCoefficient: pRes.config.packMinPriceCoefficient ?? 1.18,
            typeRules: (pRes.config.typeRules || []).map((r: any) => ({
              typeId: String(r.typeId),
              forecastCoefficient: r.forecastCoefficient,
              minPriceCoefficient: r.minPriceCoefficient,
              extraChargePercent: r.extraChargePercent || 0,
            })),
          });
        }
        setTypes(tRes.items || []);
      })
      .catch((err) => notify('error', err?.message || 'Accès refusé.'))
      .finally(() => setLoading(false));
  }, [isSuperAdmin]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Accès réservé au Super Admin</h2>
        <p className="text-sm text-slate-500 mt-1">
          Les coefficients, formules et règles de pricing sont confidentiels.
        </p>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.staff.put('/api/admin/pricing-config', config);
      notify('success', 'Règles de pricing confidentielles enregistrées.');
    } catch (err: any) {
      notify('error', err?.message || 'Impossible de sauvegarder.');
    } finally {
      setSaving(false);
    }
  };

  const addTypeRule = () => {
    const unused = types.find((t) => !config.typeRules.some((r) => r.typeId === t.id));
    if (!unused) {
      notify('info', 'Tous les types actifs ont déjà une règle spécifique.');
      return;
    }
    setConfig((c) => ({
      ...c,
      typeRules: [
        ...c.typeRules,
        {
          typeId: unused.id,
          forecastCoefficient: c.globalCoefficient,
          minPriceCoefficient: c.minPriceCoefficient,
          extraChargePercent: c.defaultExtraChargePercent,
        },
      ],
    }));
  };

  const runSimulation = async () => {
    try {
      const res = await api.staff.post('/api/admin/pricing/preview', {
        unitPrice: Number(simInput.unitPrice) || 0,
        quantity: Number(simInput.quantity) || 1,
        transportFee: simInput.transportFee === '' ? undefined : Number(simInput.transportFee),
        extraFees: Number(simInput.extraFees) || 0,
        typeId: simInput.typeId || undefined,
      });
      setSimResult(res.pricing);
    } catch (err: any) {
      notify('error', err?.message || 'Erreur de simulation.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>Confidentiel Super Admin uniquement</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Règles de Pricing & Coefficients</h1>
          <p className="text-sm text-slate-500">
            Ces coefficients s’appliquent exclusivement côté serveur. Les collaborateurs voient uniquement le prix minimum autorisé calculé.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Chargement des règles de pricing...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form onSubmit={handleSave} className="xl:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <BadgePercent className="w-5 h-5 text-[#0F62FE]" />
                <h2 className="font-bold text-slate-900">Paramètres généraux (Produits & Packs)</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coefficient global de vente prévisionnel
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={config.globalCoefficient}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, globalCoefficient: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coefficient de prix minimum autorisé
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={config.minPriceCoefficient}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, minPriceCoefficient: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Frais de transport par défaut (DT)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={config.defaultTransportFee}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, defaultTransportFee: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Frais supplémentaires par défaut (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.defaultExtraChargePercent}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        defaultExtraChargePercent: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coefficient prévisionnel Packs
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={config.packForecastCoefficient}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        packForecastCoefficient: Number(e.target.value) || 1,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coefficient prix min. Packs
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={config.packMinPriceCoefficient}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        packMinPriceCoefficient: Number(e.target.value) || 1,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">Règles spécifiques par Type de produit</h2>
                  <p className="text-xs text-slate-500">
                    Remplace les coefficients globaux pour un type donné (ex : Électronique vs Jouets).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addTypeRule}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une règle</span>
                </button>
              </div>

              {config.typeRules.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  Aucune règle spécifique définie — les coefficients globaux s’appliquent à tous les types.
                </p>
              ) : (
                <div className="space-y-3">
                  {config.typeRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs"
                    >
                      <div className="sm:col-span-4">
                        <label className="block font-semibold text-slate-600 mb-1">Type</label>
                        <select
                          value={rule.typeId}
                          onChange={(e) => {
                            const next = [...config.typeRules];
                            next[idx] = { ...next[idx], typeId: e.target.value };
                            setConfig((c) => ({ ...c, typeRules: next }));
                          }}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                        >
                          {types.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-600 mb-1">Coeff. vente</label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={rule.forecastCoefficient}
                          onChange={(e) => {
                            const next = [...config.typeRules];
                            next[idx] = { ...next[idx], forecastCoefficient: Number(e.target.value) || 1 };
                            setConfig((c) => ({ ...c, typeRules: next }));
                          }}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-600 mb-1">Coeff. min</label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={rule.minPriceCoefficient}
                          onChange={(e) => {
                            const next = [...config.typeRules];
                            next[idx] = { ...next[idx], minPriceCoefficient: Number(e.target.value) || 1 };
                            setConfig((c) => ({ ...c, typeRules: next }));
                          }}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-mono"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block font-semibold text-slate-600 mb-1">Frais supp. (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={rule.extraChargePercent}
                          onChange={(e) => {
                            const next = [...config.typeRules];
                            next[idx] = { ...next[idx], extraChargePercent: Number(e.target.value) || 0 };
                            setConfig((c) => ({ ...c, typeRules: next }));
                          }}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-mono"
                        />
                      </div>
                      <div className="sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((c) => ({
                              ...c,
                              typeRules: c.typeRules.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Supprimer cette règle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Enregistrement...' : 'Sauvegarder les règles de pricing'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Live Simulator */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#0F62FE]" />
              <h2 className="font-bold text-slate-900">Simulateur de calcul</h2>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prix d’achat unitaire (DT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={simInput.unitPrice}
                  onChange={(e) => setSimInput((s) => ({ ...s, unitPrice: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantité lot</label>
                  <input
                    type="number"
                    min="1"
                    value={simInput.quantity}
                    onChange={(e) => setSimInput((s) => ({ ...s, quantity: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Transport lot (DT)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={simInput.transportFee}
                    onChange={(e) => setSimInput((s) => ({ ...s, transportFee: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Type de produit</label>
                <select
                  value={simInput.typeId}
                  onChange={(e) => setSimInput((s) => ({ ...s, typeId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  <option value="">Règle globale par défaut</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={runSimulation}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Simuler le calcul serveur
              </button>
            </div>

            {simResult && (
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Coût de revient unitaire :</span>
                  <span className="font-mono font-bold text-slate-900">{formatTnd(simResult.estimatedCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Prix prévisionnel conseillé :</span>
                  <span className="font-mono font-bold text-[#0F62FE]">{formatTnd(simResult.forecastPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Prix minimum autorisé :</span>
                  <span className="font-mono font-bold text-emerald-700">{formatTnd(simResult.minAllowedPrice)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-600">Marge brute estimée :</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatTnd(simResult.estimatedGrossMargin)} ({simResult.estimatedMarginPercent}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function CollaboratorsPage() {
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    notes: '',
    isActive: true,
    permissions: {
      viewCost: true,
      manageTypesCategories: true,
      approveOrders: true,
    },
  });

  const load = () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    api.staff
      .get('/api/auth/staff/collaborators')
      .then((res) => setCollaborators(res.collaborators || []))
      .catch((err) => notify('error', err?.message || 'Accès refusé.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [isSuperAdmin]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Accès réservé au Super Admin</h2>
        <p className="text-sm text-slate-500 mt-1">
          Seul le Super Admin peut créer, modifier ou désactiver des comptes collaborateurs.
        </p>
      </div>
    );
  }

  const openModal = (collab?: any) => {
    if (collab) {
      setEditing(collab);
      setForm({
        name: collab.name || '',
        email: collab.email || '',
        phone: collab.phone || '',
        password: '',
        notes: collab.notes || '',
        isActive: collab.isActive !== false,
        permissions: {
          viewCost: collab.permissions?.viewCost !== false,
          manageTypesCategories: collab.permissions?.manageTypesCategories !== false,
          approveOrders: collab.permissions?.approveOrders !== false,
        },
      });
    } else {
      setEditing(null);
      setForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        notes: '',
        isActive: true,
        permissions: { viewCost: true, manageTypesCategories: true, approveOrders: true },
      });
    }
    setModalOpen(true);
  };

  const saveCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        const payload: any = {
          name: form.name,
          email: form.email,
          phone: form.phone,
          notes: form.notes,
          isActive: form.isActive,
          permissions: form.permissions,
        };
        if (form.password.trim().length >= 6) {
          payload.newPassword = form.password.trim();
        }
        await api.staff.patch(`/api/auth/staff/collaborators/${editing.id}`, payload);
        notify('success', 'Collaborateur mis à jour.');
      } else {
        await api.staff.post('/api/auth/staff/collaborators', form);
        notify('success', 'Collaborateur créé avec succès.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la sauvegarde.');
    }
  };

  const toggleActive = async (collab: any) => {
    try {
      await api.staff.patch(`/api/auth/staff/collaborators/${collab.id}`, {
        isActive: !collab.isActive,
      });
      notify('success', collab.isActive ? 'Compte collaborateur désactivé.' : 'Compte collaborateur réactivé.');
      load();
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Gestion des Collaborateurs</h1>
          <p className="text-sm text-slate-500">
            Ajoutez vos collaborateurs, gérez leurs accès opérationnels et suivez leur statut.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter un collaborateur</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Collaborateur</th>
                <th className="py-3 px-3">Téléphone</th>
                <th className="py-3 px-3">Rôle</th>
                <th className="py-3 px-3">Permissions opérationnelles</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-3">Créé le</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Chargement...
                  </td>
                </tr>
              ) : collaborators.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <UserCog className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucun collaborateur créé.
                  </td>
                </tr>
              ) : (
                collaborators.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{c.name}</p>
                      <p className="text-[11px] text-slate-500">{c.email}</p>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700">{c.phone || '—'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={c.role === 'super_admin' ? 'Super Admin' : 'Collaborateur'} />
                    </td>
                    <td className="py-3 px-3">
                      {c.role === 'super_admin' ? (
                        <span className="text-[11px] font-semibold text-indigo-700">Accès complet</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {c.permissions?.viewCost && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">Voir coûts</span>
                          )}
                          {c.permissions?.manageTypesCategories && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">Types/Cat.</span>
                          )}
                          {c.permissions?.approveOrders && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">Commandes</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge label={c.isActive ? 'Actif' : 'Désactivé'} />
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">{formatDate(c.createdAt)}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openModal(c)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                      >
                        Modifier
                      </button>
                      {c.role !== 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => toggleActive(c)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium cursor-pointer ${
                            c.isActive
                              ? 'border-red-200 text-red-600 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {c.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                          <span>{c.isActive ? 'Désactiver' : 'Réactiver'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifier : ${editing.name}` : 'Ajouter un collaborateur'}
      >
        <form onSubmit={saveCollaborator} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email professionnel *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editing ? 'Nouveau mot de passe (laisser vide pour conserver)' : 'Mot de passe * (6 car. min.)'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing ? undefined : 6}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          {(!editing || editing.role !== 'super_admin') && (
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2 text-xs">
              <p className="font-bold text-slate-800">Permissions opérationnelles</p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.permissions.viewCost}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      permissions: { ...f.permissions, viewCost: e.target.checked },
                    }))
                  }
                />
                <span>Peut consulter le coût estimé (hors coefficients secrets)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.permissions.manageTypesCategories}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      permissions: { ...f.permissions, manageTypesCategories: e.target.checked },
                    }))
                  }
                />
                <span>Peut gérer les Types et Catégories</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.permissions.approveOrders}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      permissions: { ...f.permissions, approveOrders: e.target.checked },
                    }))
                  }
                />
                <span>Peut traiter les commandes boutique</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes internes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold cursor-pointer"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
