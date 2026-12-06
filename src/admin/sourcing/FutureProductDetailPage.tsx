import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, ExternalLink, History, Pencil, Plus, ShoppingCart, Sparkles } from 'lucide-react';
import { api } from '../../lib/api.ts';
import { formatDateTime, formatTnd } from '../../lib/format.ts';
import { useRouter } from '../../lib/router.tsx';
import { useApp } from '../../lib/appContext.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { StatusBadge } from '../../components/ui/StatusBadge.tsx';
import { ImageInput, MultiImageInput, MultiVideoInput } from '../../components/ui/ImageInput.tsx';

const FP_STATUSES = [
  'Nouveau',
  'À étudier',
  'Recherche de grossistes',
  'En négociation',
  'Offre disponible',
  'Achat décidé',
  'Commandé',
  'En attente de réception',
  'Converti en produit',
  'Abandonné',
];

export function FutureProductDetailPage({ fpId }: { fpId: string }) {
  const { navigate } = useRouter();
  const { staffUser, notify } = useApp();
  const isSuperAdmin = staffUser?.role === 'super_admin';

  const [fp, setFp] = useState<any>(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [ageRanges, setAgeRanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [offerModal, setOfferModal] = useState(false);
  const [editingOffer, setEditingOffer] = useState<any>(null);
  const [offerForm, setOfferForm] = useState({
    supplierId: '',
    unitPrice: '',
    minOrderQty: '1',
    desiredQty: '10',
    transportFee: '0',
    extraFees: '0',
    paymentTerms: '',
    estimatedLeadDays: '',
    status: 'Active',
    discussionCapture: '',
    notes: '',
    priceChangeNote: '',
    tierPricing: [] as Array<{ minQty: string; unitPrice: string }>,
  });
  const [paymentStatuses, setPaymentStatuses] = useState<string[]>(['Non payé', 'Partiellement payé', 'Payé']);

  const [purchaseModal, setPurchaseModal] = useState<any>(null);
  const [purchaseForm, setPurchaseForm] = useState({
    quantity: '10',
    unitPrice: '',
    extraFees: '0',
    expectedDeliveryDate: '',
    orderStatus: 'Commandé',
    paymentStatus: 'Non payé',
    notes: '',
  });

  const [convertModal, setConvertModal] = useState(false);
  const [convertForm, setConvertForm] = useState({
    name: '',
    reference: '',
    sku: '',
    description: '',
    supplierId: '',
    quantity: '1',
    receivedQuantity: '0',
    pendingQuantity: '0',
    purchasePrice: '0',
    transportFee: '0',
    extraFees: '0',
    storePrice: '',
    typeId: '',
    categoryId: '',
    ageRangeId: '',
    visibleInStore: false,
    stockMinimum: '5',
    notes: '',
  });

  const [discoverySources, setDiscoverySources] = useState<string[]>([
    'Facebook',
    'TikTok',
    'Instagram',
    'Site Web',
    'WhatsApp',
    'Grossiste',
    'Autre',
  ]);
  const [editModal, setEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    mainImage: '',
    extraImages: [] as string[],
    videos: [] as string[],
    discoverySource: 'Facebook',
    sourceUrl: '',
    sourcePublisher: '',
    priority: 'Normale',
    typeId: '',
    categoryId: '',
    ageRangeId: '',
    description: '',
    notes: '',
  });

  const loadDetail = async () => {
    setLoading(true);
    try {
      const [det, sup, t, c, a, opt] = await Promise.all([
        api.staff.get(`/api/admin/future-products/${fpId}`),
        api.staff.get('/api/admin/suppliers'),
        api.staff.get('/api/admin/types'),
        api.staff.get('/api/admin/categories'),
        api.staff.get('/api/admin/age-ranges'),
        api.staff.get('/api/admin/options'),
      ]);
      setFp(det.item);
      setOffers(det.offers || []);
      setPurchases(det.purchases || []);
      setSuppliers(sup.items || []);
      setTypes(t.items || []);
      setCategories(c.items || []);
      setAgeRanges(a.items || []);
      if (Array.isArray(opt?.paymentStatuses) && opt.paymentStatuses.length > 0) {
        setPaymentStatuses(opt.paymentStatuses);
      }
      if (Array.isArray(opt?.discoverySources) && opt.discoverySources.length > 0) {
        setDiscoverySources(opt.discoverySources);
      }
    } catch (err: any) {
      notify('error', err?.message || 'Erreur de chargement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [fpId]);

  const updateFpField = async (patch: Record<string, unknown>) => {
    try {
      await api.staff.patch(`/api/admin/future-products/${fpId}`, patch);
      notify('success', 'Future Product mis à jour.');
      loadDetail();
    } catch (err: any) {
      notify('error', err?.message || 'Mise à jour impossible.');
    }
  };

  const openNewOffer = () => {
    setEditingOffer(null);
    setOfferForm({
      supplierId: suppliers[0]?.id || '',
      unitPrice: '',
      minOrderQty: '1',
      desiredQty: '10',
      transportFee: '0',
      extraFees: '0',
      paymentTerms: '',
      estimatedLeadDays: '',
      status: 'Active',
      discussionCapture: '',
      notes: '',
      priceChangeNote: '',
      tierPricing: [],
    });
    setOfferModal(true);
  };

  const openEditOffer = (offer: any) => {
    setEditingOffer(offer);
    setOfferForm({
      supplierId: offer.supplierId?._id || offer.supplierId,
      unitPrice: String(offer.unitPrice),
      minOrderQty: String(offer.minOrderQty || 1),
      desiredQty: String(offer.desiredQty || 1),
      transportFee: String(offer.transportFee || 0),
      extraFees: String(offer.extraFees || 0),
      paymentTerms: offer.paymentTerms || '',
      estimatedLeadDays: offer.estimatedLeadDays ? String(offer.estimatedLeadDays) : '',
      status: offer.status || 'Active',
      discussionCapture: offer.discussionCapture || '',
      notes: offer.notes || '',
      priceChangeNote: '',
      tierPricing: Array.isArray(offer.tierPricing)
        ? offer.tierPricing.map((t: any) => ({ minQty: String(t.minQty), unitPrice: String(t.unitPrice) }))
        : [],
    });
    setOfferModal(true);
  };

  const submitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...offerForm,
        tierPricing: offerForm.tierPricing
          .map((t) => ({ minQty: Number(t.minQty) || 0, unitPrice: Number(t.unitPrice) || 0 }))
          .filter((t) => t.minQty >= 1 && t.unitPrice >= 0),
      };
      if (editingOffer) {
        await api.staff.patch(`/api/admin/offers/${editingOffer.id}`, payload);
        notify('success', 'Offre mise à jour (historique conservé).');
      } else {
        await api.staff.post('/api/admin/offers', {
          ...payload,
          futureProductId: fpId,
        });
        notify('success', 'Offre fournisseur ajoutée.');
      }
      setOfferModal(false);
      loadDetail();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de l’enregistrement.');
    }
  };

  const openPurchaseFromOffer = (offer: any) => {
    setPurchaseModal(offer);
    setPurchaseForm({
      quantity: String(offer.desiredQty || offer.minOrderQty || 1),
      unitPrice: String(offer.unitPrice),
      extraFees: String((offer.transportFee || 0) + (offer.extraFees || 0)),
      expectedDeliveryDate: '',
      orderStatus: 'Commandé',
      paymentStatus: 'Non payé',
      notes: '',
    });
  };

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseModal) return;
    try {
      await api.staff.post('/api/admin/purchases', {
        futureProductId: fpId,
        offerId: purchaseModal.id,
        supplierId: purchaseModal.supplierId?._id || purchaseModal.supplierId,
        ...purchaseForm,
      });
      notify('success', 'Commande fournisseur créée.');
      setPurchaseModal(null);
      loadDetail();
    } catch (err: any) {
      notify('error', err?.message || 'Erreur lors de la création de l’achat.');
    }
  };

  const openConvert = () => {
    const bestOffer = offers[0];
    const latestPo = purchases[0];
    setConvertForm({
      name: fp.name,
      reference: `PRD-${Date.now().toString(36).toUpperCase()}`,
      sku: '',
      description: fp.description || '',
      supplierId: latestPo?.supplierId?._id || bestOffer?.supplierId?._id || '',
      quantity: String(latestPo?.quantity || bestOffer?.desiredQty || 1),
      receivedQuantity: String(latestPo?.receivedQuantity || 0),
      pendingQuantity: String(Math.max(0, (latestPo?.quantity || 0) - (latestPo?.receivedQuantity || 0))),
      purchasePrice: String(latestPo?.unitPrice ?? bestOffer?.unitPrice ?? 0),
      transportFee: String(bestOffer?.transportFee ?? 0),
      extraFees: String(latestPo?.extraFees ?? bestOffer?.extraFees ?? 0),
      storePrice: bestOffer?.pricing?.forecastPrice ? String(bestOffer.pricing.forecastPrice) : '',
      typeId: fp.typeId?._id || '',
      categoryId: fp.categoryId?._id || '',
      ageRangeId: fp.ageRangeId?._id || '',
      visibleInStore: fp.storeDecision === 'Oui',
      stockMinimum: '5',
      notes: fp.notes || '',
    });
    setConvertModal(true);
  };

  const submitConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.staff.post(`/api/admin/future-products/${fpId}/convert`, convertForm);
      notify('success', 'Future Product converti en produit réel !');
      setConvertModal(false);
      navigate(`/admin/products/${res.product.id}`);
    } catch (err: any) {
      notify('error', err?.message || 'Conversion impossible.');
    }
  };

  if (loading) return <div className="py-10 text-sm text-slate-500">Chargement...</div>;
  if (!fp) return <div className="py-10 text-center text-sm text-red-600">Future Product introuvable.</div>;

  const openEditFp = () => {
    setEditForm({
      name: fp.name || '',
      mainImage: fp.mainImage || '',
      extraImages: Array.isArray(fp.extraImages) ? fp.extraImages : [],
      videos: Array.isArray(fp.videos) ? fp.videos : [],
      discoverySource: fp.discoverySource || 'Facebook',
      sourceUrl: fp.sourceUrl || '',
      sourcePublisher: fp.sourcePublisher || '',
      priority: fp.priority || 'Normale',
      typeId: fp.typeId?._id || fp.typeId || '',
      categoryId: fp.categoryId?._id || fp.categoryId || '',
      ageRangeId: fp.ageRangeId?._id || fp.ageRangeId || '',
      description: fp.description || '',
      notes: fp.notes || '',
    });
    setEditModal(true);
  };

  const submitEditFp = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateFpField({
      name: editForm.name,
      mainImage: editForm.mainImage,
      extraImages: editForm.extraImages,
      videos: editForm.videos,
      discoverySource: editForm.discoverySource,
      sourceUrl: editForm.sourceUrl,
      sourcePublisher: editForm.sourcePublisher,
      priority: editForm.priority,
      typeId: editForm.typeId || null,
      categoryId: editForm.categoryId || null,
      ageRangeId: editForm.ageRangeId || null,
      description: editForm.description,
      notes: editForm.notes,
    });
    setEditModal(false);
  };

  const filteredConvertCats = convertForm.typeId
    ? categories.filter((c) => (c.typeId?._id || c.typeId) === convertForm.typeId)
    : categories;
  const filteredEditCats = editForm.typeId
    ? categories.filter((c) => (c.typeId?._id || c.typeId) === editForm.typeId)
    : categories;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/admin/future-products')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux Future Products</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openEditFp}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Modifier la fiche</span>
          </button>
          {fp.convertedProductId ? (
            <button
              type="button"
              onClick={() => navigate(`/admin/products/${fp.convertedProductId._id || fp.convertedProductId}`)}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Voir le Produit réel lié →
            </button>
          ) : (
            <button
              type="button"
              onClick={openConvert}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Convertir en Produit réel</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNewOffer}
            className="px-4 py-2 rounded-xl bg-[#0F62FE] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter offre fournisseur</span>
          </button>
        </div>
      </div>

      {/* Main Info Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3">
          <div className="aspect-square rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden p-3">
            {fp.mainImage ? (
              <img src={fp.mainImage} alt={fp.name} referrerPolicy="no-referrer" className="max-h-full object-contain" />
            ) : (
              <Sparkles className="w-12 h-12 text-slate-300" />
            )}
          </div>
        </div>

        <div className="lg:col-span-9 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{fp.name}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>Source : <strong>{fp.discoverySource}</strong></span>
                {fp.sourcePublisher && <span>· {fp.sourcePublisher}</span>}
                {fp.sourceUrl && (
                  <a href={fp.sourceUrl} target="_blank" rel="noreferrer" className="text-[#0F62FE] inline-flex items-center gap-1 hover:underline">
                    <span>Ouvrir le lien</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={fp.status}
                onChange={(e) => updateFpField({ status: e.target.value })}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
              >
                {FP_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                value={fp.storeDecision}
                onChange={(e) => updateFpField({ storeDecision: e.target.value })}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
              >
                <option value="À décider">Boutique : À décider</option>
                <option value="Oui">Boutique : Oui</option>
                <option value="Non">Boutique : Non</option>
              </select>
            </div>
          </div>

          {fp.description && <p className="text-sm text-slate-600">{fp.description}</p>}
          {fp.notes && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
              <strong>Notes :</strong> {fp.notes}
            </div>
          )}
          {(fp.videos?.length > 0 || fp.extraImages?.length > 0) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              {(fp.videos || []).map((v: string, idx: number) => (
                <a
                  key={`vid-${idx}`}
                  href={v}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-[#0F62FE] font-semibold hover:underline"
                >
                  <span>Vidéo {idx + 1}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
              {(fp.extraImages || []).map((img: string, idx: number) => (
                <a key={`img-${idx}`} href={img} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Supplier Comparison Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Comparatif des offres fournisseurs ({offers.length})</h2>
            <p className="text-xs text-slate-500">
              Calcul automatique côté serveur du coût estimé, prix prévisionnel et prix minimum autorisé.
            </p>
          </div>
        </div>

        {offers.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Aucune offre fournisseur pour le moment. Cliquez sur « Ajouter offre fournisseur » pour comparer les grossistes.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Fournisseur</th>
                  <th className="py-2.5 px-3 text-right">Prix unit.</th>
                  <th className="py-2.5 px-3 text-right">MOQ / Qté</th>
                  <th className="py-2.5 px-3 text-right">Frais</th>
                  <th className="py-2.5 px-3 text-right">Coût estimé / u</th>
                  <th className="py-2.5 px-3 text-right">Prix prévisionnel</th>
                  <th className="py-2.5 px-3 text-right">Prix min. autorisé</th>
                  {isSuperAdmin && <th className="py-2.5 px-3 text-right">Marge / Coeff</th>}
                  <th className="py-2.5 px-3">Statut</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{o.supplierId?.name}</p>
                      <p className="text-[11px] text-slate-500">{o.paymentTerms || o.supplierId?.phone || '—'}</p>
                      {o.discussionCapture && (
                        <a
                          href={o.discussionCapture}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-[#0F62FE] hover:underline mt-0.5 mr-2"
                        >
                          Capture devis ↗
                        </a>
                      )}
                      {o.priceHistory?.length > 1 && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-blue-600 mt-0.5">
                          <History className="w-3 h-3" /> {o.priceHistory.length} révisions prix
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                      {formatTnd(o.effectiveUnitPrice ?? o.unitPrice)}
                      {o.tierPricing?.length > 0 && (
                        <span className="block text-[10px] font-sans text-[#0F62FE] font-medium">
                          {o.tierPricing.length} palier(s) qté
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{o.minOrderQty} / {o.desiredQty}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{formatTnd((o.transportFee || 0) + (o.extraFees || 0))}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {o.pricing?.estimatedCost !== undefined ? formatTnd(o.pricing.estimatedCost) : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#0F62FE] tabular-nums">
                      {formatTnd(o.pricing?.forecastPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      {formatTnd(o.pricing?.minAllowedPrice)}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="text-emerald-700 font-semibold">{formatTnd(o.pricing?.estimatedGrossMargin)}</span>
                        <span className="block text-[10px] text-slate-400">×{o.pricing?.forecastCoefficient}</span>
                      </td>
                    )}
                    <td className="py-3 px-3"><StatusBadge label={o.status} /></td>
                    <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditOffer(o)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => openPurchaseFromOffer(o)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingCart className="w-3 h-3" />
                        <span>Acheter</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Purchase Orders Linked */}
      {purchases.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Achats fournisseurs liés</h2>
          <div className="divide-y divide-slate-100 text-xs">
            {purchases.map((po) => (
              <div key={po.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-bold text-slate-900">{po.orderNumber}</span>
                  <span className="text-slate-500 ml-2">chez {po.supplierId?.name}</span>
                  <span className="text-slate-400 ml-2">({formatDateTime(po.orderDate)})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums">Reçu : {po.receivedQuantity}/{po.quantity}</span>
                  <span className="font-mono font-bold tabular-nums">{formatTnd(po.totalEstimatedCost)}</span>
                  <StatusBadge label={po.orderStatus} />
                  <StatusBadge label={po.paymentStatus} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Offer Modal */}
      <Modal
        open={offerModal}
        onClose={() => setOfferModal(false)}
        title={editingOffer ? 'Modifier l’offre fournisseur' : 'Nouvelle offre fournisseur'}
      >
        <form onSubmit={submitOffer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fournisseur *</label>
              <select
                required
                disabled={Boolean(editingOffer)}
                value={offerForm.supplierId}
                onChange={(e) => setOfferForm({ ...offerForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Sélectionner un fournisseur...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} {s.companyOrPageName ? `(${s.companyOrPageName})` : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix unitaire (DT) *</label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                value={offerForm.unitPrice}
                onChange={(e) => setOfferForm({ ...offerForm, unitPrice: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité souhaitée</label>
              <input
                type="number"
                min="1"
                value={offerForm.desiredQty}
                onChange={(e) => setOfferForm({ ...offerForm, desiredQty: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité min. (MOQ)</label>
              <input
                type="number"
                min="1"
                value={offerForm.minOrderQty}
                onChange={(e) => setOfferForm({ ...offerForm, minOrderQty: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frais de transport (DT)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={offerForm.transportFee}
                onChange={(e) => setOfferForm({ ...offerForm, transportFee: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frais supplémentaires (DT)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={offerForm.extraFees}
                onChange={(e) => setOfferForm({ ...offerForm, extraFees: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut de l’offre</label>
              <select
                value={offerForm.status}
                onChange={(e) => setOfferForm({ ...offerForm, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {['Active', 'En négociation', 'Retenue', 'Refusée', 'Expirée'].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Conditions de paiement</label>
              <input
                type="text"
                value={offerForm.paymentTerms}
                onChange={(e) => setOfferForm({ ...offerForm, paymentTerms: e.target.value })}
                placeholder="Ex: Cash à la livraison, 50% avance..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Délai estimé (jours)</label>
              <input
                type="number"
                min="0"
                value={offerForm.estimatedLeadDays}
                onChange={(e) => setOfferForm({ ...offerForm, estimatedLeadDays: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono"
              />
            </div>
            {editingOffer && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Motif de modification du prix (historique)</label>
                <input
                  type="text"
                  value={offerForm.priceChangeNote}
                  onChange={(e) => setOfferForm({ ...offerForm, priceChangeNote: e.target.value })}
                  placeholder="Ex: Négociation obtenue pour 20 unités"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            )}
          </div>
          {/* Quantity Tier Pricing (Optional) */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Paliers de prix par quantité (optionnel)</span>
              <button
                type="button"
                onClick={() =>
                  setOfferForm((f) => ({
                    ...f,
                    tierPricing: [...f.tierPricing, { minQty: '20', unitPrice: f.unitPrice || '0' }],
                  }))
                }
                className="text-[#0F62FE] font-semibold hover:underline cursor-pointer"
              >
                + Ajouter un palier
              </button>
            </div>
            {offerForm.tierPricing.map((tier, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <span className="col-span-2 text-slate-500">À partir de</span>
                <input
                  type="number"
                  min={1}
                  value={tier.minQty}
                  onChange={(e) => {
                    const next = [...offerForm.tierPricing];
                    next[idx] = { ...next[idx], minQty: e.target.value };
                    setOfferForm({ ...offerForm, tierPricing: next });
                  }}
                  className="col-span-3 px-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono"
                />
                <span className="col-span-2 text-slate-500">u. → Prix :</span>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={tier.unitPrice}
                  onChange={(e) => {
                    const next = [...offerForm.tierPricing];
                    next[idx] = { ...next[idx], unitPrice: e.target.value };
                    setOfferForm({ ...offerForm, tierPricing: next });
                  }}
                  className="col-span-4 px-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    setOfferForm((f) => ({
                      ...f,
                      tierPricing: f.tierPricing.filter((_, i) => i !== idx),
                    }))
                  }
                  className="col-span-1 text-red-500 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {editingOffer?.priceHistory?.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
              <p className="font-bold text-slate-700">Historique des prix enregistrés</p>
              {editingOffer.priceHistory.map((h: any, idx: number) => (
                <div key={idx} className="flex justify-between text-slate-600">
                  <span>{formatDateTime(h.changedAt)} · {h.changedByName} ({h.note})</span>
                  <span className="font-mono font-semibold">{formatTnd(h.unitPrice)}</span>
                </div>
              ))}
            </div>
          )}
          <ImageInput
            label="Capture discussion / devis fournisseur (optionnel)"
            value={offerForm.discussionCapture}
            onChange={(url) => setOfferForm({ ...offerForm, discussionCapture: url })}
            placeholder="Coller un lien ou téléverser une capture"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOfferModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer l’offre</button>
          </div>
        </form>
      </Modal>

      {/* Create Purchase Order Modal */}
      <Modal
        open={Boolean(purchaseModal)}
        onClose={() => setPurchaseModal(null)}
        title="Créer un achat fournisseur"
        subtitle={purchaseModal ? `Fournisseur : ${purchaseModal.supplierId?.name}` : ''}
      >
        <form onSubmit={submitPurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantité commandée *</label>
              <input type="number" min="1" required value={purchaseForm.quantity} onChange={(e) => setPurchaseForm({ ...purchaseForm, quantity: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix unitaire final (DT) *</label>
              <input type="number" step="0.001" min="0" required value={purchaseForm.unitPrice} onChange={(e) => setPurchaseForm({ ...purchaseForm, unitPrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frais supplémentaires (DT)</label>
              <input type="number" step="0.001" min="0" value={purchaseForm.extraFees} onChange={(e) => setPurchaseForm({ ...purchaseForm, extraFees: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date prévue de réception</label>
              <input type="date" value={purchaseForm.expectedDeliveryDate} onChange={(e) => setPurchaseForm({ ...purchaseForm, expectedDeliveryDate: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut commande</label>
              <select value={purchaseForm.orderStatus} onChange={(e) => setPurchaseForm({ ...purchaseForm, orderStatus: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="À confirmer">À confirmer</option>
                <option value="Commandé">Commandé</option>
                <option value="En attente">En attente</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut paiement</label>
              <select value={purchaseForm.paymentStatus} onChange={(e) => setPurchaseForm({ ...purchaseForm, paymentStatus: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                {paymentStatuses.map((ps) => (
                  <option key={ps} value={ps}>{ps}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setPurchaseModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">Valider la commande</button>
          </div>
        </form>
      </Modal>

      {/* Convert Future Product -> Real Product Modal */}
      <Modal
        open={convertModal}
        onClose={() => setConvertModal(false)}
        title="Convertir en Produit Réel"
        subtitle="Le Future Product conservera son historique complet et sera lié au produit créé sans doublon."
        size="xl"
      >
        <form onSubmit={submitConvert} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du produit *</label>
              <input type="text" required value={convertForm.name} onChange={(e) => setConvertForm({ ...convertForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Référence *</label>
              <input type="text" required value={convertForm.reference} onChange={(e) => setConvertForm({ ...convertForm, reference: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type *</label>
              <select required value={convertForm.typeId} onChange={(e) => setConvertForm({ ...convertForm, typeId: e.target.value, categoryId: '' })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner...</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catégorie *</label>
              <select required value={convertForm.categoryId} onChange={(e) => setConvertForm({ ...convertForm, categoryId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Sélectionner...</option>
                {filteredConvertCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tranche d’âge</label>
              <select value={convertForm.ageRangeId} onChange={(e) => setConvertForm({ ...convertForm, ageRangeId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Aucune / Facultatif</option>
                {ageRanges.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fournisseur principal</label>
              <select value={convertForm.supplierId} onChange={(e) => setConvertForm({ ...convertForm, supplierId: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white">
                <option value="">Aucun</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix d’achat final (DT)</label>
              <input type="number" step="0.001" min="0" value={convertForm.purchasePrice} onChange={(e) => setConvertForm({ ...convertForm, purchasePrice: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prix boutique (DT)</label>
              <input type="number" step="0.001" min="0" value={convertForm.storePrice} onChange={(e) => setConvertForm({ ...convertForm, storePrice: e.target.value })} placeholder="Auto (prévisionnel)" className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock déjà reçu</label>
              <input type="number" min="0" value={convertForm.receivedQuantity} onChange={(e) => setConvertForm({ ...convertForm, receivedQuantity: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stock en attente</label>
              <input type="number" min="0" value={convertForm.pendingQuantity} onChange={(e) => setConvertForm({ ...convertForm, pendingQuantity: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SKU (optionnel)</label>
              <input type="text" value={convertForm.sku} onChange={(e) => setConvertForm({ ...convertForm, sku: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl font-mono" />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={convertForm.visibleInStore} onChange={(e) => setConvertForm({ ...convertForm, visibleInStore: e.target.checked })} />
            <span>Rendre ce produit visible sur la boutique en ligne MultiShop</span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setConvertModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Confirmer la conversion</button>
          </div>
        </form>
      </Modal>

      {/* Edit Future Product Modal */}
      <Modal
        open={editModal}
        onClose={() => setEditModal(false)}
        title="Modifier la fiche Future Product"
        size="xl"
      >
        <form onSubmit={submitEditFp} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du produit *</label>
              <input
                type="text"
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source de découverte</label>
              <select
                value={editForm.discoverySource}
                onChange={(e) => setEditForm({ ...editForm, discoverySource: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {discoverySources.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priorité</label>
              <select
                value={editForm.priority}
                onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                {['Basse', 'Normale', 'Haute', 'Urgente'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Page / Publicateur source</label>
              <input
                type="text"
                value={editForm.sourcePublisher}
                onChange={(e) => setEditForm({ ...editForm, sourcePublisher: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lien source (URL)</label>
              <input
                type="url"
                value={editForm.sourceUrl}
                onChange={(e) => setEditForm({ ...editForm, sourceUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={editForm.typeId}
                onChange={(e) => setEditForm({ ...editForm, typeId: e.target.value, categoryId: '' })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Non défini</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catégorie</label>
              <select
                value={editForm.categoryId}
                onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Non définie</option>
                {filteredEditCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tranche d’âge</label>
              <select
                value={editForm.ageRangeId}
                onChange={(e) => setEditForm({ ...editForm, ageRangeId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Aucune</option>
                {ageRanges.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <ImageInput
                label="Image principale"
                value={editForm.mainImage}
                onChange={(url) => setEditForm({ ...editForm, mainImage: url })}
              />
            </div>
            <div className="sm:col-span-2">
              <MultiImageInput
                label="Images supplémentaires (importer ou URL)"
                values={editForm.extraImages}
                onChange={(urls) => setEditForm({ ...editForm, extraImages: urls })}
              />
            </div>
            <div className="sm:col-span-2">
              <MultiVideoInput
                label="Vidéos / Reels (importer MP4/WebM ou ajouter URL)"
                values={editForm.videos}
                onChange={(urls) => setEditForm({ ...editForm, videos: urls })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes internes</label>
              <textarea
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setEditModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Annuler</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F62FE] text-white text-xs font-semibold">Enregistrer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
