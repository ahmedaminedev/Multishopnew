import { Router } from 'express';
import {
  FutureProduct,
  Product,
  PurchaseOrder,
  Supplier,
  SupplierOffer,
  User,
  Category,
} from '../models.ts';
import {
  type AuthenticatedRequest,
  createStaffMiddleware,
  escapeRegex,
  isValidObjectId,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  sanitizeInput,
  sanitizeMediaUrl,
} from '../security.ts';
import {
  calculateProductPricing,
  filterPricingForStaff,
  getOrCreateStoreSettings,
  roundTnd,
} from '../pricing.ts';
import { logActivity } from '../services/activityService.ts';
import { adjustProductStock } from '../services/stockService.ts';

const router = Router();
const requireStaff = createStaffMiddleware(User);
router.use(requireStaff);

// ================= FUTURE PRODUCTS =================

router.get('/future-products', async (req: AuthenticatedRequest, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '');
    const source = String(req.query.source || '');
    const priority = String(req.query.priority || '');
    const typeId = String(req.query.typeId || '');
    const categoryId = String(req.query.categoryId || '');
    const storeDecision = String(req.query.storeDecision || '');
    const supplierId = String(req.query.supplierId || '');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');
    const includeArchived = req.query.archived === 'true';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const filter: any = { isArchived: includeArchived };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { sourcePublisher: rx }, { notes: rx }, { description: rx }];
    }
    if (status) filter.status = status;
    if (source) filter.discoverySource = source;
    if (priority) filter.priority = priority;
    if (isValidObjectId(typeId)) filter.typeId = typeId;
    if (isValidObjectId(categoryId)) filter.categoryId = categoryId;
    if (storeDecision) filter.storeDecision = storeDecision;
    if (dateFrom || dateTo) {
      filter.discoveryDate = {};
      if (dateFrom) filter.discoveryDate.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.discoveryDate.$lte = end;
      }
    }

    if (isValidObjectId(supplierId)) {
      const offerFpIds = await SupplierOffer.distinct('futureProductId', { supplierId });
      filter._id = { $in: offerFpIds };
    }

    const total = await FutureProduct.countDocuments(filter);
    const sortObj: any = {};
    sortObj[['name', 'discoveryDate', 'priority', 'status', 'createdAt'].includes(sortBy) ? sortBy : 'createdAt'] = sortDir;

    const items = await FutureProduct.find(filter)
      .populate('typeId', 'name')
      .populate('categoryId', 'name')
      .populate('ageRangeId', 'label')
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const fpIds = items.map((i: any) => i._id);
    const offers = await SupplierOffer.find({ futureProductId: { $in: fpIds } })
      .populate('supplierId', 'name companyOrPageName status')
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    const enriched = await Promise.all(
      items.map(async (fp: any) => {
        const fpOffers = offers.filter((o: any) => String(o.futureProductId) === String(fp._id));
        const activeOffers = fpOffers.filter((o: any) => o.status !== 'Refusée' && o.status !== 'Expirée');
        const bestOffer =
          activeOffers.sort((a: any, b: any) => a.unitPrice - b.unitPrice)[0] || fpOffers[0] || null;

        let pricingPreview: any = null;
        if (bestOffer) {
          const qty = bestOffer.desiredQty || bestOffer.minOrderQty || 1;
          const tiers = Array.isArray(bestOffer.tierPricing)
            ? [...bestOffer.tierPricing].filter((t: any) => Number(t.minQty) <= qty).sort((a: any, b: any) => Number(b.minQty) - Number(a.minQty))
            : [];
          const effectiveUnitPrice = tiers.length > 0 ? Number(tiers[0].unitPrice) : bestOffer.unitPrice;
          const calc = await calculateProductPricing({
            unitPrice: effectiveUnitPrice,
            quantity: qty,
            transportFee: bestOffer.transportFee,
            extraFees: bestOffer.extraFees,
            typeId: fp.typeId?._id ? String(fp.typeId._id) : null,
          });
          pricingPreview = filterPricingForStaff(calc, req.staffUser!.role, canViewCost);
        }

        return {
          ...fp,
          id: String(fp._id),
          offersCount: fpOffers.length,
          bestOfferUnitPrice:
            req.staffUser!.role === 'super_admin' || canViewCost ? bestOffer?.unitPrice ?? null : null,
          pricingPreview,
        };
      })
    );

    res.json({
      items: enriched,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors du chargement des Future Products.' });
  }
});

router.post('/future-products', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Le nom du produit est obligatoire.' });
    }

    const doc = await FutureProduct.create({
      name,
      mainImage: sanitizeImageUrl(body.mainImage),
      extraImages: Array.isArray(body.extraImages)
        ? body.extraImages.map(sanitizeImageUrl).filter(Boolean)
        : [],
      videos: Array.isArray(body.videos)
        ? body.videos.map(sanitizeMediaUrl).filter(Boolean)
        : [],
      description: String(body.description || ''),
      discoverySource: body.discoverySource || 'Facebook',
      customSourceLabel: String(body.customSourceLabel || ''),
      sourceUrl: sanitizeExternalUrl(body.sourceUrl),
      sourcePublisher: String(body.sourcePublisher || ''),
      discoveryDate: body.discoveryDate ? new Date(body.discoveryDate) : new Date(),
      notes: String(body.notes || ''),
      priority: body.priority || 'Normale',
      status: body.status || 'Nouveau',
      typeId: isValidObjectId(body.typeId) ? body.typeId : null,
      categoryId: isValidObjectId(body.categoryId) ? body.categoryId : null,
      ageRangeId: isValidObjectId(body.ageRangeId) ? body.ageRangeId : null,
      storeDecision: body.storeDecision || 'À décider',
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un Future Product',
      entityType: 'FutureProduct',
      entityId: String(doc._id),
      entityLabel: doc.name,
      details: `Source: ${doc.discoverySource}`,
    });

    res.status(201).json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du Future Product.' });
  }
});

router.get('/future-products/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const fp = await FutureProduct.findById(req.params.id)
      .populate('typeId', 'name')
      .populate('categoryId', 'name ageRangeMode')
      .populate('ageRangeId', 'label')
      .populate('convertedProductId', 'name reference storePrice stockAvailable')
      .lean();
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    const offers = await SupplierOffer.find({ futureProductId: fp._id })
      .populate('supplierId', 'name companyOrPageName phone whatsapp status')
      .sort({ unitPrice: 1 })
      .lean();

    const purchases = await PurchaseOrder.find({ futureProductId: fp._id })
      .populate('supplierId', 'name companyOrPageName')
      .sort({ createdAt: -1 })
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    const enrichedOffers = await Promise.all(
      offers.map(async (offer: any) => {
        const qty = offer.desiredQty || offer.minOrderQty || 1;
        const matchedTiers = Array.isArray(offer.tierPricing)
          ? [...offer.tierPricing]
              .filter((t: any) => Number(t.minQty) <= qty)
              .sort((a: any, b: any) => Number(b.minQty) - Number(a.minQty))
          : [];
        const effectiveUnitPrice =
          matchedTiers.length > 0 ? Number(matchedTiers[0].unitPrice) : offer.unitPrice;
        const calc = await calculateProductPricing({
          unitPrice: effectiveUnitPrice,
          quantity: qty,
          transportFee: offer.transportFee,
          extraFees: offer.extraFees,
          typeId: fp.typeId?._id ? String(fp.typeId._id) : null,
        });
        return {
          ...offer,
          id: String(offer._id),
          effectiveUnitPrice,
          totalEstimatedOrderCost: roundTnd(
            effectiveUnitPrice * qty +
              (offer.transportFee || 0) +
              (offer.extraFees || 0)
          ),
          pricing: filterPricingForStaff(calc, req.staffUser!.role, canViewCost),
        };
      })
    );

    res.json({
      item: { ...fp, id: String(fp._id) },
      offers: enrichedOffers,
      purchases: purchases.map((p: any) => ({ ...p, id: String(p._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du détail.' });
  }
});

router.patch('/future-products/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const fp = await FutureProduct.findById(req.params.id);
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    const body = sanitizeInput(req.body || {});
    const oldStatus = fp.status;

    if (body.name !== undefined) fp.name = String(body.name).trim();
    if (body.mainImage !== undefined) fp.mainImage = sanitizeImageUrl(body.mainImage);
    if (Array.isArray(body.extraImages)) fp.extraImages = body.extraImages.map(sanitizeImageUrl).filter(Boolean);
    if (Array.isArray(body.videos)) fp.videos = body.videos.map(sanitizeMediaUrl).filter(Boolean);
    if (body.description !== undefined) fp.description = String(body.description);
    if (body.discoverySource !== undefined) fp.discoverySource = body.discoverySource;
    if (body.customSourceLabel !== undefined) fp.customSourceLabel = String(body.customSourceLabel);
    if (body.sourceUrl !== undefined) fp.sourceUrl = sanitizeExternalUrl(body.sourceUrl);
    if (body.sourcePublisher !== undefined) fp.sourcePublisher = String(body.sourcePublisher);
    if (body.discoveryDate !== undefined) fp.discoveryDate = new Date(body.discoveryDate);
    if (body.notes !== undefined) fp.notes = String(body.notes);
    if (body.priority !== undefined) fp.priority = body.priority;
    if (body.status !== undefined) fp.status = body.status;
    if (body.typeId !== undefined) fp.typeId = isValidObjectId(body.typeId) ? body.typeId : null;
    if (body.categoryId !== undefined) fp.categoryId = isValidObjectId(body.categoryId) ? body.categoryId : null;
    if (body.ageRangeId !== undefined) fp.ageRangeId = isValidObjectId(body.ageRangeId) ? body.ageRangeId : null;
    if (body.storeDecision !== undefined) fp.storeDecision = body.storeDecision;
    fp.updatedBy = req.staffUser!.id as any;

    await fp.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification d’un Future Product',
      entityType: 'FutureProduct',
      entityId: String(fp._id),
      entityLabel: fp.name,
      oldValue: { status: oldStatus },
      newValue: { status: fp.status },
    });

    res.json({ item: { ...fp.toObject(), id: String(fp._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

router.post('/future-products/:id/archive', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const fp = await FutureProduct.findById(req.params.id);
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    fp.isArchived = req.body?.archive !== false;
    fp.updatedBy = req.staffUser!.id as any;
    await fp.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: fp.isArchived ? 'Archivage d’un Future Product' : 'Restauration d’un Future Product',
      entityType: 'FutureProduct',
      entityId: String(fp._id),
      entityLabel: fp.name,
    });

    res.json({ item: { ...fp.toObject(), id: String(fp._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’archivage.' });
  }
});

// Convert Future Product -> Real Product (with duplicate & double-conversion guard)
router.post('/future-products/:id/convert', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const fp = await FutureProduct.findById(req.params.id);
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    if (fp.convertedProductId) {
      return res.status(409).json({
        error: 'Ce Future Product a déjà été converti en produit réel.',
        productId: String(fp.convertedProductId),
      });
    }

    const existingLinked = await Product.findOne({ futureProductId: fp._id }).lean();
    if (existingLinked) {
      return res.status(409).json({
        error: 'Un produit réel est déjà lié à ce Future Product.',
        productId: String(existingLinked._id),
      });
    }

    const body = sanitizeInput(req.body || {});
    const name = String(body.name || fp.name).trim();
    const reference = String(body.reference || '').trim() || `REF-${Date.now().toString(36).toUpperCase()}`;
    const typeId = body.typeId || (fp.typeId ? String(fp.typeId) : '');
    const categoryId = body.categoryId || (fp.categoryId ? String(fp.categoryId) : '');
    const ageRangeId = body.ageRangeId || (fp.ageRangeId ? String(fp.ageRangeId) : '');

    if (!isValidObjectId(typeId) || !isValidObjectId(categoryId)) {
      return res.status(400).json({ error: 'Veuillez sélectionner un Type et une Catégorie valides.' });
    }

    const category = await Category.findById(categoryId).lean();
    if (!category) return res.status(400).json({ error: 'Catégorie introuvable.' });
    if (category.ageRangeMode === 'required' && !isValidObjectId(ageRangeId)) {
      return res.status(400).json({ error: 'Une tranche d’âge est obligatoire pour cette catégorie.' });
    }

    const dupRef = await Product.findOne({ reference }).lean();
    if (dupRef) {
      return res.status(409).json({ error: `La référence "${reference}" existe déjà.` });
    }

    const qty = Math.max(1, Number(body.quantity) || 1);
    const purchasePrice = Math.max(0, Number(body.purchasePrice) || 0);
    const extraFees = Math.max(0, Number(body.extraFees) || 0);
    const transportFee = Math.max(0, Number(body.transportFee) || 0);

    const calc = await calculateProductPricing({
      unitPrice: purchasePrice,
      quantity: qty,
      transportFee,
      extraFees,
      typeId,
    });

    const storePrice =
      body.storePrice !== undefined && Number(body.storePrice) > 0
        ? roundTnd(Number(body.storePrice))
        : calc.forecastPrice;

    const initialReceivedQty = Math.max(0, Number(body.receivedQuantity ?? body.stockAvailable) || 0);
    const pendingQty = Math.max(0, Number(body.pendingQuantity) || 0);

    const images: string[] = [];
    if (body.mainImage) images.push(sanitizeImageUrl(body.mainImage));
    else if (fp.mainImage) images.push(fp.mainImage);
    if (Array.isArray(fp.extraImages)) {
      for (const img of fp.extraImages) {
        const clean = sanitizeImageUrl(img);
        if (clean && !images.includes(clean)) images.push(clean);
      }
    }
    if (Array.isArray(body.images)) {
      for (const img of body.images) {
        const clean = sanitizeImageUrl(img);
        if (clean && !images.includes(clean)) images.push(clean);
      }
    }

    const videoUrl = sanitizeMediaUrl(body.videoUrl || (Array.isArray(fp.videos) ? fp.videos[0] : ''));

    const product = await Product.create({
      name,
      reference,
      sku: String(body.sku || ''),
      images,
      shortDescription: String(body.shortDescription || ''),
      description: String(body.description ?? fp.description ?? ''),
      posterImage: sanitizeImageUrl(body.posterImage),
      videoUrl,
      typeId,
      categoryId,
      ageRangeId: isValidObjectId(ageRangeId) ? ageRangeId : null,
      futureProductId: fp._id,
      mainSupplierId: isValidObjectId(body.supplierId) ? body.supplierId : null,
      purchasePrice: calc.purchasePrice,
      transportFeePerUnit: calc.transportFeePerUnit,
      extraFeePerUnit: calc.extraFeePerUnit,
      estimatedCost: calc.estimatedCost,
      forecastPrice: calc.forecastPrice,
      minAllowedPrice: calc.minAllowedPrice,
      storePrice,
      stockAvailable: 0,
      stockReserved: 0,
      stockPending: pendingQty,
      stockMinimum:
        body.stockMinimum !== undefined && body.stockMinimum !== ''
          ? Math.max(0, Number(body.stockMinimum) || 0)
          : 5,
      visibleInStore: Boolean(body.visibleInStore),
      status: 'Actif',
      notes: String(body.notes ?? fp.notes ?? ''),
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    if (initialReceivedQty > 0) {
      await adjustProductStock({
        productId: String(product._id),
        deltaAvailable: initialReceivedQty,
        movementType: 'Entrée',
        reason: `Stock initial à la conversion du Future Product "${fp.name}"`,
        referenceType: 'FutureProduct',
        referenceId: String(fp._id),
        referenceLabel: fp.name,
        actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
      });
    }

    // Link existing purchase orders on this FP if any
    await PurchaseOrder.updateMany(
      { futureProductId: fp._id, linkedProductId: null },
      { $set: { linkedProductId: product._id } }
    );

    fp.convertedProductId = product._id;
    fp.status = 'Converti en produit';
    fp.typeId = typeId as any;
    fp.categoryId = categoryId as any;
    if (isValidObjectId(ageRangeId)) fp.ageRangeId = ageRangeId as any;
    fp.updatedBy = req.staffUser!.id as any;
    await fp.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Conversion Future Product en Produit réel',
      entityType: 'Product',
      entityId: String(product._id),
      entityLabel: `${product.name} (${product.reference})`,
      details: `Source Future Product: ${fp.name}`,
    });

    res.status(201).json({ product: { ...product.toObject(), id: String(product._id) } });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Conflit de conversion ou de référence déjà existante.' });
    }
    res.status(500).json({ error: 'Erreur lors de la conversion en produit réel.' });
  }
});

// ================= SUPPLIERS =================

router.get('/suppliers', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '');
    const includeArchived = req.query.archived === 'true';

    const filter: any = { isArchived: includeArchived };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { companyOrPageName: rx }, { phone: rx }, { whatsapp: rx }];
    }
    if (status) filter.status = status;

    const suppliers = await Supplier.find(filter).sort({ createdAt: -1 }).lean();
    const supplierIds = suppliers.map((s: any) => s._id);
    const [offersCountAgg, purchasesAgg] = await Promise.all([
      SupplierOffer.aggregate([
        { $match: { supplierId: { $in: supplierIds } } },
        { $group: { _id: '$supplierId', count: { $sum: 1 } } },
      ]),
      PurchaseOrder.aggregate([
        { $match: { supplierId: { $in: supplierIds }, orderStatus: { $ne: 'Annulé' } } },
        { $group: { _id: '$supplierId', count: { $sum: 1 }, totalSpent: { $sum: '$totalEstimatedCost' } } },
      ]),
    ]);

    const offersMap = new Map(offersCountAgg.map((a: any) => [String(a._id), a.count]));
    const purchasesMap = new Map(purchasesAgg.map((a: any) => [String(a._id), a]));

    res.json({
      items: suppliers.map((s: any) => {
        const pInfo = purchasesMap.get(String(s._id));
        return {
          ...s,
          id: String(s._id),
          offersCount: offersMap.get(String(s._id)) || 0,
          purchasesCount: pInfo?.count || 0,
          totalPurchased: pInfo?.totalSpent || 0,
        };
      }),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des fournisseurs.' });
  }
});

router.post('/suppliers', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Le nom du fournisseur est requis.' });

    // Status "Confirmé" requires real purchase history
    const requestedStatus = body.status === 'Confirmé' ? 'En négociation' : body.status || 'Prospect';

    const supplier = await Supplier.create({
      name,
      companyOrPageName: String(body.companyOrPageName || ''),
      phone: String(body.phone || ''),
      whatsapp: String(body.whatsapp || ''),
      address: String(body.address || ''),
      facebookUrl: sanitizeExternalUrl(body.facebookUrl),
      websiteUrl: sanitizeExternalUrl(body.websiteUrl),
      otherLinks: String(body.otherLinks || ''),
      notes: String(body.notes || ''),
      firstContactDate: body.firstContactDate ? new Date(body.firstContactDate) : new Date(),
      status: requestedStatus,
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Ajout d’un fournisseur',
      entityType: 'Supplier',
      entityId: String(supplier._id),
      entityLabel: supplier.name,
    });

    res.status(201).json({ item: { ...supplier.toObject(), id: String(supplier._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du fournisseur.' });
  }
});

router.get('/suppliers/pricing-preview', async (req: AuthenticatedRequest, res) => {
  try {
    const futureProductId = String(req.query.futureProductId || '');
    const unitPrice = Math.max(0, Number(req.query.unitPrice) || 0);
    if (!isValidObjectId(futureProductId)) {
      return res.status(400).json({ error: 'Future Product invalide.' });
    }
    const fp = await FutureProduct.findById(futureProductId).select('name typeId').lean();
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    const calc = await calculateProductPricing({
      unitPrice,
      quantity: 1,
      typeId: fp.typeId ? String(fp.typeId) : null,
    });
    res.json({
      futureProductName: fp.name,
      pricing: filterPricingForStaff(calc, req.staffUser!.role, canViewCost),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du calcul prévisionnel.' });
  }
});

router.get('/suppliers/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const supplier = await Supplier.findById(req.params.id)
      .populate('interactions.futureProductId', 'name mainImage status')
      .lean();
    if (!supplier) return res.status(404).json({ error: 'Fournisseur introuvable.' });

    const [offers, purchases, futureProducts] = await Promise.all([
      SupplierOffer.find({ supplierId: supplier._id })
        .populate('futureProductId', 'name status mainImage')
        .sort({ createdAt: -1 })
        .lean(),
      PurchaseOrder.find({ supplierId: supplier._id })
        .populate('futureProductId', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      FutureProduct.find({ isArchived: false })
        .select('name status mainImage')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const interactions = ((supplier as any).interactions || []).map((it: any) => ({
      ...it,
      id: String(it._id),
    }));

    res.json({
      item: { ...supplier, id: String(supplier._id), interactions },
      offers: offers.map((o: any) => ({ ...o, id: String(o._id) })),
      purchases: purchases.map((p: any) => ({ ...p, id: String(p._id) })),
      futureProducts: futureProducts.map((fp: any) => ({ ...fp, id: String(fp._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement de la fiche fournisseur.' });
  }
});

router.patch('/suppliers/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Fournisseur introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.status === 'Confirmé') {
      const realPurchaseCount = await PurchaseOrder.countDocuments({
        supplierId: supplier._id,
        orderStatus: { $ne: 'Annulé' },
      });
      if (realPurchaseCount === 0) {
        return res.status(400).json({
          error:
            'Le statut "Confirmé" nécessite au moins un achat réel enregistré auprès de ce fournisseur.',
        });
      }
    }

    if (body.name !== undefined) supplier.name = String(body.name).trim();
    if (body.companyOrPageName !== undefined) supplier.companyOrPageName = String(body.companyOrPageName);
    if (body.phone !== undefined) supplier.phone = String(body.phone);
    if (body.whatsapp !== undefined) supplier.whatsapp = String(body.whatsapp);
    if (body.address !== undefined) supplier.address = String(body.address);
    if (body.facebookUrl !== undefined) supplier.facebookUrl = sanitizeExternalUrl(body.facebookUrl);
    if (body.websiteUrl !== undefined) supplier.websiteUrl = sanitizeExternalUrl(body.websiteUrl);
    if (body.otherLinks !== undefined) supplier.otherLinks = String(body.otherLinks);
    if (body.notes !== undefined) supplier.notes = String(body.notes);
    if (body.status !== undefined) supplier.status = body.status;

    await supplier.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Mise à jour fournisseur',
      entityType: 'Supplier',
      entityId: String(supplier._id),
      entityLabel: supplier.name,
    });

    res.json({ item: { ...supplier.toObject(), id: String(supplier._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la modification du fournisseur.' });
  }
});

router.post('/suppliers/:id/interactions', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Fournisseur introuvable.' });

    const body = sanitizeInput(req.body || {});
    const note = String(body.note || '').trim();
    if (!note) return res.status(400).json({ error: 'La note de négociation est requise.' });

    const allowedOutcomes = ['En attente de retour', 'Validée', 'Refusée', 'Info'];
    const outcome = allowedOutcomes.includes(body.outcome) ? body.outcome : 'Info';
    const futureProductId = isValidObjectId(body.futureProductId) ? body.futureProductId : null;
    const proposedUnitPrice =
      body.proposedUnitPrice !== undefined &&
      body.proposedUnitPrice !== '' &&
      body.proposedUnitPrice !== null &&
      !Number.isNaN(Number(body.proposedUnitPrice))
        ? Math.max(0, roundTnd(Number(body.proposedUnitPrice)))
        : null;

    let followUpDate: Date | null = null;
    if (body.followUpDate) {
      const parsed = new Date(body.followUpDate);
      if (!Number.isNaN(parsed.getTime())) followUpDate = parsed;
    }
    if (outcome === 'En attente de retour' && !followUpDate) {
      return res.status(400).json({ error: 'Veuillez indiquer la date/heure de retour prévue.' });
    }

    const parsedDate = body.date ? new Date(body.date) : new Date();
    const interactionDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const remindBeforeHours =
      body.remindBeforeHours !== undefined && body.remindBeforeHours !== ''
        ? Math.max(0, Number(body.remindBeforeHours) || 0)
        : 4;

    supplier.interactions.unshift({
      date: interactionDate,
      futureProductId: futureProductId as any,
      contactSource: String(body.contactSource || 'Téléphone').trim() || 'Téléphone',
      proposedUnitPrice,
      outcome,
      followUpDate,
      remindBeforeHours,
      followUpDone: outcome !== 'En attente de retour',
      discussionCapture: sanitizeImageUrl(body.discussionCapture),
      note,
      userId: req.staffUser!.id as any,
      userName: req.staffUser!.name,
    } as any);

    const isNegotiating = outcome === 'En attente de retour' || proposedUnitPrice !== null;
    if (supplier.status === 'Prospect') {
      supplier.status = isNegotiating ? 'En négociation' : 'Contacté';
    } else if (supplier.status === 'Contacté' && isNegotiating) {
      supplier.status = 'En négociation';
    }
    await supplier.save();

    let fpLabel = '';
    if (futureProductId) {
      const fp = await FutureProduct.findById(futureProductId);
      if (fp) {
        fpLabel = fp.name;
        if (isNegotiating && ['Nouveau', 'À étudier', 'Recherche de grossistes'].includes(fp.status)) {
          fp.status = 'En négociation';
          await fp.save();
        }
      }
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Négociation contact grossiste',
      entityType: 'Supplier',
      entityId: String(supplier._id),
      entityLabel: fpLabel ? `${supplier.name} — ${fpLabel}` : supplier.name,
      details: `${outcome}${proposedUnitPrice !== null ? ` · Prix: ${proposedUnitPrice} DT` : ''}`,
    });

    res.json({ item: { ...supplier.toObject(), id: String(supplier._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’enregistrement de la négociation fournisseur.' });
  }
});

router.patch('/suppliers/:id/interactions/:interactionId', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.interactionId)) {
      return res.status(400).json({ error: 'Identifiant invalide.' });
    }
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Fournisseur introuvable.' });

    const entry = (supplier.interactions as any).id(req.params.interactionId);
    if (!entry) return res.status(404).json({ error: 'Échange introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.followUpDone !== undefined) entry.followUpDone = Boolean(body.followUpDone);
    if (body.outcome !== undefined && ['En attente de retour', 'Validée', 'Refusée', 'Info'].includes(body.outcome)) {
      entry.outcome = body.outcome;
      if (body.outcome !== 'En attente de retour' && body.followUpDone === undefined) {
        entry.followUpDone = true;
      }
    }
    if (body.followUpDate !== undefined) {
      entry.followUpDate = body.followUpDate ? new Date(body.followUpDate) : null;
    }
    if (body.remindBeforeHours !== undefined) {
      entry.remindBeforeHours = Math.max(0, Number(body.remindBeforeHours) || 0);
    }

    await supplier.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Mise à jour relance grossiste',
      entityType: 'Supplier',
      entityId: String(supplier._id),
      entityLabel: supplier.name,
      details: `Statut: ${entry.outcome}${entry.followUpDone ? ' (traité)' : ''}`,
    });

    res.json({ item: { ...supplier.toObject(), id: String(supplier._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour de la relance fournisseur.' });
  }
});

router.post('/suppliers/:id/archive', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Fournisseur introuvable.' });

    supplier.isArchived = req.body?.archive !== false;
    await supplier.save();
    res.json({ item: { ...supplier.toObject(), id: String(supplier._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’archivage du fournisseur.' });
  }
});

// ================= SUPPLIER OFFERS =================

router.get('/offers', async (req: AuthenticatedRequest, res) => {
  try {
    const futureProductId = String(req.query.futureProductId || '');
    const supplierId = String(req.query.supplierId || '');
    const filter: any = {};
    if (isValidObjectId(futureProductId)) filter.futureProductId = futureProductId;
    if (isValidObjectId(supplierId)) filter.supplierId = supplierId;

    const offers = await SupplierOffer.find(filter)
      .populate('futureProductId', 'name status mainImage typeId')
      .populate('supplierId', 'name companyOrPageName phone status')
      .sort({ updatedAt: -1 })
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    const enriched = await Promise.all(
      offers.map(async (o: any) => {
        const typeId = o.futureProductId?.typeId ? String(o.futureProductId.typeId) : null;
        const calc = await calculateProductPricing({
          unitPrice: o.unitPrice,
          quantity: o.desiredQty || o.minOrderQty || 1,
          transportFee: o.transportFee,
          extraFees: o.extraFees,
          typeId,
        });
        return {
          ...o,
          id: String(o._id),
          totalEstimatedOrderCost: roundTnd(
            o.unitPrice * (o.desiredQty || o.minOrderQty || 1) +
              (o.transportFee || 0) +
              (o.extraFees || 0)
          ),
          pricing: filterPricingForStaff(calc, req.staffUser!.role, canViewCost),
        };
      })
    );

    res.json({ items: enriched });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des offres fournisseurs.' });
  }
});

router.post('/offers', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    if (!isValidObjectId(body.futureProductId) || !isValidObjectId(body.supplierId)) {
      return res.status(400).json({ error: 'Future Product et Fournisseur valides requis.' });
    }
    const unitPrice = Math.max(0, Number(body.unitPrice) || 0);
    const transportFee = Math.max(0, Number(body.transportFee) || 0);
    const extraFees = Math.max(0, Number(body.extraFees) || 0);

    const cleanTiers = Array.isArray(body.tierPricing)
      ? body.tierPricing
          .map((t: any) => ({
            minQty: Math.max(1, Number(t.minQty) || 1),
            unitPrice: Math.max(0, Number(t.unitPrice) || 0),
          }))
          .filter((t: any) => t.minQty > 0 && t.unitPrice >= 0)
          .sort((a: any, b: any) => a.minQty - b.minQty)
      : [];

    const offer = await SupplierOffer.create({
      futureProductId: body.futureProductId,
      supplierId: body.supplierId,
      unitPrice,
      minOrderQty: Math.max(1, Number(body.minOrderQty) || 1),
      desiredQty: Math.max(1, Number(body.desiredQty) || 1),
      tierPricing: cleanTiers,
      transportFee,
      extraFees,
      offerDate: body.offerDate ? new Date(body.offerDate) : new Date(),
      status: body.status || 'Active',
      paymentTerms: String(body.paymentTerms || ''),
      estimatedLeadDays: body.estimatedLeadDays ? Number(body.estimatedLeadDays) : null,
      discussionCapture: sanitizeImageUrl(body.discussionCapture),
      notes: String(body.notes || ''),
      priceHistory: [
        {
          unitPrice,
          transportFee,
          extraFees,
          changedAt: new Date(),
          changedByName: req.staffUser!.name,
          note: 'Offre initiale',
        },
      ],
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    // Advance FutureProduct status if still Nouveau / À étudier
    const fp = await FutureProduct.findById(body.futureProductId);
    if (fp && ['Nouveau', 'À étudier', 'Recherche de grossistes'].includes(fp.status)) {
      fp.status = 'Offre disponible';
      await fp.save();
    }
    const sup = await Supplier.findById(body.supplierId);
    if (sup && (sup.status === 'Prospect' || sup.status === 'Contacté')) {
      sup.status = 'En négociation';
      await sup.save();
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Ajout d’une offre fournisseur',
      entityType: 'SupplierOffer',
      entityId: String(offer._id),
      entityLabel: `${fp?.name || 'Produit'} — ${sup?.name || 'Fournisseur'}`,
    });

    res.status(201).json({ item: { ...offer.toObject(), id: String(offer._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création de l’offre.' });
  }
});

router.patch('/offers/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const offer = await SupplierOffer.findById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offre introuvable.' });

    const body = sanitizeInput(req.body || {});
    const newUnitPrice = body.unitPrice !== undefined ? Math.max(0, Number(body.unitPrice)) : offer.unitPrice;
    const newTransport =
      body.transportFee !== undefined ? Math.max(0, Number(body.transportFee)) : offer.transportFee;
    const newExtra = body.extraFees !== undefined ? Math.max(0, Number(body.extraFees)) : offer.extraFees;

    const priceChanged =
      newUnitPrice !== offer.unitPrice ||
      newTransport !== offer.transportFee ||
      newExtra !== offer.extraFees;

    if (priceChanged) {
      offer.priceHistory.push({
        unitPrice: newUnitPrice,
        transportFee: newTransport,
        extraFees: newExtra,
        changedAt: new Date(),
        changedByName: req.staffUser!.name,
        note: String(body.priceChangeNote || 'Mise à jour tarifaire'),
      });
    }

    offer.unitPrice = newUnitPrice;
    offer.transportFee = newTransport;
    offer.extraFees = newExtra;
    if (body.minOrderQty !== undefined) offer.minOrderQty = Math.max(1, Number(body.minOrderQty));
    if (body.desiredQty !== undefined) offer.desiredQty = Math.max(1, Number(body.desiredQty));
    if (Array.isArray(body.tierPricing)) {
      offer.tierPricing = body.tierPricing
        .map((t: any) => ({
          minQty: Math.max(1, Number(t.minQty) || 1),
          unitPrice: Math.max(0, Number(t.unitPrice) || 0),
        }))
        .filter((t: any) => t.minQty > 0 && t.unitPrice >= 0)
        .sort((a: any, b: any) => a.minQty - b.minQty) as any;
    }
    if (body.status !== undefined) offer.status = body.status;
    if (body.paymentTerms !== undefined) offer.paymentTerms = String(body.paymentTerms);
    if (body.estimatedLeadDays !== undefined) {
      offer.estimatedLeadDays = body.estimatedLeadDays ? Number(body.estimatedLeadDays) : null;
    }
    if (body.discussionCapture !== undefined) offer.discussionCapture = sanitizeImageUrl(body.discussionCapture);
    if (body.notes !== undefined) offer.notes = String(body.notes);
    offer.updatedBy = req.staffUser!.id as any;

    await offer.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification d’une offre fournisseur',
      entityType: 'SupplierOffer',
      entityId: String(offer._id),
      entityLabel: `Offre ${String(offer._id).slice(-6)}`,
      details: priceChanged ? `Nouveau prix unitaire: ${newUnitPrice} DT` : 'Mise à jour statut/conditions',
    });

    res.json({ item: { ...offer.toObject(), id: String(offer._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la modification de l’offre.' });
  }
});

// ================= PURCHASE ORDERS =================

router.get('/purchases', async (req, res) => {
  try {
    const orderStatus = String(req.query.orderStatus || '');
    const paymentStatus = String(req.query.paymentStatus || '');
    const filter: any = {};
    if (orderStatus) filter.orderStatus = orderStatus;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const items = await PurchaseOrder.find(filter)
      .populate('futureProductId', 'name mainImage convertedProductId status')
      .populate('supplierId', 'name companyOrPageName phone')
      .populate('linkedProductId', 'name reference stockAvailable stockPending')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ items: items.map((p: any) => ({ ...p, id: String(p._id) })) });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des achats.' });
  }
});

router.post('/purchases', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    if (!isValidObjectId(body.futureProductId) || !isValidObjectId(body.supplierId)) {
      return res.status(400).json({ error: 'Future Product et Fournisseur valides requis.' });
    }
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const unitPrice = Math.max(0, Number(body.unitPrice) || 0);
    const extraFees = Math.max(0, Number(body.extraFees) || 0);
    const totalEstimatedCost = roundTnd(quantity * unitPrice + extraFees);
    const orderNumber = `ACH-${Date.now().toString(36).toUpperCase()}`;

    const fp = await FutureProduct.findById(body.futureProductId);
    if (!fp) return res.status(404).json({ error: 'Future Product introuvable.' });

    const orderStatus = body.orderStatus || 'Commandé';
    const linkedProductId = fp.convertedProductId || null;

    const po = await PurchaseOrder.create({
      orderNumber,
      futureProductId: fp._id,
      offerId: isValidObjectId(body.offerId) ? body.offerId : null,
      supplierId: body.supplierId,
      quantity,
      receivedQuantity: 0,
      unitPrice,
      extraFees,
      totalEstimatedCost,
      orderDate: body.orderDate ? new Date(body.orderDate) : new Date(),
      expectedDeliveryDate: body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : null,
      orderStatus,
      paymentStatus: body.paymentStatus || 'Non payé',
      customPaymentStatus: String(body.customPaymentStatus || ''),
      linkedProductId,
      stockPendingSynced: 0,
      stockReceivedSynced: 0,
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    // If already linked to a real product and status is Commandé / En attente, increment stockPending
    if (linkedProductId && ['Commandé', 'En attente'].includes(orderStatus)) {
      await adjustProductStock({
        productId: String(linkedProductId),
        deltaAvailable: 0,
        deltaPending: quantity,
        movementType: 'Ajustement',
        reason: `Stock en attente de réception (${orderNumber})`,
        referenceType: 'PurchaseOrder',
        referenceId: String(po._id),
        referenceLabel: orderNumber,
        actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
      });
      po.stockPendingSynced = quantity;
      await po.save();
    }

    // Update Offer to Retenue if linked
    if (isValidObjectId(body.offerId)) {
      await SupplierOffer.findByIdAndUpdate(body.offerId, { status: 'Retenue' });
    }

    // Supplier becomes Confirmé ONLY because a real purchase order was created!
    if (orderStatus !== 'Annulé') {
      await Supplier.findByIdAndUpdate(body.supplierId, { status: 'Confirmé' });
    }

    // Advance Future Product status coherently
    if (!fp.convertedProductId) {
      fp.status = orderStatus === 'À confirmer' ? 'Achat décidé' : 'Commandé';
      await fp.save();
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un achat fournisseur',
      entityType: 'PurchaseOrder',
      entityId: String(po._id),
      entityLabel: `${orderNumber} (${fp.name})`,
      details: `Qté: ${quantity}, Total estimé: ${totalEstimatedCost} DT`,
    });

    res.status(201).json({ item: { ...po.toObject(), id: String(po._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création de l’achat.' });
  }
});

router.patch('/purchases/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) return res.status(404).json({ error: 'Achat introuvable.' });

    const body = sanitizeInput(req.body || {});
    const oldStatus = po.orderStatus;
    const oldPayment = po.paymentStatus;

    if (body.paymentStatus !== undefined) po.paymentStatus = body.paymentStatus;
    if (body.customPaymentStatus !== undefined) po.customPaymentStatus = String(body.customPaymentStatus);
    if (body.expectedDeliveryDate !== undefined) {
      po.expectedDeliveryDate = body.expectedDeliveryDate ? new Date(body.expectedDeliveryDate) : null;
    }
    if (body.notes !== undefined) po.notes = String(body.notes);

    if (body.orderStatus !== undefined && body.orderStatus !== po.orderStatus) {
      if (['Reçu', 'Partiellement reçu'].includes(body.orderStatus)) {
        return res.status(400).json({
          error: 'Utilisez l’action de réception de marchandise pour confirmer les quantités reçues.',
        });
      }
      po.orderStatus = body.orderStatus;
      if (body.orderStatus === 'Annulé' && po.linkedProductId && po.stockPendingSynced > 0) {
        await adjustProductStock({
          productId: String(po.linkedProductId),
          deltaAvailable: 0,
          deltaPending: -po.stockPendingSynced,
          movementType: 'Ajustement',
          reason: `Annulation commande fournisseur ${po.orderNumber}`,
          referenceType: 'PurchaseOrder',
          referenceId: String(po._id),
          referenceLabel: po.orderNumber,
          actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
        });
        po.stockPendingSynced = 0;
      }
    }

    po.updatedBy = req.staffUser!.id as any;
    await po.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Mise à jour achat fournisseur',
      entityType: 'PurchaseOrder',
      entityId: String(po._id),
      entityLabel: po.orderNumber,
      oldValue: { orderStatus: oldStatus, paymentStatus: oldPayment },
      newValue: { orderStatus: po.orderStatus, paymentStatus: po.paymentStatus },
    });

    res.json({ item: { ...po.toObject(), id: String(po._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour de l’achat.' });
  }
});

// Receive stock against a Purchase Order (idempotent delta calculation!)
router.post('/purchases/:id/receive', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const po = await PurchaseOrder.findById(req.params.id);
    if (!po) return res.status(404).json({ error: 'Achat introuvable.' });
    if (po.orderStatus === 'Annulé') {
      return res.status(400).json({ error: 'Impossible de réceptionner une commande annulée.' });
    }

    const body = sanitizeInput(req.body || {});
    const qtyToReceive = Math.max(1, Number(body.receivedNow) || 0);
    const remaining = Math.max(0, po.quantity - po.receivedQuantity);
    if (remaining === 0) {
      return res.status(400).json({ error: 'Cette commande a déjà été entièrement réceptionnée.' });
    }
    const acceptedQty = Math.min(qtyToReceive, remaining);

    po.receivedQuantity += acceptedQty;
    po.orderStatus = po.receivedQuantity >= po.quantity ? 'Reçu' : 'Partiellement reçu';

    const fp = await FutureProduct.findById(po.futureProductId);
    const targetProductId = po.linkedProductId || fp?.convertedProductId || null;

    if (targetProductId) {
      po.linkedProductId = targetProductId;
      const pendingRelease = Math.min(po.stockPendingSynced, acceptedQty);
      await adjustProductStock({
        productId: String(targetProductId),
        deltaAvailable: acceptedQty,
        deltaPending: -pendingRelease,
        movementType: 'Entrée',
        reason: `Réception commande fournisseur ${po.orderNumber}`,
        referenceType: 'PurchaseOrder',
        referenceId: String(po._id),
        referenceLabel: po.orderNumber,
        actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
      });
      po.stockPendingSynced = Math.max(0, po.stockPendingSynced - pendingRelease);
      po.stockReceivedSynced += acceptedQty;
    }

    po.updatedBy = req.staffUser!.id as any;
    await po.save();

    if (fp && !fp.convertedProductId && po.orderStatus === 'Reçu') {
      fp.status = 'En attente de réception';
      await fp.save();
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Réception de marchandise fournisseur',
      entityType: 'PurchaseOrder',
      entityId: String(po._id),
      entityLabel: po.orderNumber,
      details: `Quantité reçue: +${acceptedQty} (Total reçu: ${po.receivedQuantity}/${po.quantity})`,
    });

    res.json({ item: { ...po.toObject(), id: String(po._id) } });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erreur lors de la réception.' });
  }
});

export default router;
