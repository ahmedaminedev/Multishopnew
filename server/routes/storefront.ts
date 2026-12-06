import { Router } from 'express';
import mongoose from 'mongoose';
import {
  AgeRange,
  Category,
  Pack,
  Product,
  ProductType,
  StoreCustomer,
  StoreOrder,
  User,
} from '../models.ts';
import {
  type AuthenticatedRequest,
  createCustomerMiddleware,
  createStaffMiddleware,
  escapeRegex,
  isValidObjectId,
  sanitizeInput,
} from '../security.ts';
import { getOrCreateStoreSettings, roundTnd } from '../pricing.ts';
import { logActivity } from '../services/activityService.ts';
import {
  adjustProductStock,
  applyPackStockAction,
  getPackMaxAvailable,
} from '../services/stockService.ts';

const router = Router();
const requireCustomer = createCustomerMiddleware(StoreCustomer);
const requireStaff = createStaffMiddleware(User);

function serializePublicProduct(p: any) {
  const promoDiscount =
    p.promoOldPrice && p.promoOldPrice > p.storePrice
      ? Math.round(((p.promoOldPrice - p.storePrice) / p.promoOldPrice) * 100)
      : 0;
  return {
    id: String(p._id),
    name: p.name,
    reference: p.reference,
    images: p.images || [],
    shortDescription: p.shortDescription || '',
    description: p.description || '',
    posterImage: p.posterImage || '',
    highlights: Array.isArray(p.highlights) ? p.highlights : [],
    videoUrl: p.videoUrl || '',
    faqs: Array.isArray(p.faqs)
      ? p.faqs.map((f: any) => ({ question: f.question || '', answer: f.answer || '' }))
      : [],
    similarProductIds: Array.isArray(p.similarProductIds)
      ? p.similarProductIds.map((id: any) => String(id))
      : [],
    type: p.typeId ? { id: String(p.typeId._id || p.typeId), name: p.typeId.name } : null,
    category: p.categoryId
      ? { id: String(p.categoryId._id || p.categoryId), name: p.categoryId.name }
      : null,
    ageRange: p.ageRangeId ? { id: String(p.ageRangeId._id || p.ageRangeId), label: p.ageRangeId.label } : null,
    storePrice: p.storePrice,
    promoOldPrice: p.promoOldPrice || null,
    promoDiscount,
    isHotPromo: Boolean(p.isHotPromo || promoDiscount > 0),
    inStock: (Number(p.stockAvailable) || 0) > 0,
    availableQty: Math.max(0, Number(p.stockAvailable) || 0),
  };
}

// ================= PUBLIC STOREFRONT =================

router.get('/public/home', async (_req, res) => {
  try {
    const [settings, types, categories, ageRanges, promoProducts, latestProducts, packs] = await Promise.all([
      getOrCreateStoreSettings(),
      ProductType.find({ isActive: true, isArchived: false }).sort({ sortOrder: 1, name: 1 }).lean(),
      Category.find({ isActive: true, isArchived: false }).populate('typeId', 'name').sort({ name: 1 }).lean(),
      AgeRange.find({ isActive: true, isArchived: false }).sort({ minAge: 1, label: 1 }).lean(),
      Product.find({
        visibleInStore: true,
        status: 'Actif',
        $or: [{ isHotPromo: true }, { promoOldPrice: { $gt: 0 } }],
      })
        .populate('typeId', 'name')
        .populate('categoryId', 'name')
        .populate('ageRangeId', 'label')
        .sort({ updatedAt: -1 })
        .limit(12)
        .lean(),
      Product.find({ visibleInStore: true, status: 'Actif' })
        .populate('typeId', 'name')
        .populate('categoryId', 'name')
        .populate('ageRangeId', 'label')
        .sort({ createdAt: -1 })
        .limit(16)
        .lean(),
      Pack.find({ visibleInStore: true, status: 'Actif' })
        .populate('items.productId', 'name images storePrice stockAvailable status')
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
    ]);

    const enrichedPacks = await Promise.all(
      packs.map(async (pk: any) => {
        const availableQty = await getPackMaxAvailable(pk);
        const promoDiscount =
          pk.promoOldPrice && pk.promoOldPrice > pk.storePrice
            ? Math.round(((pk.promoOldPrice - pk.storePrice) / pk.promoOldPrice) * 100)
            : 0;
        return {
          id: String(pk._id),
          name: pk.name,
          reference: pk.reference,
          description: pk.description,
          images: pk.images || [],
          storePrice: pk.storePrice,
          promoOldPrice: pk.promoOldPrice || null,
          promoDiscount,
          inStock: availableQty > 0,
          availableQty,
          items: (pk.items || []).map((it: any) => ({
            name: it.productId?.name || 'Produit',
            quantity: it.quantity,
            image: it.productId?.images?.[0] || '',
          })),
        };
      })
    );

    res.json({
      settings: {
        storeName: settings.storeName,
        logoUrl: settings.logoUrl || '',
        heroSlides: Array.isArray(settings.heroSlides) ? settings.heroSlides : [],
        currency: settings.currency,
        aboutText: settings.aboutText,
        contactPhone: settings.contactPhone,
        contactEmail: settings.contactEmail,
        contactAddress: settings.contactAddress,
      },
      types: types.map((t: any) => ({ ...t, id: String(t._id) })),
      categories: categories.map((c: any) => ({ ...c, id: String(c._id) })),
      ageRanges: ageRanges.map((a: any) => ({ ...a, id: String(a._id) })),
      promoProducts: promoProducts.map(serializePublicProduct),
      products: latestProducts.map(serializePublicProduct),
      packs: enrichedPacks,
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement de la boutique.' });
  }
});

router.get('/public/products', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const typeId = String(req.query.typeId || '');
    const categoryId = String(req.query.categoryId || '');
    const ageRangeId = String(req.query.ageRangeId || '');
    const promoOnly = req.query.promo === 'true';
    const inStockOnly = req.query.inStock === 'true';
    const sort = String(req.query.sort || 'newest');

    const filter: any = { visibleInStore: true, status: 'Actif' };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { description: rx }, { reference: rx }];
    }
    if (isValidObjectId(typeId)) filter.typeId = typeId;
    if (isValidObjectId(categoryId)) filter.categoryId = categoryId;
    if (isValidObjectId(ageRangeId)) filter.ageRangeId = ageRangeId;
    if (promoOnly) filter.$or = [{ isHotPromo: true }, { promoOldPrice: { $gt: 0 } }];
    if (inStockOnly) filter.stockAvailable = { $gt: 0 };

    const sortSpec: any =
      sort === 'price_asc'
        ? { storePrice: 1, createdAt: -1 }
        : sort === 'price_desc'
        ? { storePrice: -1, createdAt: -1 }
        : { createdAt: -1 };

    const items = await Product.find(filter)
      .populate('typeId', 'name')
      .populate('categoryId', 'name')
      .populate('ageRangeId', 'label')
      .sort(sortSpec)
      .lean();

    res.json({ items: items.map(serializePublicProduct) });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la recherche produits.' });
  }
});

router.get('/public/products/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Produit invalide.' });
    const p = await Product.findOne({ _id: req.params.id, visibleInStore: true, status: 'Actif' })
      .populate('typeId', 'name')
      .populate('categoryId', 'name')
      .populate('ageRangeId', 'label')
      .lean();
    if (!p) return res.status(404).json({ error: 'Produit introuvable ou indisponible.' });

    const manualIds = Array.isArray((p as any).similarProductIds)
      ? (p as any).similarProductIds.map((id: any) => String(id)).filter((id: string) => id !== String(p._id))
      : [];

    let similarDocs: any[] = [];
    if (manualIds.length > 0) {
      const found = await Product.find({
        _id: { $in: manualIds },
        visibleInStore: true,
        status: 'Actif',
      })
        .populate('typeId', 'name')
        .populate('categoryId', 'name')
        .populate('ageRangeId', 'label')
        .lean();
      const orderMap = new Map<string, number>(manualIds.map((id: string, i: number) => [id, i]));
      similarDocs = found.sort(
        (a: any, b: any) => (orderMap.get(String(a._id)) ?? 99) - (orderMap.get(String(b._id)) ?? 99)
      );
    }

    if (similarDocs.length < 4) {
      const excludeIds = [p._id, ...similarDocs.map((d: any) => d._id)];
      const fallback = await Product.find({
        _id: { $nin: excludeIds },
        visibleInStore: true,
        status: 'Actif',
        categoryId: (p as any).categoryId?._id || (p as any).categoryId,
      })
        .populate('typeId', 'name')
        .populate('categoryId', 'name')
        .populate('ageRangeId', 'label')
        .sort({ createdAt: -1 })
        .limit(4 - similarDocs.length)
        .lean();
      similarDocs = [...similarDocs, ...fallback];
    }

    res.json({
      item: serializePublicProduct(p),
      similarProducts: similarDocs.slice(0, 4).map(serializePublicProduct),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du produit.' });
  }
});

router.get('/public/packs/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Pack invalide.' });
    const pk = await Pack.findOne({ _id: req.params.id, visibleInStore: true, status: 'Actif' })
      .populate('items.productId', 'name images storePrice stockAvailable status')
      .lean();
    if (!pk) return res.status(404).json({ error: 'Pack introuvable.' });

    const availableQty = await getPackMaxAvailable(pk);
    res.json({
      item: {
        id: String(pk._id),
        name: pk.name,
        reference: pk.reference,
        description: pk.description,
        images: pk.images || [],
        storePrice: pk.storePrice,
        promoOldPrice: pk.promoOldPrice || null,
        inStock: availableQty > 0,
        availableQty,
        items: (pk.items || []).map((it: any) => ({
          id: String(it.productId?._id || ''),
          name: it.productId?.name || 'Produit',
          quantity: it.quantity,
          image: it.productId?.images?.[0] || '',
        })),
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du pack.' });
  }
});

// ================= AUTHENTICATED CUSTOMER CART & WISHLIST =================

async function buildHydratedCart(customerDoc: any) {
  const result: any[] = [];
  for (const row of customerDoc.cart || []) {
    if (row.itemType === 'product') {
      const p = await Product.findOne({
        _id: row.itemId,
        visibleInStore: true,
        status: 'Actif',
      }).lean();
      if (p) {
        const available = Math.max(0, Number(p.stockAvailable) || 0);
        result.push({
          itemType: 'product',
          itemId: String(p._id),
          name: p.name,
          reference: p.reference,
          image: p.images?.[0] || '',
          unitPrice: p.storePrice,
          quantity: row.quantity,
          availableQty: available,
          inStock: available >= row.quantity,
          lineTotal: roundTnd(p.storePrice * row.quantity),
        });
      }
    } else {
      const pk = await Pack.findOne({
        _id: row.itemId,
        visibleInStore: true,
        status: 'Actif',
      }).lean();
      if (pk) {
        const available = await getPackMaxAvailable(pk);
        result.push({
          itemType: 'pack',
          itemId: String(pk._id),
          name: pk.name,
          reference: pk.reference,
          image: pk.images?.[0] || '',
          unitPrice: pk.storePrice,
          quantity: row.quantity,
          availableQty: available,
          inStock: available >= row.quantity,
          lineTotal: roundTnd(pk.storePrice * row.quantity),
        });
      }
    }
  }
  const totalAmount = roundTnd(result.reduce((sum, r) => sum + r.lineTotal, 0));
  return { items: result, totalAmount };
}

router.get('/customer/cart', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const customer = await StoreCustomer.findById(req.customerUser!.id);
  if (!customer) return res.status(404).json({ error: 'Client introuvable.' });
  const cart = await buildHydratedCart(customer);
  res.json(cart);
});

router.post('/customer/cart', requireCustomer, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const itemType = body.itemType === 'pack' ? 'pack' : 'product';
    const itemId = String(body.itemId || '');
    const qtyToAdd = Math.max(1, Number(body.quantity) || 1);
    if (!isValidObjectId(itemId)) return res.status(400).json({ error: 'Article invalide.' });

    const customer = await StoreCustomer.findById(req.customerUser!.id);
    if (!customer) return res.status(404).json({ error: 'Client introuvable.' });

    let availableQty = 0;
    if (itemType === 'product') {
      const p = await Product.findOne({ _id: itemId, visibleInStore: true, status: 'Actif' }).lean();
      if (!p) return res.status(404).json({ error: 'Produit indisponible en boutique.' });
      availableQty = Math.max(0, Number(p.stockAvailable) || 0);
    } else {
      const pk = await Pack.findOne({ _id: itemId, visibleInStore: true, status: 'Actif' }).lean();
      if (!pk) return res.status(404).json({ error: 'Pack indisponible en boutique.' });
      availableQty = await getPackMaxAvailable(pk);
    }

    const existing = customer.cart.find(
      (c: any) => c.itemType === itemType && String(c.itemId) === itemId
    );
    const nextQty = (existing ? existing.quantity : 0) + qtyToAdd;

    if (availableQty < nextQty) {
      return res.status(400).json({
        error:
          availableQty === 0
            ? 'Ce produit est actuellement en rupture de stock.'
            : `Stock insuffisant : seulement ${availableQty} unité(s) disponible(s).`,
      });
    }

    if (existing) {
      existing.quantity = nextQty;
    } else {
      customer.cart.push({ itemType, itemId: itemId as any, quantity: nextQty });
    }
    await customer.save();

    const cart = await buildHydratedCart(customer);
    res.json(cart);
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’ajout au panier.' });
  }
});

router.patch('/customer/cart', requireCustomer, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const itemType = body.itemType === 'pack' ? 'pack' : 'product';
    const itemId = String(body.itemId || '');
    const quantity = Number(body.quantity) || 0;

    const customer = await StoreCustomer.findById(req.customerUser!.id);
    if (!customer) return res.status(404).json({ error: 'Client introuvable.' });

    if (quantity <= 0) {
      customer.cart = customer.cart.filter(
        (c: any) => !(c.itemType === itemType && String(c.itemId) === itemId)
      ) as any;
      await customer.save();
      return res.json(await buildHydratedCart(customer));
    }

    let availableQty = 0;
    if (itemType === 'product') {
      const p = await Product.findOne({ _id: itemId, visibleInStore: true, status: 'Actif' }).lean();
      availableQty = p ? Math.max(0, Number(p.stockAvailable) || 0) : 0;
    } else {
      const pk = await Pack.findOne({ _id: itemId, visibleInStore: true, status: 'Actif' }).lean();
      availableQty = pk ? await getPackMaxAvailable(pk) : 0;
    }

    if (availableQty < quantity) {
      return res.status(400).json({
        error: `Quantité indisponible en stock (maximum disponible : ${availableQty}).`,
      });
    }

    const existing = customer.cart.find(
      (c: any) => c.itemType === itemType && String(c.itemId) === itemId
    );
    if (existing) existing.quantity = quantity;
    await customer.save();

    res.json(await buildHydratedCart(customer));
  } catch {
    res.status(500).json({ error: 'Erreur lors de la modification du panier.' });
  }
});

router.delete('/customer/cart/:itemType/:itemId', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const customer = await StoreCustomer.findById(req.customerUser!.id);
  if (!customer) return res.status(404).json({ error: 'Client introuvable.' });
  customer.cart = customer.cart.filter(
    (c: any) => !(c.itemType === req.params.itemType && String(c.itemId) === req.params.itemId)
  ) as any;
  await customer.save();
  res.json(await buildHydratedCart(customer));
});

router.get('/customer/wishlist', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const customer = await StoreCustomer.findById(req.customerUser!.id).lean();
  res.json({ wishlist: (customer?.wishlist || []).map((id: any) => String(id)) });
});

router.post('/customer/wishlist/toggle', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const productId = String(req.body?.productId || '');
  if (!isValidObjectId(productId)) return res.status(400).json({ error: 'Produit invalide.' });
  const customer = await StoreCustomer.findById(req.customerUser!.id);
  if (!customer) return res.status(404).json({ error: 'Client introuvable.' });

  const idx = customer.wishlist.findIndex((id: any) => String(id) === productId);
  if (idx >= 0) customer.wishlist.splice(idx, 1);
  else customer.wishlist.push(productId as any);
  await customer.save();
  res.json({ wishlist: customer.wishlist.map((id: any) => String(id)) });
});

// ================= ORDER HELPERS (ONGOING & DUPLICATE DETECTION) =================

function normalizePhone(phone: unknown): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length > 8 && digits.startsWith('216')) {
    return digits.slice(3);
  }
  return digits || String(phone || '').trim().toLowerCase();
}

function getItemsSignature(items: any[]): string {
  return (items || [])
    .map((it: any) => `${it.itemType}:${String(it.itemId)}:${Number(it.quantity) || 1}`)
    .sort()
    .join('|');
}

function isOrderOngoing(order: any): boolean {
  if (order.status === 'Annulée') return false;
  if (order.courierStatus === 'Retour') return false;
  if (order.deliveryStatus === 'Livrée au client' || order.deliveryStatus === 'Retour') return false;
  return order.status === 'En cours' || order.status === 'Confirmée (par tél)';
}

const ALLOWED_ORDER_SOURCES = ['Site Web', 'Facebook', 'TikTok', 'Instagram', 'WhatsApp', 'Autre'];

function normalizeOrderSource(raw: unknown, fallback = 'Site Web'): string {
  const val = String(raw || '').trim();
  if (ALLOWED_ORDER_SOURCES.includes(val)) return val;
  const lower = val.toLowerCase();
  if (lower === 'facebook' || lower === 'fb') return 'Facebook';
  if (lower === 'tiktok' || lower === 'tt') return 'TikTok';
  if (lower === 'instagram' || lower === 'ig' || lower === 'insta') return 'Instagram';
  if (lower === 'whatsapp' || lower === 'wa') return 'WhatsApp';
  if (lower === 'site' || lower === 'site web' || lower === 'web' || lower === 'website') return 'Site Web';
  return fallback;
}

function groupOngoingDuplicateOrders(ongoingList: any[]) {
  const n = ongoingList.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const phoneIdx = new Map<string, number>();
  const customerIdx = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const ord = ongoingList[i];
    const phone = ord.normalizedPhone || normalizePhone(ord.customerPhone);
    if (phone) {
      if (phoneIdx.has(phone)) unite(i, phoneIdx.get(phone)!);
      else phoneIdx.set(phone, i);
    }
    if (ord.customerId) {
      const cid = String(ord.customerId);
      if (customerIdx.has(cid)) unite(i, customerIdx.get(cid)!);
      else customerIdx.set(cid, i);
    }
  }

  const buckets = new Map<number, any[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!buckets.has(root)) buckets.set(root, []);
    buckets.get(root)!.push(ongoingList[i]);
  }

  const activeDuplicateGroups: any[] = [];
  for (const group of buckets.values()) {
    if (group.length < 2) continue;
    const sigs = group.map((g) => getItemsSignature(g.items));
    const exactMatch = new Set(sigs).size < sigs.length;
    const sources = Array.from(new Set(group.map((g) => g.source || 'Site Web')));
    const hasUnreviewed = group.some((g) => !g.duplicateReviewed);
    const key =
      group[0].normalizedPhone ||
      normalizePhone(group[0].customerPhone) ||
      String(group[0].customerId || group[0]._id);

    activeDuplicateGroups.push({
      key,
      customerName: group[0].customerName,
      customerPhone: group[0].customerPhone,
      exactMatch,
      differentSources: sources.length > 1,
      sources,
      hasUnreviewed,
      orders: group.map((o: any) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        source: o.source || 'Site Web',
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        totalAmount: o.totalAmount,
        status: o.status,
        courierStatus: o.courierStatus || 'Pas encore prise par le livreur',
        deliveryStatus: o.deliveryStatus || 'En cours de livraison',
        createdAt: o.createdAt,
        items: o.items,
        duplicateReviewed: Boolean(o.duplicateReviewed),
      })),
    });
  }

  return activeDuplicateGroups;
}

async function detectOrderDuplicatesFor(orderDoc: any) {
  const normPhone = normalizePhone(orderDoc.customerPhone);
  const ongoing = await StoreOrder.find({
    _id: { $ne: orderDoc._id },
    $or: [
      ...(normPhone ? [{ normalizedPhone: normPhone }] : []),
      ...(orderDoc.customerId ? [{ customerId: orderDoc.customerId }] : []),
    ],
  })
    .sort({ createdAt: -1 })
    .lean();

  const activeSiblings = ongoing.filter(isOrderOngoing);
  if (activeSiblings.length === 0) return null;

  const targetSig = getItemsSignature(orderDoc.items);
  const exactMatch = activeSiblings.some((s) => getItemsSignature(s.items) === targetSig);
  const sources = Array.from(
    new Set([orderDoc.source || 'Site Web', ...activeSiblings.map((s: any) => s.source || 'Site Web')])
  );

  return {
    hasDuplicateOrMulti: true,
    exactMatch,
    differentSources: sources.length > 1,
    sources,
    relatedOrders: [orderDoc, ...activeSiblings].map((o: any) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      source: o.source || 'Site Web',
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      totalAmount: o.totalAmount,
      status: o.status,
      courierStatus: o.courierStatus,
      deliveryStatus: o.deliveryStatus,
      createdAt: o.createdAt,
      items: o.items,
      duplicateReviewed: Boolean(o.duplicateReviewed),
    })),
  };
}

// ================= CUSTOMER CHECKOUT & ORDERS =================

router.get('/customer/orders', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const orders = await StoreOrder.find({ customerId: req.customerUser!.id })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items: orders.map((o: any) => ({ ...o, id: String(o._id) })) });
});

router.post('/customer/orders', requireCustomer, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const customerName = String(body.customerName || `${req.customerUser!.firstName} ${req.customerUser!.lastName}`).trim();
    const customerPhone = String(body.customerPhone || req.customerUser!.phone).trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const city = String(body.city || '').trim();
    const deliveryNotes = String(body.deliveryNotes || '').trim();
    const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : null;

    if (!customerName || !customerPhone || !deliveryAddress) {
      return res.status(400).json({
        error: 'Nom, téléphone et adresse de livraison complète sont obligatoires.',
      });
    }

    if (idempotencyKey) {
      const existing = await StoreOrder.findOne({ idempotencyKey }).lean();
      if (existing) {
        return res.json({ item: { ...existing, id: String(existing._id) }, deduplicated: true });
      }
    }

    const customer = await StoreCustomer.findById(req.customerUser!.id);
    if (!customer) return res.status(404).json({ error: 'Client introuvable.' });

    const cart = await buildHydratedCart(customer);
    if (cart.items.length === 0) {
      return res.status(400).json({ error: 'Votre panier est vide.' });
    }

    for (const item of cart.items) {
      if (!item.inStock || item.availableQty < item.quantity) {
        return res.status(400).json({
          error: `Stock insuffisant pour "${item.name}" (disponible : ${item.availableQty}).`,
        });
      }
    }

    const orderNumber = `CMD-${Date.now().toString(36).toUpperCase()}`;
    const source = normalizeOrderSource(body.source, 'Site Web');
    const order = await StoreOrder.create({
      orderNumber,
      customerId: customer._id,
      customerName,
      customerPhone,
      normalizedPhone: normalizePhone(customerPhone),
      deliveryAddress,
      city,
      deliveryNotes,
      source,
      paymentMethod: 'cash_on_delivery',
      items: cart.items.map((it) => ({
        itemType: it.itemType,
        itemId: it.itemId,
        name: it.name,
        reference: it.reference,
        image: it.image,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalPrice: it.lineTotal,
      })),
      totalAmount: cart.totalAmount,
      status: 'En cours',
      courierStatus: 'Pas encore prise par le livreur',
      deliveryStatus: 'En cours de livraison',
      stockState: 'none',
      duplicateReviewed: false,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });

    // Clear cart & save customer delivery defaults
    customer.cart = [] as any;
    if (!customer.address) customer.address = deliveryAddress;
    if (!customer.city && city) customer.city = city;
    await customer.save();

    await logActivity({
      actorType: 'customer',
      actorId: String(customer._id),
      actorName: customerName,
      actorRole: 'customer',
      action: 'Nouvelle commande boutique',
      entityType: 'StoreOrder',
      entityId: String(order._id),
      entityLabel: orderNumber,
      details: `Source: ${source} · Total: ${cart.totalAmount} DT (${cart.items.length} article(s))`,
    });

    res.status(201).json({ item: { ...order.toObject(), id: String(order._id) } });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Cette commande a déjà été enregistrée.' });
    }
    res.status(500).json({ error: 'Erreur lors de la validation de la commande.' });
  }
});

// ================= BACK OFFICE STORE ORDERS WORKFLOW =================

router.get('/admin/orders', requireStaff, async (req, res) => {
  try {
    const status = String(req.query.status || '');
    const source = String(req.query.source || '');
    const q = String(req.query.q || '').trim();
    const filter: any = {};
    if (status) {
      if (status === 'Retour') {
        filter.$or = [{ courierStatus: 'Retour' }, { deliveryStatus: 'Retour' }];
      } else if (status === 'Livrée au client') {
        filter.status = 'Confirmée (par tél)';
        filter.deliveryStatus = 'Livrée au client';
      } else {
        filter.status = status;
      }
    }
    if (source) filter.source = source;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$and = [
        ...(filter.$and || []),
        { $or: [{ orderNumber: rx }, { customerName: rx }, { customerPhone: rx }] },
      ];
    }

    const [items, allOngoing] = await Promise.all([
      StoreOrder.find(filter).sort({ createdAt: -1 }).lean(),
      StoreOrder.find({
        status: { $in: ['En cours', 'Confirmée (par tél)'] },
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const ongoingList = allOngoing.filter(isOrderOngoing);
    const activeDuplicateGroups = groupOngoingDuplicateOrders(ongoingList);

    const groupByOrderId = new Map<string, any>();
    for (const grp of activeDuplicateGroups) {
      for (const o of grp.orders) {
        groupByOrderId.set(o.id, grp);
      }
    }

    const enrichedItems = items.map((o: any) => {
      const id = String(o._id);
      const grp = groupByOrderId.get(id) || null;
      return {
        ...o,
        id,
        source: o.source || 'Site Web',
        courierStatus: o.courierStatus || 'Pas encore prise par le livreur',
        deliveryStatus: o.deliveryStatus || 'En cours de livraison',
        duplicateGroup: grp,
      };
    });

    res.json({
      items: enrichedItems,
      activeDuplicateGroups,
      unreviewedAlertCount: activeDuplicateGroups.filter((g) => g.hasUnreviewed).length,
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des commandes boutique.' });
  }
});

// Create manual order from Facebook / TikTok / Instagram / Site Web in Back Office (COD only)
router.post('/admin/orders', requireStaff, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const city = String(body.city || '').trim();
    const deliveryNotes = String(body.deliveryNotes || '').trim();
    const allowedSources = ['Site Web', 'Facebook', 'TikTok', 'Instagram', 'WhatsApp', 'Autre'];
    const source = allowedSources.includes(body.source) ? body.source : 'Facebook';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerPhone || !deliveryAddress) {
      return res.status(400).json({
        error: 'Nom client, téléphone et adresse de livraison sont obligatoires.',
      });
    }
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Veuillez ajouter au moins un produit ou pack.' });
    }

    const resolvedItems: any[] = [];
    for (const row of rawItems) {
      const itemType = row.itemType === 'pack' ? 'pack' : 'product';
      const itemId = String(row.itemId || '');
      const quantity = Math.max(1, Number(row.quantity) || 1);
      if (!isValidObjectId(itemId)) {
        return res.status(400).json({ error: 'Article invalide dans la commande.' });
      }
      if (itemType === 'product') {
        const p = await Product.findById(itemId).lean();
        if (!p) return res.status(404).json({ error: 'Produit introuvable.' });
        const unitPrice = body.allowCustomPrice && Number(row.unitPrice) > 0 ? roundTnd(Number(row.unitPrice)) : p.storePrice;
        resolvedItems.push({
          itemType: 'product',
          itemId: p._id,
          name: p.name,
          reference: p.reference,
          image: p.images?.[0] || '',
          quantity,
          unitPrice,
          totalPrice: roundTnd(unitPrice * quantity),
        });
      } else {
        const pk = await Pack.findById(itemId).lean();
        if (!pk) return res.status(404).json({ error: 'Pack introuvable.' });
        const unitPrice = body.allowCustomPrice && Number(row.unitPrice) > 0 ? roundTnd(Number(row.unitPrice)) : pk.storePrice;
        resolvedItems.push({
          itemType: 'pack',
          itemId: pk._id,
          name: pk.name,
          reference: pk.reference,
          image: pk.images?.[0] || '',
          quantity,
          unitPrice,
          totalPrice: roundTnd(unitPrice * quantity),
        });
      }
    }

    const totalAmount = roundTnd(resolvedItems.reduce((s, it) => s + it.totalPrice, 0));
    const orderNumber = `CMD-${Date.now().toString(36).toUpperCase()}`;

    const order = await StoreOrder.create({
      orderNumber,
      customerId: null,
      customerName,
      customerPhone,
      normalizedPhone: normalizePhone(customerPhone),
      deliveryAddress,
      city,
      deliveryNotes,
      source,
      paymentMethod: 'cash_on_delivery',
      items: resolvedItems,
      totalAmount,
      status: 'En cours',
      courierStatus: 'Pas encore prise par le livreur',
      deliveryStatus: 'En cours de livraison',
      stockState: 'none',
      duplicateReviewed: false,
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création commande client (Back Office)',
      entityType: 'StoreOrder',
      entityId: String(order._id),
      entityLabel: orderNumber,
      details: `Source: ${source} · Client: ${customerName} (${customerPhone}) · Total: ${totalAmount} DT`,
    });

    const duplicateAlert = await detectOrderDuplicatesFor(order.toObject());
    res.status(201).json({
      item: { ...order.toObject(), id: String(order._id) },
      duplicateAlert,
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création de la commande.' });
  }
});

router.post('/admin/orders/:id/mark-reviewed', requireStaff, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const order = await StoreOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

    const normPhone = order.normalizedPhone || normalizePhone(order.customerPhone);
    await StoreOrder.updateMany(
      {
        $or: [
          { _id: order._id },
          ...(normPhone ? [{ normalizedPhone: normPhone }] : []),
          ...(order.customerId ? [{ customerId: order.customerId }] : []),
        ],
      },
      { $set: { duplicateReviewed: true } }
    );

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la validation de vérification.' });
  }
});

// Helper to apply atomic stock transitions on StoreOrder
async function syncOrderStockState(
  order: any,
  desiredStockState: 'none' | 'reserved' | 'deducted' | 'released',
  movementLabel: string,
  actor: { userId: string; userName: string }
) {
  const current = order.stockState || 'none';
  if (current === desiredStockState) return;

  if (desiredStockState === 'reserved' && (current === 'none' || current === 'released')) {
    for (const item of order.items) {
      if (item.itemType === 'product') {
        await adjustProductStock({
          productId: String(item.itemId),
          deltaAvailable: -item.quantity,
          deltaReserved: item.quantity,
          movementType: 'Réservation',
          reason: `Réservation commande ${order.orderNumber}`,
          referenceType: 'StoreOrder',
          referenceId: String(order._id),
          referenceLabel: order.orderNumber,
          actor,
        });
      } else {
        await applyPackStockAction({
          packId: String(item.itemId),
          packQty: item.quantity,
          action: 'reserve',
          reason: `Réservation commande ${order.orderNumber}`,
          referenceType: 'StoreOrder',
          referenceId: String(order._id),
          referenceLabel: order.orderNumber,
          actor,
        });
      }
    }
    order.stockState = 'reserved';
  } else if (desiredStockState === 'deducted') {
    if (current === 'reserved') {
      for (const item of order.items) {
        if (item.itemType === 'product') {
          await adjustProductStock({
            productId: String(item.itemId),
            deltaAvailable: 0,
            deltaReserved: -item.quantity,
            movementType: 'Vente',
            reason: `Livraison client commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: String(item.itemId),
            packQty: item.quantity,
            action: 'deduct_from_reserved',
            reason: `Livraison client commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        }
      }
      order.stockState = 'deducted';
    } else if (current === 'none' || current === 'released') {
      for (const item of order.items) {
        if (item.itemType === 'product') {
          await adjustProductStock({
            productId: String(item.itemId),
            deltaAvailable: -item.quantity,
            movementType: 'Vente',
            reason: `Livraison client commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: String(item.itemId),
            packQty: item.quantity,
            action: 'deduct_from_available',
            reason: `Livraison client commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        }
      }
      order.stockState = 'deducted';
    }
  } else if (desiredStockState === 'released') {
    const isReturn = movementLabel === 'Retour';
    if (current === 'reserved') {
      for (const item of order.items) {
        if (item.itemType === 'product') {
          await adjustProductStock({
            productId: String(item.itemId),
            deltaAvailable: item.quantity,
            deltaReserved: -item.quantity,
            movementType: isReturn ? 'Retour' : 'Libération de réservation',
            reason: `${movementLabel} commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: String(item.itemId),
            packQty: item.quantity,
            action: 'release',
            reason: `${movementLabel} commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        }
      }
      order.stockState = 'released';
    } else if (current === 'deducted') {
      for (const item of order.items) {
        if (item.itemType === 'product') {
          await adjustProductStock({
            productId: String(item.itemId),
            deltaAvailable: item.quantity,
            movementType: isReturn ? 'Retour' : 'Annulation de vente',
            reason: `${movementLabel} commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: String(item.itemId),
            packQty: item.quantity,
            action: 'restock_cancel',
            reason: `${movementLabel} commande ${order.orderNumber}`,
            referenceType: 'StoreOrder',
            referenceId: String(order._id),
            referenceLabel: order.orderNumber,
            actor,
          });
        }
      }
      order.stockState = 'released';
    }
  }
}

router.patch('/admin/orders/:id/status', requireStaff, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const order = await StoreOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

    const body = sanitizeInput(req.body || {});
    const oldSnapshot = {
      status: order.status,
      courierStatus: order.courierStatus,
      deliveryStatus: order.deliveryStatus,
    };

    const nextStatus = body.status !== undefined ? body.status : order.status;
    let nextCourier = body.courierStatus !== undefined ? body.courierStatus : order.courierStatus;
    let nextDelivery = body.deliveryStatus !== undefined ? body.deliveryStatus : order.deliveryStatus;

    if (!['En cours', 'Confirmée (par tél)', 'Annulée'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Statut principal de commande invalide.' });
    }
    if (!['Pas encore prise par le livreur', 'Prise par le livreur', 'Retour'].includes(nextCourier)) {
      return res.status(400).json({ error: 'Statut livreur invalide.' });
    }
    if (!['En cours de livraison', 'Livrée au client', 'Retour'].includes(nextDelivery)) {
      return res.status(400).json({ error: 'Statut de livraison invalide.' });
    }

    if (body.courierStatus !== undefined && nextStatus !== 'Confirmée (par tél)') {
      return res.status(400).json({
        error: 'La prise en charge livreur est uniquement disponible pour les commandes confirmées par téléphone.',
      });
    }
    if (
      body.deliveryStatus !== undefined &&
      (nextStatus !== 'Confirmée (par tél)' ||
        !['Prise par le livreur', 'Retour'].includes(nextCourier))
    ) {
      return res.status(400).json({
        error: 'Le suivi de livraison est uniquement disponible après prise en charge par le livreur.',
      });
    }

    // Linked automatic rules:
    // 1. If deliveryStatus becomes 'Retour' -> courierStatus ('l'ancien état') automatically receives 'Retour'
    if (body.deliveryStatus === 'Retour') {
      nextCourier = 'Retour';
    }
    // 2. If courierStatus is set directly to 'Retour' -> deliveryStatus also reflects 'Retour'
    if (body.courierStatus === 'Retour') {
      nextDelivery = 'Retour';
    }
    // 3. If courierStatus moves back from 'Retour' -> reset deliveryStatus to 'En cours de livraison'
    if (
      (body.courierStatus === 'Prise par le livreur' ||
        body.courierStatus === 'Pas encore prise par le livreur') &&
      nextDelivery === 'Retour'
    ) {
      nextDelivery = 'En cours de livraison';
    }
    // 4. If status returns to 'En cours', reset sub-statuses cleanly
    if (nextStatus === 'En cours') {
      nextCourier = 'Pas encore prise par le livreur';
      nextDelivery = 'En cours de livraison';
    }

    if (body.notes !== undefined) order.notes = String(body.notes);

    const actor = { userId: req.staffUser!.id, userName: req.staffUser!.name };

    // Determine target stock state cleanly
    if (nextStatus === 'Annulée') {
      await syncOrderStockState(order, 'released', 'Annulation', actor);
    } else if (nextStatus === 'En cours') {
      await syncOrderStockState(order, 'released', 'Remise en cours', actor);
    } else if (nextStatus === 'Confirmée (par tél)') {
      if (nextCourier === 'Retour' || nextDelivery === 'Retour') {
        await syncOrderStockState(order, 'released', 'Retour', actor);
      } else if (nextCourier === 'Prise par le livreur' && nextDelivery === 'Livrée au client') {
        await syncOrderStockState(order, 'deducted', 'Livraison', actor);
      } else {
        await syncOrderStockState(order, 'reserved', 'Confirmation', actor);
      }
    }

    order.status = nextStatus;
    order.courierStatus = nextCourier;
    order.deliveryStatus = nextDelivery;
    await order.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Mise à jour workflow commande client',
      entityType: 'StoreOrder',
      entityId: String(order._id),
      entityLabel: order.orderNumber,
      oldValue: oldSnapshot,
      newValue: {
        status: order.status,
        courierStatus: order.courierStatus,
        deliveryStatus: order.deliveryStatus,
      },
    });

    res.json({ item: { ...order.toObject(), id: String(order._id) } });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erreur lors de la mise à jour de la commande.' });
  }
});

export default router;
