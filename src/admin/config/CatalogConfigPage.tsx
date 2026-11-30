import React, { useEffect, useState } from 'react';
import { Archive, FolderTree, Pencil, Plus, RotateCcw } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput } from '../../components/ui/ImageInput.tsx';

const PASTEL_OPTIONS = [
  { label: 'Bleu Glacier', value: '#EFF6FF' },
  { label: 'Rose Poudré', value: '#FDF2F8' },
  { label: 'Lavande', value: '#EEF2FF' },
  { label: 'Crème Ambrée', value: '#FEFCE8' },
  { label: 'Menthe Douce', value: '#ECFDF5' },
  { label: 'Pêche', value: '#FFF7ED' },
];

const AGE_MODE_LABELS: Record<string, string> = {
  optional: 'Optionnelle',
  required: 'Obligatoire',
  none: 'Non applicable',
};

export function CatalogConfigPage() {
  const { staffUser, notify } = useApp();
  const canManage =
    staffUser?.role === 'super_admin' || staffUser?.permissions?.manageTypesCategories !== false;

  const [tab, setTab] = useState<'types' | 'categories' | 'ages'>('types');
  const [showArchived, setShowArchived] = useState(false);

  const [types, setTypes] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [ageRanges, setAgeRanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Type Modal
  const [typeModal, setTypeModal] = useState<{ open: boolean; editing: any | null }>({
    open: false,
    editing: null,
  });
  const [typeForm, setTypeForm] = useState({
    name: '',
    icon: 'Package',
    pastelColor: '#EFF6FF',
    sortOrder: '0',
    isActive: true,
  });

  // Category Modal
  const [catModal, setCatModal] = useState<{ open: boolean; editing: any | null }>({
    open: false,
    editing: null,
  });
  const [catForm, setCatForm] = useState({
    name: '',
    typeId: '',
    image: '',
    pastelColor: '#EFF6FF',
    ageRangeMode: 'optional' as 'optional' | 'required' | 'none',
    isActive: true,
  });

  // Age Range Modal
  const [ageModal, setAgeModal] = useState<{ open: boolean; editing: any | null }>({
    open: false,
    editing: null,
  });
  const [ageForm, setAgeForm] = useState({
    label: '',
    minAge: '0',
    maxAge: '12',
    isActive: true,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const arch = showArchived ? 'true' : 'false';
      const [tRes, cRes, aRes] = await Promise.all([
        api.staff.get(`/api/admin/types?archived=${arch}`),
        api.staff.get(`/api/admin/categories?archived=${arch}`),
        api.staff.get(`/api/admin/age-ranges?archived=${arch}`),
      ]);
      setTypes(tRes.items || []);
      setCategories(cRes.items || []);
      setAgeRanges(aRes.items || []);
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors du chargement de la nomenclature.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [showArchived]);

  // Type Handlers
  const openTypeModal = (item?: any) => {
    if (item) {
      setTypeForm({
        name: item.name || '',
        icon: item.icon || 'Package',
        pastelColor: item.pastelColor || '#EFF6FF',
        sortOrder: String(item.sortOrder ?? 0),
        isActive: item.isActive !== false,
      });
      setTypeModal({ open: true, editing: item });
    } else {
      setTypeForm({ name: '', icon: 'Package', pastelColor: '#EFF6FF', sortOrder: '0', isActive: true });
      setTypeModal({ open: true, editing: null });
    }
  };

  const saveType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...typeForm,
        sortOrder: Number(typeForm.sortOrder) || 0,
      };
      if (typeModal.editing) {
        await api.staff.patch(`/api/admin/types/${typeModal.editing.id}`, payload);
        notify('success', 'Type mis à jour.');
      } else {
        await api.staff.post('/api/admin/types', payload);
        notify('success', 'Type créé.');
      }
      setTypeModal({ open: false, editing: null });
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la sauvegarde.');
    }
  };

  const toggleTypeArchive = async (item: any) => {
    try {
      await api.staff.patch(`/api/admin/types/${item.id}`, { isArchived: !item.isArchived });
      notify('success', item.isArchived ? 'Type restauré.' : 'Type archivé.');
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  // Category Handlers
  const openCatModal = (item?: any) => {
    if (item) {
      setCatForm({
        name: item.name || '',
        typeId: item.typeId?._id || item.typeId || '',
        image: item.image || '',
        pastelColor: item.pastelColor || '#EFF6FF',
        ageRangeMode: item.ageRangeMode || 'optional',
        isActive: item.isActive !== false,
      });
      setCatModal({ open: true, editing: item });
    } else {
      setCatForm({
        name: '',
        typeId: types[0]?.id || '',
        image: '',
        pastelColor: '#EFF6FF',
        ageRangeMode: 'optional',
        isActive: true,
      });
      setCatModal({ open: true, editing: null });
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (catModal.editing) {
        await api.staff.patch(`/api/admin/categories/${catModal.editing.id}`, catForm);
        notify('success', 'Catégorie mise à jour.');
      } else {
        await api.staff.post('/api/admin/categories', catForm);
        notify('success', 'Catégorie créée.');
      }
      setCatModal({ open: false, editing: null });
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la sauvegarde.');
    }
  };

  const toggleCatArchive = async (item: any) => {
    try {
      await api.staff.patch(`/api/admin/categories/${item.id}`, { isArchived: !item.isArchived });
      notify('success', item.isArchived ? 'Catégorie restaurée.' : 'Catégorie archivée.');
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  // Age Range Handlers
  const openAgeModal = (item?: any) => {
    if (item) {
      setAgeForm({
        label: item.label || '',
        minAge: String(item.minAge ?? 0),
        maxAge: String(item.maxAge ?? 99),
        isActive: item.isActive !== false,
      });
      setAgeModal({ open: true, editing: item });
    } else {
      setAgeForm({ label: '', minAge: '0', maxAge: '12', isActive: true });
      setAgeModal({ open: true, editing: null });
    }
  };

  const saveAgeRange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        label: ageForm.label,
        minAge: Number(ageForm.minAge) || 0,
        maxAge: Number(ageForm.maxAge) || 99,
        isActive: ageForm.isActive,
      };
      if (ageModal.editing) {
        await api.staff.patch(`/api/admin/age-ranges/${ageModal.editing.id}`, payload);
        notify('success', 'Tranche d’âge mise à jour.');
      } else {
        await api.staff.post('/api/admin/age-ranges', payload);
        notify('success', 'Tranche d’âge créée.');
      }
      setAgeModal({ open: false, editing: null });
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la sauvegarde.');
    }
  };

  const toggleAgeArchive = async (item: any) => {
    try {
      await api.staff.patch(`/api/admin/age-ranges/${item.id}`, { isArchived: !item.isArchived });
      notify('success', item.isArchived ? 'Tranche d’âge restaurée.' : 'Tranche d’âge archivée.');
      loadAll();
    } catch (err: any) {
      notify('error', err?.message || 'Action impossible.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Types, Catégories & Tranches d’âge</h1>
          <p className="text-sm text-slate-500">
            Structure dynamique du catalogue MultiShop utilisée pour les Future Products, Produits et Boutique.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              showArchived
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showArchived ? 'Voir les éléments actifs' : 'Voir les archives'}
          </button>
          {canManage && !showArchived && (
            <button
              type="button"
              onClick={() => {
                if (tab === 'types') openTypeModal();
                else if (tab === 'categories') openCatModal();
                else openAgeModal();
              }}
              className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-[#0B4FD4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {tab === 'types'
                  ? 'Nouveau type'
                  : tab === 'categories'
                  ? 'Nouvelle catégorie'
                  : 'Nouvelle tranche d’âge'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'types', label: `Types (${types.length})` },
          { id: 'categories', label: `Catégories (${categories.length})` },
          { id: 'ages', label: `Tranches d’âge (${ageRanges.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#0F62FE] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Chargement...
        </div>
      ) : tab === 'types' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Couleur</th>
                <th className="py-3 px-3">Nom du Type</th>
                <th className="py-3 px-3">Slug</th>
                <th className="py-3 px-3 text-center">Ordre</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {types.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <FolderTree className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Aucun type trouvé. Créez votre premier type (ex : Électronique, Jouets, Maison...).
                  </td>
                </tr>
              ) : (
                types.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span
                        className="inline-block w-7 h-7 rounded-lg border border-slate-200"
                        style={{ backgroundColor: t.pastelColor || '#EFF6FF' }}
                      />
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">{t.name}</td>
                    <td className="py-3 px-3 font-mono text-slate-500">{t.slug}</td>
                    <td className="py-3 px-3 text-center font-mono">{t.sortOrder ?? 0}</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={t.isActive ? 'Actif' : 'Inactif'} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openTypeModal(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Modifier</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleTypeArchive(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            {t.isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                            <span>{t.isArchived ? 'Restaurer' : 'Archiver'}</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'categories' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Catégorie</th>
                <th className="py-3 px-3">Type parent</th>
                <th className="py-3 px-3">Tranche d’âge</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    Aucune catégorie enregistrée.
                  </td>
                </tr>
              ) : (
                categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-xl border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: c.pastelColor || '#EFF6FF' }}
                        >
                          {c.image ? (
                            <img src={c.image} alt={c.name} className="w-full h-full object-cover" />
                          ) : (
                            <FolderTree className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">{c.name}</p>
                          <p className="text-[11px] font-mono text-slate-400">{c.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700">
                      {c.typeId?.name || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                        {AGE_MODE_LABELS[c.ageRangeMode] || c.ageRangeMode}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge label={c.isActive ? 'Actif' : 'Inactif'} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openCatModal(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Modifier</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCatArchive(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            {c.isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                            <span>{c.isArchived ? 'Restaurer' : 'Archiver'}</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Libellé</th>
                <th className="py-3 px-3 text-center">Âge min</th>
                <th className="py-3 px-3 text-center">Âge max</th>
                <th className="py-3 px-3">Statut</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ageRanges.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    Aucune tranche d’âge définie.
                  </td>
                </tr>
              ) : (
                ageRanges.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-slate-900">{a.label}</td>
                    <td className="py-3 px-3 text-center font-mono">{a.minAge} ans</td>
                    <td className="py-3 px-3 text-center font-mono">{a.maxAge} ans</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={a.isActive ? 'Actif' : 'Inactif'} />
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openAgeModal(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Modifier</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAgeArchive(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            {a.isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                            <span>{a.isArchived ? 'Restaurer' : 'Archiver'}</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Type */}
      <Modal
        open={typeModal.open}
        onClose={() => setTypeModal({ open: false, editing: null })}
        title={typeModal.editing ? 'Modifier le type' : 'Créer un type de produit'}
      >
        <form onSubmit={saveType} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nom *</label>
            <input
              type="text"
              required
              value={typeForm.name}
              onChange={(e) => setTypeForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex : Électronique, Jouets, Maison..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Couleur pastel boutique</label>
              <select
                value={typeForm.pastelColor}
                onChange={(e) => setTypeForm((f) => ({ ...f, pastelColor: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              >
                {PASTEL_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ordre d’affichage</label>
              <input
                type="number"
                value={typeForm.sortOrder}
                onChange={(e) => setTypeForm((f) => ({ ...f, sortOrder: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={typeForm.isActive}
              onChange={(e) => setTypeForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            <span>Type actif dans la boutique et les formulaires</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTypeModal({ open: false, editing: null })}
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

      {/* Modal Catégorie */}
      <Modal
        open={catModal.open}
        onClose={() => setCatModal({ open: false, editing: null })}
        title={catModal.editing ? 'Modifier la catégorie' : 'Créer une catégorie'}
      >
        <form onSubmit={saveCategory} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nom de la catégorie *</label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex : Informatique, Jouets éducatifs..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type parent *</label>
              <select
                required
                value={catForm.typeId}
                onChange={(e) => setCatForm((f) => ({ ...f, typeId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              >
                <option value="">Sélectionner...</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gestion tranche d’âge</label>
              <select
                value={catForm.ageRangeMode}
                onChange={(e) => setCatForm((f) => ({ ...f, ageRangeMode: e.target.value as any }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              >
                <option value="optional">Optionnelle</option>
                <option value="required">Obligatoire</option>
                <option value="none">Non applicable</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Couleur pastel carte</label>
            <select
              value={catForm.pastelColor}
              onChange={(e) => setCatForm((f) => ({ ...f, pastelColor: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            >
              {PASTEL_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <ImageInput
            label="Image de la catégorie (boutique)"
            value={catForm.image}
            onChange={(url) => setCatForm((f) => ({ ...f, image: url }))}
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={catForm.isActive}
              onChange={(e) => setCatForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            <span>Catégorie active</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatModal({ open: false, editing: null })}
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

      {/* Modal Tranche d'âge */}
      <Modal
        open={ageModal.open}
        onClose={() => setAgeModal({ open: false, editing: null })}
        title={ageModal.editing ? 'Modifier la tranche d’âge' : 'Créer une tranche d’âge'}
      >
        <form onSubmit={saveAgeRange} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Libellé *</label>
            <input
              type="text"
              required
              value={ageForm.label}
              onChange={(e) => setAgeForm((f) => ({ ...f, label: e.target.value }))}
              placeholder="Ex : 3 - 6 ans, Adultes, Bébé 0 - 12 mois..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Âge minimum</label>
              <input
                type="number"
                min="0"
                value={ageForm.minAge}
                onChange={(e) => setAgeForm((f) => ({ ...f, minAge: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Âge maximum</label>
              <input
                type="number"
                min="0"
                value={ageForm.maxAge}
                onChange={(e) => setAgeForm((f) => ({ ...f, maxAge: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={ageForm.isActive}
              onChange={(e) => setAgeForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            <span>Tranche d’âge active</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAgeModal({ open: false, editing: null })}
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
