import { Router } from 'express';
import {
  AgeRange,
  Category,
  Pack,
  PricingConfig,
  Product,
  ProductType,
  StockMovement,
  StoreSettings,
  User,
} from '../models.ts';
import {
  type AuthenticatedRequest,
  createStaffMiddleware,
  escapeRegex,
  isValidObjectId,
  requireSuperAdmin,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  sanitizeInput,
  sanitizeMediaUrl,
} from '../security.ts';
import {
  calculatePackPricing,
  calculateProductPricing,
  filterPricingForStaff,
  getOrCreatePricingConfig,
  getOrCreateStoreSettings,
  roundTnd,
} from '../pricing.ts';
import { logActivity } from '../services/activityService.ts';
import { adjustProductStock, getPackMaxAvailable } from '../services/stockService.ts';
import { getDbStatus } from '../db.ts';
import {
  exportMultishopnewsPayload,
  getDatabaseCollectionStats,
  seedMultishopnewsFromFile,
  seedMultishopnewsFromPayload,
} from '../services/seedService.ts';

const router = Router();
const requireStaff = createStaffMiddleware(User);
router.use(requireStaff);

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `item-${Date.now()}`
  );
}

// ================= TYPES, CATEGORIES, AGE RANGES =================

router.get('/types', async (req, res) => {
  const includeArchived = req.query.archived === 'true';
  const items = await ProductType.find({ isArchived: includeArchived })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  res.json({ items: items.map((t: any) => ({ ...t, id: String(t._id) })) });
});

router.post('/types', async (req: AuthenticatedRequest, res) => {
  try {
    if (req.staffUser!.role !== 'super_admin' && req.staffUser!.permissions?.manageTypesCategories === false) {
      return res.status(403).json({ error: 'Permission insuffisante pour gérer les types.' });
    }
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Nom du type requis.' });

    const doc = await ProductType.create({
      name,
      slug: `${slugify(name)}-${Date.now().toString(36).slice(-4)}`,
      icon: String(body.icon || 'Package'),
      pastelColor: String(body.pastelColor || '#EFF6FF'),
      isActive: body.isActive !== false,
      sortOrder: Number(body.sortOrder) || 0,
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un type de produit',
      entityType: 'ProductType',
      entityId: String(doc._id),
      entityLabel: doc.name,
    });

    res.status(201).json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du type.' });
  }
});

router.patch('/types/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const doc = await ProductType.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Type introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.name !== undefined) doc.name = String(body.name).trim();
    if (body.icon !== undefined) doc.icon = String(body.icon);
    if (body.pastelColor !== undefined) doc.pastelColor = String(body.pastelColor);
    if (body.isActive !== undefined) doc.isActive = Boolean(body.isActive);
    if (body.sortOrder !== undefined) doc.sortOrder = Number(body.sortOrder) || 0;
    if (body.isArchived !== undefined) doc.isArchived = Boolean(body.isArchived);
    await doc.save();

    res.json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la modification du type.' });
  }
});

router.get('/categories', async (req, res) => {
  const includeArchived = req.query.archived === 'true';
  const typeId = String(req.query.typeId || '');
  const filter: any = { isArchived: includeArchived };
  if (isValidObjectId(typeId)) filter.typeId = typeId;

  const items = await Category.find(filter)
    .populate('typeId', 'name')
    .sort({ name: 1 })
    .lean();
  res.json({ items: items.map((c: any) => ({ ...c, id: String(c._id) })) });
});

router.post('/categories', async (req: AuthenticatedRequest, res) => {
  try {
    if (req.staffUser!.role !== 'super_admin' && req.staffUser!.permissions?.manageTypesCategories === false) {
      return res.status(403).json({ error: 'Permission insuffisante pour gérer les catégories.' });
    }
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    if (!name || !isValidObjectId(body.typeId)) {
      return res.status(400).json({ error: 'Nom de catégorie et Type parent requis.' });
    }

    const doc = await Category.create({
      name,
      slug: `${slugify(name)}-${Date.now().toString(36).slice(-4)}`,
      typeId: body.typeId,
      image: sanitizeImageUrl(body.image),
      pastelColor: String(body.pastelColor || '#EFF6FF'),
      ageRangeMode: ['optional', 'required', 'none'].includes(body.ageRangeMode)
        ? body.ageRangeMode
        : 'optional',
      isActive: body.isActive !== false,
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’une catégorie',
      entityType: 'Category',
      entityId: String(doc._id),
      entityLabel: doc.name,
    });

    res.status(201).json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création de la catégorie.' });
  }
});

router.patch('/categories/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const doc = await Category.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Catégorie introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.name !== undefined) doc.name = String(body.name).trim();
    if (isValidObjectId(body.typeId)) doc.typeId = body.typeId;
    if (body.image !== undefined) doc.image = sanitizeImageUrl(body.image);
    if (body.pastelColor !== undefined) doc.pastelColor = String(body.pastelColor);
    if (['optional', 'required', 'none'].includes(body.ageRangeMode)) {
      doc.ageRangeMode = body.ageRangeMode;
    }
    if (body.isActive !== undefined) doc.isActive = Boolean(body.isActive);
    if (body.isArchived !== undefined) doc.isArchived = Boolean(body.isArchived);
    await doc.save();

    res.json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la modification de la catégorie.' });
  }
});

router.get('/age-ranges', async (req, res) => {
  const includeArchived = req.query.archived === 'true';
  const items = await AgeRange.find({ isArchived: includeArchived })
    .sort({ minAge: 1, label: 1 })
    .lean();
  res.json({ items: items.map((a: any) => ({ ...a, id: String(a._id) })) });
});

router.post('/age-ranges', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const label = String(body.label || '').trim();
    if (!label) return res.status(400).json({ error: 'Libellé de tranche d’âge requis.' });

    const doc = await AgeRange.create({
      label,
      minAge: Number(body.minAge) || 0,
      maxAge: Number(body.maxAge) || 99,
      isActive: body.isActive !== false,
      createdBy: req.staffUser!.id,
    });
    res.status(201).json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création de la tranche d’âge.' });
  }
});

router.patch('/age-ranges/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const doc = await AgeRange.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Tranche d’âge introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.label !== undefined) doc.label = String(body.label).trim();
    if (body.minAge !== undefined) doc.minAge = Number(body.minAge) || 0;
    if (body.maxAge !== undefined) doc.maxAge = Number(body.maxAge) || 99;
    if (body.isActive !== undefined) doc.isActive = Boolean(body.isActive);
    if (body.isArchived !== undefined) doc.isArchived = Boolean(body.isArchived);
    await doc.save();

    res.json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// ================= CONFIDENTIAL PRICING CONFIG =================

router.get('/pricing-config', requireSuperAdmin, async (_req, res) => {
  const config = await getOrCreatePricingConfig();
  res.json({ config });
});

router.put('/pricing-config', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const config = await PricingConfig.findOneAndUpdate(
      { singletonKey: 'default' },
      {
        $set: {
          globalCoefficient: Math.max(1, Number(body.globalCoefficient) || 1.45),
          minPriceCoefficient: Math.max(1, Number(body.minPriceCoefficient) || 1.2),
          defaultTransportFee: Math.max(0, Number(body.defaultTransportFee) || 0),
          defaultExtraChargePercent: Math.max(0, Number(body.defaultExtraChargePercent) || 0),
          packForecastCoefficient: Math.max(1, Number(body.packForecastCoefficient) || 1.4),
          packMinPriceCoefficient: Math.max(1, Number(body.packMinPriceCoefficient) || 1.18),
          typeRules: Array.isArray(body.typeRules)
            ? body.typeRules
                .filter((r: any) => isValidObjectId(r.typeId))
                .map((r: any) => ({
                  typeId: r.typeId,
                  forecastCoefficient: Math.max(1, Number(r.forecastCoefficient) || 1.45),
                  minPriceCoefficient: Math.max(1, Number(r.minPriceCoefficient) || 1.2),
                  extraChargePercent: Math.max(0, Number(r.extraChargePercent) || 0),
                }))
            : [],
          updatedBy: req.staffUser!.id,
        },
      },
      { upsert: true, new: true }
    );

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification des règles de pricing confidentielles',
      entityType: 'PricingConfig',
      entityId: String(config._id),
      entityLabel: 'Règles globales de pricing',
    });

    res.json({ config });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la sauvegarde des règles de pricing.' });
  }
});

router.post('/pricing/preview', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const calc = await calculateProductPricing({
      unitPrice: Number(body.unitPrice) || 0,
      quantity: Number(body.quantity) || 1,
      transportFee: body.transportFee !== undefined ? Number(body.transportFee) : undefined,
      extraFees: Number(body.extraFees) || 0,
      typeId: isValidObjectId(body.typeId) ? body.typeId : null,
    });
    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    res.json({
      pricing: filterPricingForStaff(calc, req.staffUser!.role, canViewCost),
    });
  } catch {
    res.status(500).json({ error: 'Erreur de calcul tarifaire.' });
  }
});

// ================= PRODUCTS & STOCK =================

router.get('/products', async (req: AuthenticatedRequest, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '');
    const typeId = String(req.query.typeId || '');
    const categoryId = String(req.query.categoryId || '');
    const visibleInStore = req.query.visibleInStore;
    const stockFilter = String(req.query.stockFilter || '');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const filter: any = {};
    if (status) {
      filter.status = status;
    } else {
      filter.status = { $ne: 'Archivé' };
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { reference: rx }, { sku: rx }, { description: rx }];
    }
    if (isValidObjectId(typeId)) filter.typeId = typeId;
    if (isValidObjectId(categoryId)) filter.categoryId = categoryId;
    if (visibleInStore === 'true') filter.visibleInStore = true;
    if (visibleInStore === 'false') filter.visibleInStore = false;

    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (stockFilter === 'low') {
      filter.$expr = { $lte: ['$stockAvailable', '$stockMinimum'] };
    } else if (stockFilter === 'out') {
      filter.stockAvailable = { $lte: 0 };
    } else if (stockFilter === 'pending') {
      filter.stockPending = { $gt: 0 };
    }

    const total = await Product.countDocuments(filter);
    const sortField = ['createdAt', 'name', 'storePrice', 'stockAvailable'].includes(sortBy)
      ? sortBy
      : 'createdAt';
    const items = await Product.find(filter)
      .populate('typeId', 'name')
      .populate('categoryId', 'name')
      .populate('ageRangeId', 'label')
      .populate('mainSupplierId', 'name companyOrPageName')
      .sort({ [sortField]: sortDir })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    res.json({
      items: items.map((p: any) => ({
        ...p,
        id: String(p._id),
        purchasePrice: req.staffUser!.role === 'super_admin' ? p.purchasePrice : undefined,
        estimatedCost: canViewCost ? p.estimatedCost : undefined,
      })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des produits.' });
  }
});

router.post('/products', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    const reference = String(body.reference || '').trim() || `PRD-${Date.now().toString(36).toUpperCase()}`;
    if (!name || !isValidObjectId(body.typeId) || !isValidObjectId(body.categoryId)) {
      return res.status(400).json({ error: 'Nom, Type et Catégorie sont obligatoires.' });
    }

    const category = await Category.findById(body.categoryId).lean();
    if (!category) return res.status(400).json({ error: 'Catégorie introuvable.' });
    if (category.ageRangeMode === 'required' && !isValidObjectId(body.ageRangeId)) {
      return res.status(400).json({ error: 'La tranche d’âge est obligatoire pour cette catégorie.' });
    }

    const purchasePrice = Math.max(0, Number(body.purchasePrice) || 0);
    const transportFee = Math.max(0, Number(body.transportFee) || 0);
    const extraFees = Math.max(0, Number(body.extraFees) || 0);
    const calc = await calculateProductPricing({
      unitPrice: purchasePrice,
      quantity: Math.max(1, Number(body.pricingQty) || 1),
      transportFee,
      extraFees,
      typeId: body.typeId,
    });

    const storePrice =
      body.storePrice !== undefined && Number(body.storePrice) > 0
        ? roundTnd(Number(body.storePrice))
        : calc.forecastPrice;

    const initialStock = Math.max(0, Number(body.stockAvailable) || 0);

    const cleanHighlights = Array.isArray(body.highlights)
      ? body.highlights.map((h: any) => String(h || '').trim()).filter(Boolean)
      : [];
    const cleanFaqs = Array.isArray(body.faqs)
      ? body.faqs
          .map((f: any) => ({
            question: String(f?.question || '').trim(),
            answer: String(f?.answer || '').trim(),
          }))
          .filter((f: any) => f.question && f.answer)
      : [];
    const cleanSimilarIds = Array.isArray(body.similarProductIds)
      ? Array.from(new Set(body.similarProductIds.filter((id: any) => isValidObjectId(String(id))).map(String)))
      : [];

    const product = await Product.create({
      name,
      reference,
      sku: String(body.sku || ''),
      images: Array.isArray(body.images) ? body.images.map(sanitizeImageUrl).filter(Boolean) : [],
      shortDescription: String(body.shortDescription || '').trim(),
      description: String(body.description || ''),
      posterImage: sanitizeImageUrl(body.posterImage),
      highlights: cleanHighlights,
      videoUrl: sanitizeMediaUrl(body.videoUrl),
      faqs: cleanFaqs,
      similarProductIds: cleanSimilarIds,
      typeId: body.typeId,
      categoryId: body.categoryId,
      ageRangeId: isValidObjectId(body.ageRangeId) ? body.ageRangeId : null,
      mainSupplierId: isValidObjectId(body.mainSupplierId) ? body.mainSupplierId : null,
      purchasePrice: calc.purchasePrice,
      transportFeePerUnit: calc.transportFeePerUnit,
      extraFeePerUnit: calc.extraFeePerUnit,
      estimatedCost: calc.estimatedCost,
      forecastPrice: calc.forecastPrice,
      minAllowedPrice: calc.minAllowedPrice,
      storePrice,
      promoOldPrice: body.promoOldPrice ? Number(body.promoOldPrice) : null,
      isHotPromo: Boolean(body.isHotPromo),
      stockAvailable: 0,
      stockReserved: 0,
      stockPending: Math.max(0, Number(body.stockPending) || 0),
      stockMinimum:
        body.stockMinimum !== undefined && body.stockMinimum !== ''
          ? Math.max(0, Number(body.stockMinimum) || 0)
          : 5,
      allowNegativeStock: Boolean(body.allowNegativeStock),
      status: body.status || 'Actif',
      visibleInStore: Boolean(body.visibleInStore),
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    if (initialStock > 0) {
      await adjustProductStock({
        productId: String(product._id),
        deltaAvailable: initialStock,
        movementType: 'Entrée',
        reason: 'Stock initial à la création du produit',
        referenceType: 'Product',
        referenceId: String(product._id),
        referenceLabel: product.reference,
        actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
      });
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un produit',
      entityType: 'Product',
      entityId: String(product._id),
      entityLabel: `${product.name} (${product.reference})`,
    });

    res.status(201).json({ item: { ...product.toObject(), id: String(product._id) } });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Cette référence produit existe déjà.' });
    }
    res.status(500).json({ error: 'Erreur lors de la création du produit.' });
  }
});

router.get('/products/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const product = await Product.findById(req.params.id)
      .populate('typeId', 'name')
      .populate('categoryId', 'name ageRangeMode')
      .populate('ageRangeId', 'label')
      .populate('mainSupplierId', 'name companyOrPageName phone')
      .populate('futureProductId', 'name discoverySource discoveryDate')
      .lean();
    if (!product) return res.status(404).json({ error: 'Produit introuvable.' });

    const movements = await StockMovement.find({ productId: product._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    res.json({
      item: {
        ...product,
        id: String(product._id),
        purchasePrice: req.staffUser!.role === 'super_admin' ? product.purchasePrice : undefined,
        estimatedCost: canViewCost ? product.estimatedCost : undefined,
      },
      movements: movements.map((m: any) => ({ ...m, id: String(m._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du produit.' });
  }
});

router.patch('/products/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Produit introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.name !== undefined) product.name = String(body.name).trim();
    if (body.reference !== undefined) product.reference = String(body.reference).trim();
    if (body.sku !== undefined) product.sku = String(body.sku).trim();
    if (Array.isArray(body.images)) product.images = body.images.map(sanitizeImageUrl).filter(Boolean);
    if (body.shortDescription !== undefined) product.shortDescription = String(body.shortDescription).trim();
    if (body.description !== undefined) product.description = String(body.description);
    if (body.posterImage !== undefined) product.posterImage = sanitizeImageUrl(body.posterImage);
    if (Array.isArray(body.highlights)) {
      product.highlights = body.highlights.map((h: any) => String(h || '').trim()).filter(Boolean);
    }
    if (body.videoUrl !== undefined) product.videoUrl = sanitizeMediaUrl(body.videoUrl);
    if (Array.isArray(body.faqs)) {
      product.faqs = body.faqs
        .map((f: any) => ({
          question: String(f?.question || '').trim(),
          answer: String(f?.answer || '').trim(),
        }))
        .filter((f: any) => f.question && f.answer) as any;
    }
    if (Array.isArray(body.similarProductIds)) {
      product.similarProductIds = Array.from(
        new Set(
          body.similarProductIds
            .map(String)
            .filter((id: string) => id !== String(product._id) && isValidObjectId(id))
        )
      ) as any;
    }
    if (isValidObjectId(body.typeId)) product.typeId = body.typeId;
    if (isValidObjectId(body.categoryId)) product.categoryId = body.categoryId;
    if (body.ageRangeId !== undefined) {
      product.ageRangeId = isValidObjectId(body.ageRangeId) ? body.ageRangeId : null;
    }
    if (body.mainSupplierId !== undefined) {
      product.mainSupplierId = isValidObjectId(body.mainSupplierId) ? body.mainSupplierId : null;
    }

    if (
      body.purchasePrice !== undefined ||
      body.transportFeePerUnit !== undefined ||
      body.extraFeePerUnit !== undefined
    ) {
      const unitPurchase =
        body.purchasePrice !== undefined ? Math.max(0, Number(body.purchasePrice)) : product.purchasePrice;
      const transUnit =
        body.transportFeePerUnit !== undefined
          ? Math.max(0, Number(body.transportFeePerUnit))
          : product.transportFeePerUnit;
      const extraUnit =
        body.extraFeePerUnit !== undefined ? Math.max(0, Number(body.extraFeePerUnit)) : product.extraFeePerUnit;

      const calc = await calculateProductPricing({
        unitPrice: unitPurchase,
        quantity: 1,
        transportFee: transUnit,
        extraFees: extraUnit,
        typeId: String(product.typeId),
      });
      product.purchasePrice = calc.purchasePrice;
      product.transportFeePerUnit = calc.transportFeePerUnit;
      product.extraFeePerUnit = calc.extraFeePerUnit;
      product.estimatedCost = calc.estimatedCost;
      product.forecastPrice = calc.forecastPrice;
      product.minAllowedPrice = calc.minAllowedPrice;
    }

    if (body.storePrice !== undefined) product.storePrice = Math.max(0, roundTnd(Number(body.storePrice)));
    if (body.promoOldPrice !== undefined) {
      product.promoOldPrice = body.promoOldPrice ? Math.max(0, roundTnd(Number(body.promoOldPrice))) : null;
    }
    if (body.isHotPromo !== undefined) product.isHotPromo = Boolean(body.isHotPromo);
    if (body.stockMinimum !== undefined) product.stockMinimum = Math.max(0, Number(body.stockMinimum));
    if (body.allowNegativeStock !== undefined) product.allowNegativeStock = Boolean(body.allowNegativeStock);
    if (body.status !== undefined) product.status = body.status;
    if (body.visibleInStore !== undefined) product.visibleInStore = Boolean(body.visibleInStore);
    if (body.notes !== undefined) product.notes = String(body.notes);
    product.updatedBy = req.staffUser!.id as any;

    await product.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification d’un produit',
      entityType: 'Product',
      entityId: String(product._id),
      entityLabel: `${product.name} (${product.reference})`,
    });

    res.json({ item: { ...product.toObject(), id: String(product._id) } });
  } catch (err: any) {
    if (err?.code === 11000) return res.status(409).json({ error: 'Référence produit déjà utilisée.' });
    res.status(500).json({ error: 'Erreur lors de la mise à jour du produit.' });
  }
});

router.post('/products/:id/stock-adjust', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const body = sanitizeInput(req.body || {});
    const movementType = body.type;
    const rawQty = Number(body.quantity);
    const reason = String(body.reason || '').trim();

    if (!['Entrée', 'Sortie', 'Ajustement', 'Retour'].includes(movementType)) {
      return res.status(400).json({ error: 'Type de mouvement non valide.' });
    }
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      return res.status(400).json({ error: 'Quantité non nulle requise.' });
    }
    if (!reason) {
      return res.status(400).json({ error: 'Le motif du mouvement de stock est obligatoire.' });
    }

    let delta = rawQty;
    if (movementType === 'Entrée' || movementType === 'Retour') {
      delta = Math.abs(rawQty);
    } else if (movementType === 'Sortie') {
      delta = -Math.abs(rawQty);
    }

    const result = await adjustProductStock({
      productId: req.params.id,
      deltaAvailable: delta,
      movementType,
      reason,
      referenceType: 'ManualAdjustment',
      actor: { userId: req.staffUser!.id, userName: req.staffUser!.name },
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: `Mouvement de stock (${movementType})`,
      entityType: 'Product',
      entityId: String(result.product._id),
      entityLabel: result.product.name,
      details: `${delta > 0 ? '+' : ''}${delta} — Motif: ${reason}`,
    });

    res.json({
      product: { ...result.product.toObject(), id: String(result.product._id) },
      movement: result.movement,
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erreur lors de l’ajustement de stock.' });
  }
});

router.get('/stock/overview', async (_req, res) => {
  try {
    const products = await Product.find({ status: { $ne: 'Archivé' } })
      .populate('typeId', 'name')
      .populate('categoryId', 'name')
      .sort({ stockAvailable: 1 })
      .lean();

    const lowStock = products.filter(
      (p: any) => p.stockAvailable > 0 && p.stockAvailable <= p.stockMinimum
    );
    const outOfStock = products.filter((p: any) => p.stockAvailable === 0);
    const negativeStock = products.filter((p: any) => p.stockAvailable < 0);
    const pendingInbound = products.filter((p: any) => p.stockPending > 0);

    const movements = await StockMovement.find({})
      .populate('productId', 'name reference')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      products: products.map((p: any) => ({ ...p, id: String(p._id) })),
      alerts: {
        lowStock: lowStock.map((p: any) => ({ ...p, id: String(p._id) })),
        outOfStock: outOfStock.map((p: any) => ({ ...p, id: String(p._id) })),
        negativeStock: negativeStock.map((p: any) => ({ ...p, id: String(p._id) })),
        pendingInbound: pendingInbound.map((p: any) => ({ ...p, id: String(p._id) })),
      },
      movements: movements.map((m: any) => ({ ...m, id: String(m._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du stock.' });
  }
});

// ================= PACKS =================

router.get('/packs', async (req: AuthenticatedRequest, res) => {
  try {
    const status = String(req.query.status || '');
    const filter: any = status ? { status } : { status: { $ne: 'Archivé' } };
    const packs = await Pack.find(filter)
      .populate('items.productId', 'name reference estimatedCost storePrice stockAvailable images status')
      .sort({ createdAt: -1 })
      .lean();

    const settings = await getOrCreateStoreSettings();
    const canViewCost =
      req.staffUser!.role === 'super_admin' ||
      (settings.allowCollaboratorViewCost && req.staffUser!.permissions?.viewCost !== false);

    const enriched = await Promise.all(
      packs.map(async (pack: any) => {
        const compCosts = (pack.items || []).map((it: any) => ({
          estimatedCost: it.productId?.estimatedCost || 0,
          quantity: it.quantity || 1,
        }));
        const calc = await calculatePackPricing(compCosts, pack.storePrice);
        const maxAvailable = await getPackMaxAvailable(pack);

        return {
          ...pack,
          id: String(pack._id),
          maxAvailable,
          pricing: filterPricingForStaff(calc, req.staffUser!.role, canViewCost),
          estimatedGrossMargin: req.staffUser!.role === 'super_admin' ? calc.estimatedGrossMargin : undefined,
        };
      })
    );

    res.json({ items: enriched });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des packs.' });
  }
});

router.post('/packs', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    const reference = String(body.reference || '').trim() || `PACK-${Date.now().toString(36).toUpperCase()}`;
    const items = Array.isArray(body.items)
      ? body.items.filter((it: any) => isValidObjectId(it.productId) && Number(it.quantity) > 0)
      : [];

    if (!name || items.length === 0) {
      return res.status(400).json({ error: 'Nom du pack et au moins un produit composant requis.' });
    }

    const pack = await Pack.create({
      name,
      reference,
      description: String(body.description || ''),
      images: Array.isArray(body.images) ? body.images.map(sanitizeImageUrl).filter(Boolean) : [],
      items: items.map((it: any) => ({ productId: it.productId, quantity: Math.max(1, Number(it.quantity)) })),
      usePreassembledStock: Boolean(body.usePreassembledStock),
      preassembledStock: Math.max(0, Number(body.preassembledStock) || 0),
      storePrice: Math.max(0, roundTnd(Number(body.storePrice) || 0)),
      promoOldPrice: body.promoOldPrice ? Math.max(0, roundTnd(Number(body.promoOldPrice))) : null,
      status: body.status || 'Actif',
      visibleInStore: Boolean(body.visibleInStore),
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un pack commercial',
      entityType: 'Pack',
      entityId: String(pack._id),
      entityLabel: `${pack.name} (${pack.reference})`,
    });

    res.status(201).json({ item: { ...pack.toObject(), id: String(pack._id) } });
  } catch (err: any) {
    if (err?.code === 11000) return res.status(409).json({ error: 'Référence pack déjà utilisée.' });
    res.status(500).json({ error: 'Erreur lors de la création du pack.' });
  }
});

router.patch('/packs/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const pack = await Pack.findById(req.params.id);
    if (!pack) return res.status(404).json({ error: 'Pack introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.name !== undefined) pack.name = String(body.name).trim();
    if (body.reference !== undefined) pack.reference = String(body.reference).trim();
    if (body.description !== undefined) pack.description = String(body.description);
    if (Array.isArray(body.images)) pack.images = body.images.map(sanitizeImageUrl).filter(Boolean);
    if (Array.isArray(body.items)) {
      pack.items = body.items
        .filter((it: any) => isValidObjectId(it.productId) && Number(it.quantity) > 0)
        .map((it: any) => ({ productId: it.productId, quantity: Math.max(1, Number(it.quantity)) })) as any;
    }
    if (body.usePreassembledStock !== undefined) pack.usePreassembledStock = Boolean(body.usePreassembledStock);
    if (body.preassembledStock !== undefined) pack.preassembledStock = Math.max(0, Number(body.preassembledStock));
    if (body.storePrice !== undefined) pack.storePrice = Math.max(0, roundTnd(Number(body.storePrice)));
    if (body.promoOldPrice !== undefined) {
      pack.promoOldPrice = body.promoOldPrice ? Math.max(0, roundTnd(Number(body.promoOldPrice))) : null;
    }
    if (body.status !== undefined) pack.status = body.status;
    if (body.visibleInStore !== undefined) pack.visibleInStore = Boolean(body.visibleInStore);
    if (body.notes !== undefined) pack.notes = String(body.notes);
    pack.updatedBy = req.staffUser!.id as any;

    await pack.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification d’un pack',
      entityType: 'Pack',
      entityId: String(pack._id),
      entityLabel: pack.name,
    });

    res.json({ item: { ...pack.toObject(), id: String(pack._id) } });
  } catch (err: any) {
    if (err?.code === 11000) return res.status(409).json({ error: 'Référence pack déjà existante.' });
    res.status(500).json({ error: 'Erreur lors de la mise à jour du pack.' });
  }
});

// ================= SETTINGS & DYNAMIC LIST OPTIONS =================

const DEFAULT_DISCOVERY_SOURCES = ['Facebook', 'TikTok', 'Instagram', 'Site Web', 'WhatsApp', 'Grossiste', 'Autre'];
const DEFAULT_CLIENT_STATUSES = ['Nouveau', 'Contacté', 'Intéressé', 'Client régulier', 'Non intéressé'];
const DEFAULT_INTERACTION_STATUSES = [
  'Première prise de contact',
  'Intéressé',
  'Prix proposé',
  'En attente',
  'À recontacter',
  'Vente confirmée',
  'Non intéressé',
  'Annulé',
];
const DEFAULT_PAYMENT_STATUSES = ['Non payé', 'Partiellement payé', 'Payé', 'Autre'];

function cleanStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.map((s) => String(s || '').trim()).filter(Boolean)));
}

function resolveOptionList(stored: unknown, fallback: string[]): string[] {
  const cleaned = cleanStringArray(stored);
  return cleaned.length > 0 ? cleaned : fallback;
}

router.get('/options', async (_req, res) => {
  const settings = await getOrCreateStoreSettings();
  res.json({
    discoverySources: resolveOptionList(settings.customDiscoverySources, DEFAULT_DISCOVERY_SOURCES),
    clientStatuses: resolveOptionList(settings.customClientStatuses, DEFAULT_CLIENT_STATUSES),
    interactionStatuses: resolveOptionList(settings.customInteractionStatuses, DEFAULT_INTERACTION_STATUSES),
    paymentStatuses: resolveOptionList(settings.customPaymentStatuses, DEFAULT_PAYMENT_STATUSES),
  });
});

router.get('/settings', async (_req, res) => {
  const settings = await getOrCreateStoreSettings();
  res.json({ settings });
});

router.put('/settings', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const setPayload: Record<string, any> = {
      storeName: String(body.storeName || 'MultiShop'),
      currency: 'DT',
      allowNegativeStock: Boolean(body.allowNegativeStock),
      allowCollaboratorViewCost: body.allowCollaboratorViewCost !== false,
      blockBelowMinForCollaborator: body.blockBelowMinForCollaborator !== false,
      aboutText: String(body.aboutText || ''),
      contactPhone: String(body.contactPhone || ''),
      contactEmail: String(body.contactEmail || ''),
      contactAddress: String(body.contactAddress || ''),
    };

    if (body.logoUrl !== undefined) {
      setPayload.logoUrl = sanitizeImageUrl(body.logoUrl);
    }
    if (Array.isArray(body.heroSlides)) {
      setPayload.heroSlides = body.heroSlides
        .map((s: any) => ({
          badge: String(s?.badge || '').trim(),
          titleStart: String(s?.titleStart || '').trim(),
          titleHighlight: String(s?.titleHighlight || '').trim(),
          subtitle: String(s?.subtitle || '').trim(),
          ctaLabel: String(s?.ctaLabel || 'Voir nos produits').trim(),
          ctaTo:
            typeof s?.ctaTo === 'string' && s.ctaTo.startsWith('/')
              ? s.ctaTo
              : sanitizeExternalUrl(s?.ctaTo) || '/produits',
          image: sanitizeImageUrl(s?.image),
        }))
        .filter((s: any) => s.titleStart || s.titleHighlight || s.image);
    }

    if (body.customDiscoverySources !== undefined) {
      setPayload.customDiscoverySources = cleanStringArray(body.customDiscoverySources);
    }
    if (body.customClientStatuses !== undefined) {
      setPayload.customClientStatuses = cleanStringArray(body.customClientStatuses);
    }
    if (body.customInteractionStatuses !== undefined) {
      setPayload.customInteractionStatuses = cleanStringArray(body.customInteractionStatuses);
    }
    if (body.customPaymentStatuses !== undefined) {
      setPayload.customPaymentStatuses = cleanStringArray(body.customPaymentStatuses);
    }

    const updated = await StoreSettings.findOneAndUpdate(
      { singletonKey: 'default' },
      { $set: setPayload },
      { upsert: true, new: true }
    );

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Mise à jour des paramètres généraux',
      entityType: 'StoreSettings',
      entityId: String(updated._id),
      entityLabel: 'Paramètres MultiShop',
    });

    res.json({ settings: updated });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la sauvegarde des paramètres.' });
  }
});

// ================= DATABASE DIAGNOSTIC, SEED & JSON IMPORT/EXPORT (SUPER ADMIN) =================

router.get('/database/status', requireSuperAdmin, async (_req, res) => {
  try {
    const { stats, totalDocuments } = await getDatabaseCollectionStats();
    res.json({
      db: getDbStatus(),
      stats,
      totalDocuments,
    });
  } catch {
    res.status(500).json({ error: 'Impossible de lire le statut de la base multishopnews.' });
  }
});

router.post('/database/import-seed', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await seedMultishopnewsFromFile({
      force: true,
      superAdminId: req.staffUser!.id,
    });
    if (!result.seeded) {
      return res.status(404).json({ error: result.reason || 'Fichier multishopnews.json indisponible.' });
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Réinitialisation depuis multishopnews.json',
      entityType: 'StoreSettings',
      entityId: 'multishopnews',
      entityLabel: 'Base multishopnews',
      details: `${Object.values(result.counts).reduce((a, b) => a + b, 0)} document(s) importé(s)`,
    });

    const { stats, totalDocuments } = await getDatabaseCollectionStats();
    res.json({
      ok: true,
      counts: result.counts,
      db: getDbStatus(),
      stats,
      totalDocuments,
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erreur lors de l’import de multishopnews.json.' });
  }
});

router.post('/database/import-json', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const rawPayload = req.body;
    const result = await seedMultishopnewsFromPayload(rawPayload, {
      superAdminId: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Import JSON personnalisé dans multishopnews',
      entityType: 'StoreSettings',
      entityId: 'multishopnews',
      entityLabel: 'Base multishopnews',
      details: `${Object.values(result.counts).reduce((a, b) => a + b, 0)} document(s) importé(s)`,
    });

    const { stats, totalDocuments } = await getDatabaseCollectionStats();
    res.json({
      ok: true,
      counts: result.counts,
      db: getDbStatus(),
      stats,
      totalDocuments,
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Fichier JSON invalide pour multishopnews.' });
  }
});

router.get('/database/export', requireSuperAdmin, async (_req, res) => {
  try {
    const payload = await exportMultishopnewsPayload();
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="multishopnews-backup-${dateStamp}.json"`
    );
    res.send(JSON.stringify(payload, null, 2));
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’export JSON de la base.' });
  }
});

export default router;
