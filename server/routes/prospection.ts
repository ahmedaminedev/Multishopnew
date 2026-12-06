import { Router } from 'express';
import {
  FollowUp,
  Interaction,
  Pack,
  Product,
  ProspectClient,
  Sale,
  User,
} from '../models.ts';
import {
  type AuthenticatedRequest,
  createStaffMiddleware,
  escapeRegex,
  isValidObjectId,
  requireSuperAdmin,
  sanitizeImageUrl,
  sanitizeInput,
} from '../security.ts';
import { calculatePackPricing, getOrCreateStoreSettings, roundTnd } from '../pricing.ts';
import { logActivity } from '../services/activityService.ts';
import { adjustProductStock, applyPackStockAction } from '../services/stockService.ts';

const router = Router();
const requireStaff = createStaffMiddleware(User);
router.use(requireStaff);

function combineDateAndTime(dateValue: string | Date, timeStr?: string): Date {
  const raw = String(dateValue || '').trim();
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());

  // Parse YYYY-MM-DD safely in local time rather than UTC midnight shift
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  let d: Date;
  if (ymd) {
    d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 9, 0, 0, 0);
  } else {
    d = new Date(dateValue);
  }
  if (Number.isNaN(d.getTime())) return new Date();
  if (timeMatch) {
    d.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  } else if (!raw.includes('T') && !ymd) {
    d.setHours(9, 0, 0, 0);
  }
  return d;
}

async function getTargetPricing(targetType: 'product' | 'pack', targetId: string) {
  if (targetType === 'product') {
    const product = await Product.findById(targetId).lean();
    if (!product) throw new Error('Produit introuvable.');
    return {
      label: product.name,
      estimatedCost: Number(product.estimatedCost) || 0,
      minAllowedPrice: Number(product.minAllowedPrice) || 0,
      forecastPrice: Number(product.forecastPrice) || 0,
      storePrice: Number(product.storePrice) || 0,
    };
  }
  const pack = await Pack.findById(targetId)
    .populate('items.productId', 'estimatedCost')
    .lean();
  if (!pack) throw new Error('Pack introuvable.');
  const compCosts = (pack.items || []).map((it: any) => ({
    estimatedCost: it.productId?.estimatedCost || 0,
    quantity: it.quantity || 1,
  }));
  const calc = await calculatePackPricing(compCosts, pack.storePrice);
  return {
    label: pack.name,
    estimatedCost: calc.estimatedCost,
    minAllowedPrice: calc.minAllowedPrice,
    forecastPrice: calc.forecastPrice,
    storePrice: Number(pack.storePrice) || calc.forecastPrice,
  };
}

// ================= PROSPECT CLIENTS =================

router.get('/clients', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '');
    const includeArchived = req.query.archived === 'true';

    const filter: any = { isArchived: includeArchived };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { whatsapp: rx }, { notes: rx }];
    }
    if (status) filter.status = status;

    const clients = await ProspectClient.find(filter)
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ items: clients.map((c: any) => ({ ...c, id: String(c._id) })) });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des clients/prospects.' });
  }
});

router.post('/clients', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    if (!name || !phone) {
      return res.status(400).json({ error: 'Nom et téléphone du client requis.' });
    }

    const client = await ProspectClient.create({
      name,
      phone,
      whatsapp: String(body.whatsapp || phone).trim(),
      source: String(body.source || 'Facebook'),
      notes: String(body.notes || ''),
      status: body.status || 'Nouveau',
      assignedTo: isValidObjectId(body.assignedTo) ? body.assignedTo : req.staffUser!.id,
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un client / prospect',
      entityType: 'ProspectClient',
      entityId: String(client._id),
      entityLabel: `${client.name} (${client.phone})`,
    });

    res.status(201).json({ item: { ...client.toObject(), id: String(client._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du client.' });
  }
});

router.get('/clients/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const client = await ProspectClient.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .lean();
    if (!client) return res.status(404).json({ error: 'Client introuvable.' });

    const [interactions, followUps, sales] = await Promise.all([
      Interaction.find({ clientId: client._id })
        .populate('productId', 'name reference storePrice minAllowedPrice')
        .populate('packId', 'name reference storePrice')
        .sort({ date: -1, createdAt: -1 })
        .lean(),
      FollowUp.find({ clientId: client._id })
        .populate('productId', 'name')
        .populate('packId', 'name')
        .sort({ scheduledDate: 1 })
        .lean(),
      Sale.find({ clientId: client._id })
        .populate('productId', 'name reference')
        .populate('packId', 'name reference')
        .sort({ saleDate: -1 })
        .lean(),
    ]);

    res.json({
      item: { ...client, id: String(client._id) },
      interactions: interactions.map((i: any) => ({ ...i, id: String(i._id) })),
      followUps: followUps.map((f: any) => ({ ...f, id: String(f._id) })),
      sales: sales.map((s: any) => ({ ...s, id: String(s._id) })),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement de la fiche client.' });
  }
});

router.patch('/clients/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const client = await ProspectClient.findById(req.params.id);
    if (!client) return res.status(404).json({ error: 'Client introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.name !== undefined) client.name = String(body.name).trim();
    if (body.phone !== undefined) client.phone = String(body.phone).trim();
    if (body.whatsapp !== undefined) client.whatsapp = String(body.whatsapp).trim();
    if (body.source !== undefined) client.source = String(body.source);
    if (body.notes !== undefined) client.notes = String(body.notes);
    if (body.status !== undefined) client.status = body.status;
    if (body.assignedTo !== undefined) {
      client.assignedTo = isValidObjectId(body.assignedTo) ? body.assignedTo : null;
    }
    if (body.isArchived !== undefined) client.isArchived = Boolean(body.isArchived);
    await client.save();

    res.json({ item: { ...client.toObject(), id: String(client._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du client.' });
  }
});

// ================= INTERACTIONS & MINIMUM PRICE CHECK =================

router.get('/interactions/min-price', async (req: AuthenticatedRequest, res) => {
  try {
    const targetType = req.query.targetType === 'pack' ? 'pack' : 'product';
    const targetId = String(req.query.targetId || '');
    if (!isValidObjectId(targetId)) return res.status(400).json({ error: 'Cible invalide.' });
    const info = await getTargetPricing(targetType, targetId);
    res.json({
      label: info.label,
      minAllowedPrice: info.minAllowedPrice,
      forecastPrice: info.forecastPrice,
      storePrice: info.storePrice,
      ...(req.staffUser!.role === 'super_admin' ? { estimatedCost: info.estimatedCost } : {}),
    });
  } catch (err: any) {
    res.status(404).json({ error: err?.message || 'Élément introuvable.' });
  }
});

router.get('/interactions', async (req, res) => {
  try {
    const clientId = String(req.query.clientId || '');
    const status = String(req.query.status || '');
    const q = String(req.query.q || '').trim();
    const filter: any = {};
    if (isValidObjectId(clientId)) filter.clientId = clientId;
    if (status) filter.status = status;

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const [matchingClients, matchingProducts, matchingPacks] = await Promise.all([
        ProspectClient.find({ $or: [{ name: rx }, { phone: rx }] }).distinct('_id'),
        Product.find({ $or: [{ name: rx }, { reference: rx }] }).distinct('_id'),
        Pack.find({ $or: [{ name: rx }, { reference: rx }] }).distinct('_id'),
      ]);
      filter.$or = [
        { notes: rx },
        { contactSource: rx },
        ...(matchingClients.length ? [{ clientId: { $in: matchingClients } }] : []),
        ...(matchingProducts.length ? [{ productId: { $in: matchingProducts } }] : []),
        ...(matchingPacks.length ? [{ packId: { $in: matchingPacks } }] : []),
      ];
    }

    const items = await Interaction.find(filter)
      .populate('clientId', 'name phone status source')
      .populate('productId', 'name reference storePrice')
      .populate('packId', 'name reference storePrice')
      .sort({ date: -1, createdAt: -1 })
      .limit(150)
      .lean();

    res.json({ items: items.map((i: any) => ({ ...i, id: String(i._id) })) });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des interactions.' });
  }
});

router.post('/interactions', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    if (!isValidObjectId(body.clientId)) {
      return res.status(400).json({ error: 'Client invalide.' });
    }
    const targetType = body.targetType === 'pack' ? 'pack' : 'product';
    const targetId = targetType === 'pack' ? body.packId : body.productId;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json({ error: 'Veuillez sélectionner un produit ou un pack valide.' });
    }

    const pricing = await getTargetPricing(targetType, targetId);
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const proposedUnitPrice = Math.max(0, roundTnd(Number(body.proposedUnitPrice) || 0));
    const hasDiscount = Boolean(body.hasDiscount);
    const discountAmount = hasDiscount ? Math.max(0, roundTnd(Number(body.discountAmount) || 0)) : 0;
    const finalProposedUnitPrice = Math.max(0, roundTnd(proposedUnitPrice - discountAmount));

    const belowMin = finalProposedUnitPrice < pricing.minAllowedPrice;
    const settings = await getOrCreateStoreSettings();
    const isSuperAdmin = req.staffUser!.role === 'super_admin';

    if (belowMin && !isSuperAdmin && settings.blockBelowMinForCollaborator) {
      return res.status(403).json({
        error: `Prix final (${finalProposedUnitPrice} DT) inférieur au minimum autorisé (${pricing.minAllowedPrice} DT). Une autorisation Super Admin est requise.`,
        minAllowedPrice: pricing.minAllowedPrice,
        belowMinWarning: true,
      });
    }

    const superAdminExceptionApproved = belowMin && isSuperAdmin && Boolean(body.approveException);
    if (belowMin && isSuperAdmin && !body.approveException) {
      return res.status(400).json({
        error: `Le prix final (${finalProposedUnitPrice} DT) est inférieur au minimum (${pricing.minAllowedPrice} DT). Confirmez l'exception Super Admin pour enregistrer.`,
        minAllowedPrice: pricing.minAllowedPrice,
        requiresExceptionConfirmation: true,
      });
    }

    const client = await ProspectClient.findById(body.clientId);
    const parsedDate = body.date ? new Date(body.date) : new Date();
    const interactionDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const remindBeforeHours =
      body.remindBeforeHours !== undefined && body.remindBeforeHours !== ''
        ? Math.max(0, Number(body.remindBeforeHours) || 0)
        : 4;
    const discussionCapture = sanitizeImageUrl(body.discussionCapture);
    const contactSource = String(body.contactSource || client?.source || 'Facebook').trim() || 'Facebook';
    const nextDueDate = body.nextContactDate
      ? combineDateAndTime(body.nextContactDate, body.nextContactTime)
      : null;

    const interaction = await Interaction.create({
      clientId: body.clientId,
      targetType,
      productId: targetType === 'product' ? targetId : null,
      packId: targetType === 'pack' ? targetId : null,
      date: interactionDate,
      time: String(body.time || interactionDate.toTimeString().slice(0, 5)),
      quantity,
      proposedUnitPrice,
      hasDiscount,
      discountAmount,
      finalProposedUnitPrice,
      minAllowedPriceAtTime: pricing.minAllowedPrice,
      belowMinWarning: belowMin,
      superAdminExceptionApproved,
      superAdminExceptionBy: superAdminExceptionApproved ? req.staffUser!.id : null,
      superAdminExceptionNote: superAdminExceptionApproved ? String(body.exceptionNote || 'Exception Super Admin') : '',
      status: body.status || 'Prix proposé',
      contactSource,
      discussionCapture,
      notes: String(body.notes || ''),
      nextContactDate: nextDueDate,
      remindBeforeHours,
      collaboratorId: req.staffUser!.id,
      collaboratorName: req.staffUser!.name,
    });

    // Update client status if Nouveau
    if (client && client.status === 'Nouveau') {
      client.status = 'Contacté';
      await client.save();
    }

    // Automatic follow-up creation when nextContactDate is provided
    if (nextDueDate) {
      const hh = String(nextDueDate.getHours()).padStart(2, '0');
      const mm = String(nextDueDate.getMinutes()).padStart(2, '0');
      await FollowUp.create({
        clientId: body.clientId,
        interactionId: interaction._id,
        targetType,
        productId: targetType === 'product' ? targetId : null,
        packId: targetType === 'pack' ? targetId : null,
        scheduledDate: nextDueDate,
        scheduledTime: String(body.nextContactTime || `${hh}:${mm}`),
        reason: String(body.followUpReason || `Relance suite négociation (${pricing.label})`),
        notes: String(body.notes || ''),
        status: 'À faire',
        remindBeforeHours,
        discussionCapture,
        assignedTo: req.staffUser!.id,
        assignedToName: req.staffUser!.name,
        createdBy: req.staffUser!.id,
      });
    }

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: superAdminExceptionApproved
        ? 'Interaction client (avec exception prix Super Admin)'
        : 'Enregistrement négociation client',
      entityType: 'Interaction',
      entityId: String(interaction._id),
      entityLabel: `${client?.name || 'Client'} — ${pricing.label}`,
      details: `Source: ${contactSource} · Prix proposé: ${finalProposedUnitPrice} DT (Min: ${pricing.minAllowedPrice} DT)`,
    });

    res.status(201).json({ item: { ...interaction.toObject(), id: String(interaction._id) } });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erreur lors de l’enregistrement de l’interaction.' });
  }
});

router.post('/interactions/:id/approve-exception', requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const interaction = await Interaction.findById(req.params.id);
    if (!interaction) return res.status(404).json({ error: 'Interaction introuvable.' });

    interaction.superAdminExceptionApproved = true;
    interaction.superAdminExceptionBy = req.staffUser!.id as any;
    interaction.superAdminExceptionNote = String(req.body?.note || 'Approuvé par Super Admin');
    await interaction.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Exception tarifaire approuvée',
      entityType: 'Interaction',
      entityId: String(interaction._id),
      entityLabel: `Interaction ${String(interaction._id).slice(-6)}`,
    });

    res.json({ item: { ...interaction.toObject(), id: String(interaction._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’approbation.' });
  }
});

// ================= FOLLOW-UPS =================

router.get('/follow-ups', async (req, res) => {
  try {
    const scope = String(req.query.scope || ''); // today | overdue | upcoming | all
    const status = String(req.query.status || '');
    const filter: any = {};
    if (status) filter.status = status;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (scope === 'today') {
      filter.scheduledDate = { $gte: startOfToday, $lte: endOfToday };
      filter.status = { $in: ['À faire', 'En cours'] };
    } else if (scope === 'overdue') {
      filter.scheduledDate = { $lt: startOfToday };
      filter.status = { $in: ['À faire', 'En cours'] };
    } else if (scope === 'upcoming') {
      filter.scheduledDate = { $gt: endOfToday };
      filter.status = { $in: ['À faire', 'En cours'] };
    }

    const items = await FollowUp.find(filter)
      .populate('clientId', 'name phone whatsapp status')
      .populate('productId', 'name reference')
      .populate('packId', 'name reference')
      .sort({ scheduledDate: 1 })
      .lean();

    res.json({ items: items.map((f: any) => ({ ...f, id: String(f._id) })) });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des follow-ups.' });
  }
});

router.post('/follow-ups', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    if (!isValidObjectId(body.clientId) || !body.scheduledDate || !String(body.reason || '').trim()) {
      return res.status(400).json({ error: 'Client, date prévue et motif sont obligatoires.' });
    }

    let assigneeName = req.staffUser!.name;
    let assigneeId = req.staffUser!.id;
    if (isValidObjectId(body.assignedTo)) {
      const staff = await User.findById(body.assignedTo).lean();
      if (staff) {
        assigneeId = String(staff._id);
        assigneeName = staff.name;
      }
    }

    const dueDate = combineDateAndTime(body.scheduledDate, body.scheduledTime);
    const hh = String(dueDate.getHours()).padStart(2, '0');
    const mm = String(dueDate.getMinutes()).padStart(2, '0');
    const remindBeforeHours =
      body.remindBeforeHours !== undefined && body.remindBeforeHours !== ''
        ? Math.max(0, Number(body.remindBeforeHours) || 0)
        : 4;

    const doc = await FollowUp.create({
      clientId: body.clientId,
      interactionId: isValidObjectId(body.interactionId) ? body.interactionId : null,
      targetType: ['product', 'pack', 'general'].includes(body.targetType) ? body.targetType : 'general',
      productId: isValidObjectId(body.productId) ? body.productId : null,
      packId: isValidObjectId(body.packId) ? body.packId : null,
      scheduledDate: dueDate,
      scheduledTime: String(body.scheduledTime || `${hh}:${mm}`),
      reason: String(body.reason).trim(),
      notes: String(body.notes || ''),
      status: body.status || 'À faire',
      remindBeforeHours,
      discussionCapture: sanitizeImageUrl(body.discussionCapture),
      assignedTo: assigneeId,
      assignedToName: assigneeName,
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Planification d’un follow-up',
      entityType: 'FollowUp',
      entityId: String(doc._id),
      entityLabel: doc.reason,
    });

    res.status(201).json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du follow-up.' });
  }
});

router.patch('/follow-ups/:id', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const doc = await FollowUp.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Follow-up introuvable.' });

    const body = sanitizeInput(req.body || {});
    if (body.scheduledDate !== undefined || body.scheduledTime !== undefined) {
      const nextDateVal = body.scheduledDate !== undefined ? body.scheduledDate : doc.scheduledDate;
      const nextTimeVal = body.scheduledTime !== undefined ? String(body.scheduledTime) : doc.scheduledTime;
      doc.scheduledDate = combineDateAndTime(nextDateVal, nextTimeVal);
      if (body.scheduledTime !== undefined) doc.scheduledTime = String(body.scheduledTime);
    }
    if (body.reason !== undefined) doc.reason = String(body.reason).trim();
    if (body.notes !== undefined) doc.notes = String(body.notes);
    if (body.status !== undefined) doc.status = body.status;
    if (body.remindBeforeHours !== undefined) {
      doc.remindBeforeHours = Math.max(0, Number(body.remindBeforeHours) || 0);
    }
    await doc.save();

    res.json({ item: { ...doc.toObject(), id: String(doc._id) } });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du follow-up.' });
  }
});

// ================= CONFIRMED SALES =================

router.get('/sales', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const sortBy = String(req.query.sortBy || 'saleDate');
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const filter: any = {};
    if (status) filter.status = status;

    if (dateFrom || dateTo) {
      filter.saleDate = {};
      if (dateFrom) filter.saleDate.$gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        filter.saleDate.$lte = end;
      }
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const [matchingClients, matchingProducts, matchingPacks] = await Promise.all([
        ProspectClient.find({ $or: [{ name: rx }, { phone: rx }] }).distinct('_id'),
        Product.find({ $or: [{ name: rx }, { reference: rx }] }).distinct('_id'),
        Pack.find({ $or: [{ name: rx }, { reference: rx }] }).distinct('_id'),
      ]);
      filter.$or = [
        { saleNumber: rx },
        { notes: rx },
        ...(matchingClients.length ? [{ clientId: { $in: matchingClients } }] : []),
        ...(matchingProducts.length ? [{ productId: { $in: matchingProducts } }] : []),
        ...(matchingPacks.length ? [{ packId: { $in: matchingPacks } }] : []),
      ];
    }

    const total = await Sale.countDocuments(filter);
    const allowedSort = ['saleDate', 'totalPrice', 'quantity', 'createdAt'].includes(sortBy)
      ? sortBy
      : 'saleDate';

    const items = await Sale.find(filter)
      .populate('clientId', 'name phone')
      .populate('productId', 'name reference')
      .populate('packId', 'name reference')
      .sort({ [allowedSort]: sortDir, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      items: items.map((s: any) => ({ ...s, id: String(s._id) })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors du chargement des ventes.' });
  }
});

router.post('/sales', async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    if (!isValidObjectId(body.clientId)) {
      return res.status(400).json({ error: 'Client invalide.' });
    }
    const targetType = body.targetType === 'pack' ? 'pack' : 'product';
    const targetId = targetType === 'pack' ? body.packId : body.productId;
    if (!isValidObjectId(targetId)) {
      return res.status(400).json({ error: 'Produit ou pack invalide.' });
    }

    // Prevent double sale from same interaction
    if (isValidObjectId(body.interactionId)) {
      const existingSale = await Sale.findOne({ interactionId: body.interactionId }).lean();
      if (existingSale) {
        return res.status(409).json({
          error: `Une vente (${existingSale.saleNumber}) a déjà été confirmée depuis cette interaction.`,
        });
      }
    }

    const pricing = await getTargetPricing(targetType, targetId);
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const unitPrice = Math.max(0, roundTnd(Number(body.unitPrice) || 0));
    const discount = Math.max(0, roundTnd(Number(body.discount) || 0));
    const totalPrice = Math.max(0, roundTnd(unitPrice * quantity - discount));
    const effectiveUnit = roundTnd(totalPrice / quantity);

    const settings = await getOrCreateStoreSettings();
    if (
      effectiveUnit < pricing.minAllowedPrice &&
      req.staffUser!.role !== 'super_admin' &&
      settings.blockBelowMinForCollaborator
    ) {
      let hasException = false;
      if (isValidObjectId(body.interactionId)) {
        const inter = await Interaction.findById(body.interactionId).lean();
        if (inter?.superAdminExceptionApproved) hasException = true;
      }
      if (!hasException) {
        return res.status(403).json({
          error: `Prix net unitaire (${effectiveUnit} DT) inférieur au minimum autorisé (${pricing.minAllowedPrice} DT).`,
        });
      }
    }

    const status = body.status || 'Confirmée';
    const saleNumber = `VNT-${Date.now().toString(36).toUpperCase()}`;
    const saleIdPlaceholder = new (await import('mongoose')).default.Types.ObjectId();

    let stockState: 'none' | 'reserved' | 'deducted' = 'none';
    const actor = { userId: req.staffUser!.id, userName: req.staffUser!.name };

    if (status === 'Confirmée' || status === 'En préparation') {
      if (targetType === 'product') {
        await adjustProductStock({
          productId: targetId,
          deltaAvailable: -quantity,
          deltaReserved: quantity,
          movementType: 'Réservation',
          reason: `Réservation vente prospection ${saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(saleIdPlaceholder),
          referenceLabel: saleNumber,
          actor,
        });
      } else {
        await applyPackStockAction({
          packId: targetId,
          packQty: quantity,
          action: 'reserve',
          reason: `Réservation vente pack ${saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(saleIdPlaceholder),
          referenceLabel: saleNumber,
          actor,
        });
      }
      stockState = 'reserved';
    } else if (status === 'Livrée') {
      if (targetType === 'product') {
        await adjustProductStock({
          productId: targetId,
          deltaAvailable: -quantity,
          movementType: 'Vente',
          reason: `Vente directe livrée ${saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(saleIdPlaceholder),
          referenceLabel: saleNumber,
          actor,
        });
      } else {
        await applyPackStockAction({
          packId: targetId,
          packQty: quantity,
          action: 'deduct_from_available',
          reason: `Vente pack livrée ${saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(saleIdPlaceholder),
          referenceLabel: saleNumber,
          actor,
        });
      }
      stockState = 'deducted';
    }

    const sale = await Sale.create({
      _id: saleIdPlaceholder,
      saleNumber,
      clientId: body.clientId,
      interactionId: isValidObjectId(body.interactionId) ? body.interactionId : null,
      targetType,
      productId: targetType === 'product' ? targetId : null,
      packId: targetType === 'pack' ? targetId : null,
      quantity,
      unitPrice,
      discount,
      totalPrice,
      saleDate: body.saleDate ? new Date(body.saleDate) : new Date(),
      status,
      stockState,
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
      updatedBy: req.staffUser!.id,
    });

    if (isValidObjectId(body.interactionId)) {
      await Interaction.findByIdAndUpdate(body.interactionId, {
        status: 'Vente confirmée',
        convertedSaleId: sale._id,
      });
    }

    await ProspectClient.findByIdAndUpdate(body.clientId, { status: 'Client régulier' });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Confirmation d’une vente prospection',
      entityType: 'Sale',
      entityId: String(sale._id),
      entityLabel: `${saleNumber} — ${pricing.label}`,
      details: `Qté: ${quantity}, Total: ${totalPrice} DT, Statut: ${status}`,
    });

    res.status(201).json({ item: { ...sale.toObject(), id: String(sale._id) } });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erreur lors de la création de la vente.' });
  }
});

router.patch('/sales/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Vente introuvable.' });

    const newStatus = req.body?.status;
    if (!['En attente', 'Confirmée', 'En préparation', 'Livrée', 'Annulée'].includes(newStatus)) {
      return res.status(400).json({ error: 'Statut de vente invalide.' });
    }
    if (newStatus === sale.status) {
      return res.json({ item: { ...sale.toObject(), id: String(sale._id) } });
    }

    const oldStatus = sale.status;
    const actor = { userId: req.staffUser!.id, userName: req.staffUser!.name };
    const targetId = sale.targetType === 'pack' ? String(sale.packId) : String(sale.productId);

    // Idempotent stock state machine — NEVER deducts twice!
    if (['Confirmée', 'En préparation'].includes(newStatus) && sale.stockState === 'none') {
      if (sale.targetType === 'product') {
        await adjustProductStock({
          productId: targetId,
          deltaAvailable: -sale.quantity,
          deltaReserved: sale.quantity,
          movementType: 'Réservation',
          reason: `Réservation vente ${sale.saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(sale._id),
          referenceLabel: sale.saleNumber,
          actor,
        });
      } else {
        await applyPackStockAction({
          packId: targetId,
          packQty: sale.quantity,
          action: 'reserve',
          reason: `Réservation vente ${sale.saleNumber}`,
          referenceType: 'Sale',
          referenceId: String(sale._id),
          referenceLabel: sale.saleNumber,
          actor,
        });
      }
      sale.stockState = 'reserved';
    } else if (newStatus === 'Livrée') {
      if (sale.stockState === 'reserved') {
        if (sale.targetType === 'product') {
          await adjustProductStock({
            productId: targetId,
            deltaAvailable: 0,
            deltaReserved: -sale.quantity,
            movementType: 'Vente',
            reason: `Livraison vente ${sale.saleNumber} (depuis réservation)`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: targetId,
            packQty: sale.quantity,
            action: 'deduct_from_reserved',
            reason: `Livraison vente ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        }
        sale.stockState = 'deducted';
      } else if (sale.stockState === 'none') {
        if (sale.targetType === 'product') {
          await adjustProductStock({
            productId: targetId,
            deltaAvailable: -sale.quantity,
            movementType: 'Vente',
            reason: `Livraison vente ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: targetId,
            packQty: sale.quantity,
            action: 'deduct_from_available',
            reason: `Livraison vente ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        }
        sale.stockState = 'deducted';
      }
    } else if (newStatus === 'Annulée') {
      if (sale.stockState === 'reserved') {
        if (sale.targetType === 'product') {
          await adjustProductStock({
            productId: targetId,
            deltaAvailable: sale.quantity,
            deltaReserved: -sale.quantity,
            movementType: 'Libération de réservation',
            reason: `Annulation vente ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: targetId,
            packQty: sale.quantity,
            action: 'release',
            reason: `Annulation vente ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        }
        sale.stockState = 'released';
      } else if (sale.stockState === 'deducted') {
        if (sale.targetType === 'product') {
          await adjustProductStock({
            productId: targetId,
            deltaAvailable: sale.quantity,
            movementType: 'Annulation de vente',
            reason: `Annulation vente livrée ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        } else {
          await applyPackStockAction({
            packId: targetId,
            packQty: sale.quantity,
            action: 'restock_cancel',
            reason: `Annulation vente livrée ${sale.saleNumber}`,
            referenceType: 'Sale',
            referenceId: String(sale._id),
            referenceLabel: sale.saleNumber,
            actor,
          });
        }
        sale.stockState = 'released';
      }
    }

    sale.status = newStatus;
    sale.updatedBy = req.staffUser!.id as any;
    await sale.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Changement statut vente',
      entityType: 'Sale',
      entityId: String(sale._id),
      entityLabel: sale.saleNumber,
      oldValue: { status: oldStatus },
      newValue: { status: newStatus },
    });

    res.json({ item: { ...sale.toObject(), id: String(sale._id) } });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erreur lors du changement de statut.' });
  }
});

export default router;
