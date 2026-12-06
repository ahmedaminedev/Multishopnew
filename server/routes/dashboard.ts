import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express, { Router } from 'express';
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

function resolveFollowUpDueAt(scheduledDate: Date | string, scheduledTime?: string): Date {
  const d = new Date(scheduledDate);
  if (Number.isNaN(d.getTime())) return new Date();
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(String(scheduledTime || '').trim());
  if (timeMatch) {
    d.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  } else if (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) {
    d.setHours(9, 0, 0, 0);
  }
  return d;
}

// ================= DASHBOARD (15 KPIs + 9 SECTIONS + SEPARATED REMINDERS) =================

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
      pendingStoreOrdersList,
      activeFollowUpsForAlerts,
      suppliersWithPendingFollowUps,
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
      StoreOrder.find({
        $or: [
          { status: 'En cours' },
          {
            status: 'Confirmée (par tél)',
            courierStatus: { $ne: 'Retour' },
            deliveryStatus: { $nin: ['Livrée au client', 'Retour'] },
          },
        ],
      })
        .select('customerId customerPhone normalizedPhone duplicateReviewed')
        .lean(),
      FollowUp.find({ status: { $in: ['À faire', 'En cours'] } })
        .populate('clientId', 'name phone')
        .populate('productId', 'name')
        .populate('packId', 'name')
        .lean(),
      Supplier.find({
        isArchived: false,
        interactions: {
          $elemMatch: {
            outcome: 'En attente de retour',
            followUpDone: { $ne: true },
            followUpDate: { $ne: null },
          },
        },
      })
        .select('name phone interactions')
        .lean(),
    ]);

    // Compute separated advance-notice reminders for Clients (Prospection) and Suppliers (Sourcing)
    const nowMs = now.getTime();
    const allClientReminders: any[] = [];
    for (const f of activeFollowUpsForAlerts as any[]) {
      if (!f.scheduledDate) continue;
      const dueAt = resolveFollowUpDueAt(f.scheduledDate, f.scheduledTime);
      const remindHours = Math.max(0, Number(f.remindBeforeHours ?? 4));
      const alertStartMs = dueAt.getTime() - remindHours * 3600_000;
      if (nowMs >= alertStartMs) {
        allClientReminders.push({
          id: String(f._id),
          clientId: String(f.clientId?._id || f.clientId || ''),
          clientName: f.clientId?.name || 'Client',
          clientPhone: f.clientId?.phone || '',
          reason: f.reason,
          targetName: f.productId?.name || f.packId?.name || '',
          dueAt: dueAt.toISOString(),
          scheduledTime: f.scheduledTime || '',
          remindBeforeHours: remindHours,
          urgency: nowMs > dueAt.getTime() ? 'overdue' : 'upcoming',
        });
      }
    }
    allClientReminders.sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    const referencedFpIds = new Set<string>();
    for (const s of suppliersWithPendingFollowUps as any[]) {
      for (const it of s.interactions || []) {
        if (it.futureProductId) referencedFpIds.add(String(it.futureProductId));
      }
    }
    const fpDocs = referencedFpIds.size
      ? await FutureProduct.find({ _id: { $in: Array.from(referencedFpIds) } }).select('name').lean()
      : [];
    const fpNameMap = new Map(fpDocs.map((fp: any) => [String(fp._id), fp.name]));

    const allSupplierReminders: any[] = [];
    for (const s of suppliersWithPendingFollowUps as any[]) {
      for (const it of s.interactions || []) {
        if (it.outcome !== 'En attente de retour' || it.followUpDone || !it.followUpDate) continue;
        const dueAt = new Date(it.followUpDate);
        if (Number.isNaN(dueAt.getTime())) continue;
        const remindHours = Math.max(0, Number(it.remindBeforeHours ?? 4));
        const alertStartMs = dueAt.getTime() - remindHours * 3600_000;
        if (nowMs >= alertStartMs) {
          const fpId = it.futureProductId ? String(it.futureProductId) : '';
          allSupplierReminders.push({
            supplierId: String(s._id),
            supplierName: s.name,
            supplierPhone: s.phone || '',
            interactionId: String(it._id),
            futureProductId: fpId,
            futureProductName: fpId ? fpNameMap.get(fpId) || '' : '',
            contactSource: it.contactSource || 'Téléphone',
            proposedUnitPrice: it.proposedUnitPrice ?? null,
            note: it.note || '',
            dueAt: dueAt.toISOString(),
            remindBeforeHours: remindHours,
            urgency: nowMs > dueAt.getTime() ? 'overdue' : 'upcoming',
          });
        }
      }
    }
    allSupplierReminders.sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    const pendingStoreOrdersCount = pendingStoreOrdersList.length;

    // Connected-component check for unreviewed duplicate/multi-source ongoing orders
    const nOrders = pendingStoreOrdersList.length;
    const parent = Array.from({ length: nOrders }, (_, i) => i);
    const findRoot = (i: number): number => (parent[i] === i ? i : (parent[i] = findRoot(parent[i])));
    const unite = (a: number, b: number) => {
      const ra = findRoot(a);
      const rb = findRoot(b);
      if (ra !== rb) parent[rb] = ra;
    };
    const phoneMap = new Map<string, number>();
    const custMap = new Map<string, number>();
    for (let i = 0; i < nOrders; i++) {
      const ord: any = pendingStoreOrdersList[i];
      const phone =
        ord.normalizedPhone ||
        String(ord.customerPhone || '')
          .replace(/\D/g, '')
          .replace(/^216(?=\d{8})/, '');
      if (phone) {
        if (phoneMap.has(phone)) unite(i, phoneMap.get(phone)!);
        else phoneMap.set(phone, i);
      }
      if (ord.customerId) {
        const cid = String(ord.customerId);
        if (custMap.has(cid)) unite(i, custMap.get(cid)!);
        else custMap.set(cid, i);
      }
    }
    const orderBuckets = new Map<number, any[]>();
    for (let i = 0; i < nOrders; i++) {
      const r = findRoot(i);
      if (!orderBuckets.has(r)) orderBuckets.set(r, []);
      orderBuckets.get(r)!.push(pendingStoreOrdersList[i]);
    }
    let unreviewedDuplicateOrderAlerts = 0;
    for (const grp of orderBuckets.values()) {
      if (grp.length >= 2 && grp.some((o: any) => !o.duplicateReviewed)) {
        unreviewedDuplicateOrderAlerts += 1;
      }
    }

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
        unreviewedDuplicateOrderAlerts,
        activeRemindersCount: allSupplierReminders.length + allClientReminders.length,
      },
      reminders: {
        totalCount: allSupplierReminders.length + allClientReminders.length,
        supplierCount: allSupplierReminders.length,
        clientCount: allClientReminders.length,
        supplierReminders: allSupplierReminders.slice(0, 12),
        clientReminders: allClientReminders.slice(0, 12),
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

// ================= SAFE VIDEO UPLOAD =================

router.post(
  '/upload-video',
  express.raw({
    type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
    limit: '25mb',
  }),
  async (req, res) => {
    try {
      const buffer = req.body;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        return res.status(400).json({ error: 'Fichier vidéo vide ou format non reconnu.' });
      }
      if (buffer.length > 25 * 1024 * 1024) {
        return res.status(400).json({ error: 'Vidéo trop volumineuse (25 Mo maximum).' });
      }

      const contentType = String(req.headers['content-type'] || '').toLowerCase().split(';')[0].trim();
      const hasMp4Magic = buffer.length >= 8 && buffer.slice(4, 8).toString('ascii') === 'ftyp';
      const hasWebmMagic =
        buffer.length >= 4 &&
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3;

      let ext = '';
      if (contentType === 'video/webm' || hasWebmMagic) {
        ext = 'webm';
      } else if (contentType === 'video/quicktime' && hasMp4Magic) {
        ext = 'mov';
      } else if (hasMp4Magic || contentType === 'video/mp4') {
        if (!hasMp4Magic && contentType !== 'video/mp4') {
          return res.status(400).json({ error: 'Format vidéo non supporté (MP4, WebM ou MOV uniquement).' });
        }
        ext = 'mp4';
      }

      if (!ext) {
        return res.status(400).json({ error: 'Format vidéo invalide (MP4, WebM ou MOV uniquement).' });
      }

      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      const filename = `vid_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const fullPath = path.resolve(uploadsDir, filename);
      if (!fullPath.startsWith(uploadsDir + path.sep)) {
        return res.status(400).json({ error: 'Chemin de fichier invalide.' });
      }
      fs.writeFileSync(fullPath, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch {
      res.status(500).json({ error: 'Erreur lors de l’enregistrement de la vidéo.' });
    }
  }
);

export default router;
