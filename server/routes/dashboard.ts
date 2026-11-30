import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import {
  ActivityLog,
  FollowUp,
  FutureProduct,
  Pack,
  Product,
  ProspectClient,
  PurchaseOrder,
  Sale,
  StoreOrder,
  Supplier,
  SupplierOffer,
  User,
} from '../models.ts';
import { createStaffMiddleware, escapeRegex } from '../security.ts';

const router = Router();
const requireStaff = createStaffMiddleware(User);
router.use(requireStaff);

// ================= DASHBOARD (14 KPIs + 9 SECTIONS) =================

router.get('/dashboard', async (_req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [
      totalFutureProducts,
      fpNegotiating,
      fpWithConfirmedSuppliersIds,
      totalProducts,
      productsInStock,
      lowStockCount,
      pendingPurchaseOrdersCount,
      awaitingReceptionOrdersCount,
      totalProspects,
      interestedClientsCount,
      todayFollowUpsCount,
      overdueFollowUpsCount,
      confirmedSalesCount,
      availablePacksCount,
      latestFutureProducts,
      latestOffers,
      negotiatingSuppliers,
      todayFollowUps,
      overdueFollowUps,
      lowStockProducts,
      latestSales,
      recentActivities,
      awaitingReceptionPurchases,
      pendingStoreOrdersCount,
    ] = await Promise.all([
      FutureProduct.countDocuments({ isArchived: false }),
      FutureProduct.countDocuments({ isArchived: false, status: 'En négociation' }),
      Supplier.distinct('_id', { status: 'Confirmé', isArchived: false }),
      Product.countDocuments({ status: { $ne: 'Archivé' } }),
      Product.countDocuments({ status: 'Actif', stockAvailable: { $gt: 0 } }),
      Product.countDocuments({
        status: 'Actif',
        $expr: { $lte: ['$stockAvailable', '$stockMinimum'] },
      }),
      PurchaseOrder.countDocuments({ orderStatus: { $in: ['À confirmer', 'Commandé'] } }),
      PurchaseOrder.countDocuments({
        orderStatus: { $in: ['Commandé', 'En attente', 'Partiellement reçu'] },
      }),
      ProspectClient.countDocuments({ isArchived: false }),
      ProspectClient.countDocuments({ isArchived: false, status: 'Intéressé' }),
      FollowUp.countDocuments({
        scheduledDate: { $gte: startOfToday, $lte: endOfToday },
        status: { $in: ['À faire', 'En cours'] },
      }),
      FollowUp.countDocuments({
        scheduledDate: { $lt: startOfToday },
        status: { $in: ['À faire', 'En cours'] },
      }),
      Sale.countDocuments({ status: { $in: ['Confirmée', 'En préparation', 'Livrée'] } }),
      Pack.countDocuments({ status: 'Actif' }),
      FutureProduct.find({ isArchived: false }).sort({ createdAt: -1 }).limit(6).lean(),
      SupplierOffer.find({})
        .populate('futureProductId', 'name')
        .populate('supplierId', 'name companyOrPageName')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      Supplier.find({ isArchived: false, status: 'En négociation' }).sort({ updatedAt: -1 }).limit(6).lean(),
      FollowUp.find({
        scheduledDate: { $gte: startOfToday, $lte: endOfToday },
        status: { $in: ['À faire', 'En cours'] },
      })
        .populate('clientId', 'name phone')
        .sort({ scheduledDate: 1 })
        .limit(6)
        .lean(),
      FollowUp.find({
        scheduledDate: { $lt: startOfToday },
        status: { $in: ['À faire', 'En cours'] },
      })
        .populate('clientId', 'name phone')
        .sort({ scheduledDate: 1 })
        .limit(6)
        .lean(),
      Product.find({
        status: 'Actif',
        $expr: { $lte: ['$stockAvailable', '$stockMinimum'] },
      })
        .sort({ stockAvailable: 1 })
        .limit(6)
        .lean(),
      Sale.find({ status: { $in: ['Confirmée', 'En préparation', 'Livrée'] } })
        .populate('clientId', 'name phone')
        .populate('productId', 'name')
        .populate('packId', 'name')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      ActivityLog.find({ actorType: 'staff' }).sort({ createdAt: -1 }).limit(8).lean(),
      PurchaseOrder.find({
        orderStatus: { $in: ['Commandé', 'En attente', 'Partiellement reçu'] },
      })
        .populate('futureProductId', 'name')
        .populate('supplierId', 'name')
        .sort({ expectedDeliveryDate: 1, createdAt: -1 })
        .limit(6)
        .lean(),
      StoreOrder.countDocuments({
        $or: [
          { status: 'En cours' },
          {
            status: 'Confirmée (par tél)',
            courierStatus: { $ne: 'Retour' },
            deliveryStatus: { $nin: ['Livrée au client', 'Retour'] },
          },
        ],
      }),
    ]);

    let fpConfirmedSuppliersCount = 0;
    if (fpWithConfirmedSuppliersIds.length > 0) {
      const fpIds = await SupplierOffer.distinct('futureProductId', {
        supplierId: { $in: fpWithConfirmedSuppliersIds },
      });
      fpConfirmedSuppliersCount = await FutureProduct.countDocuments({
        _id: { $in: fpIds },
        isArchived: false,
      });
    }

    res.json({
      kpis: {
        totalFutureProducts,
        fpNegotiating,
        fpConfirmedSuppliersCount,
        totalProducts,
        productsInStock,
        lowStockCount,
        pendingPurchaseOrdersCount,
        awaitingReceptionOrdersCount,
        totalProspects,
        interestedClientsCount,
        todayFollowUpsCount,
        overdueFollowUpsCount,
        confirmedSalesCount,
        availablePacksCount,
        pendingStoreOrdersCount,
      },
      sections: {
        latestFutureProducts: latestFutureProducts.map((i: any) => ({ ...i, id: String(i._id) })),
        latestOffers: latestOffers.map((i: any) => ({ ...i, id: String(i._id) })),
        negotiatingSuppliers: negotiatingSuppliers.map((i: any) => ({ ...i, id: String(i._id) })),
        todayFollowUps: todayFollowUps.map((i: any) => ({ ...i, id: String(i._id) })),
        overdueFollowUps: overdueFollowUps.map((i: any) => ({ ...i, id: String(i._id) })),
        lowStockProducts: lowStockProducts.map((i: any) => ({ ...i, id: String(i._id) })),
        latestSales: latestSales.map((i: any) => ({ ...i, id: String(i._id) })),
        recentActivities: recentActivities.map((i: any) => ({ ...i, id: String(i._id) })),
        awaitingReceptionPurchases: awaitingReceptionPurchases.map((i: any) => ({ ...i, id: String(i._id) })),
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du tableau de bord.' });
  }
});

// ================= GLOBAL SEARCH =================

router.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({
        products: [],
        futureProducts: [],
        suppliers: [],
        clients: [],
        packs: [],
        orders: [],
      });
    }
    const rx = new RegExp(escapeRegex(q), 'i');

    const [products, futureProducts, suppliers, clients, packs, orders] = await Promise.all([
      Product.find({ status: { $ne: 'Archivé' }, $or: [{ name: rx }, { reference: rx }, { sku: rx }] })
        .select('name reference storePrice stockAvailable')
        .limit(6)
        .lean(),
      FutureProduct.find({ isArchived: false, $or: [{ name: rx }, { sourcePublisher: rx }] })
        .select('name discoverySource status')
        .limit(6)
        .lean(),
      Supplier.find({ isArchived: false, $or: [{ name: rx }, { companyOrPageName: rx }, { phone: rx }] })
        .select('name companyOrPageName phone status')
        .limit(6)
        .lean(),
      ProspectClient.find({ isArchived: false, $or: [{ name: rx }, { phone: rx }, { whatsapp: rx }] })
        .select('name phone status')
        .limit(6)
        .lean(),
      Pack.find({ status: { $ne: 'Archivé' }, $or: [{ name: rx }, { reference: rx }] })
        .select('name reference storePrice')
        .limit(6)
        .lean(),
      StoreOrder.find({ $or: [{ orderNumber: rx }, { customerName: rx }, { customerPhone: rx }] })
        .select('orderNumber customerName customerPhone totalAmount status')
        .limit(6)
        .lean(),
    ]);

    res.json({
      products: products.map((x: any) => ({ ...x, id: String(x._id) })),
      futureProducts: futureProducts.map((x: any) => ({ ...x, id: String(x._id) })),
      suppliers: suppliers.map((x: any) => ({ ...x, id: String(x._id) })),
      clients: clients.map((x: any) => ({ ...x, id: String(x._id) })),
      packs: packs.map((x: any) => ({ ...x, id: String(x._id) })),
      orders: orders.map((x: any) => ({ ...x, id: String(x._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la recherche globale.' });
  }
});

// ================= ACTIVITY LOG =================

router.get('/activity', async (req, res) => {
  try {
    const entityType = String(req.query.entityType || '');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));

    const filter: any = {};
    if (entityType) filter.entityType = entityType;

    const total = await ActivityLog.countDocuments(filter);
    const items = await ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      items: items.map((i: any) => ({ ...i, id: String(i._id) })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement du journal d’activité.' });
  }
});

// ================= SAFE IMAGE UPLOAD =================

router.post('/upload', async (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Format image invalide (PNG, JPG ou WEBP uniquement).' });
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image trop volumineuse (5 Mo maximum).' });
    }

    const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const filename = `img_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const fullPath = path.resolve(uploadsDir, filename);
    if (!fullPath.startsWith(uploadsDir + path.sep)) {
      return res.status(400).json({ error: 'Chemin de fichier invalide.' });
    }
    fs.writeFileSync(fullPath, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’enregistrement de l’image.' });
  }
});

export default router;
