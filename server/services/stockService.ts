import { Product, Pack, StockMovement } from '../models.ts';
import { getOrCreateStoreSettings } from '../pricing.ts';

export interface StockActor {
  userId?: string | null;
  userName: string;
}

export async function adjustProductStock(params: {
  productId: string;
  deltaAvailable: number;
  deltaReserved?: number;
  deltaPending?: number;
  movementType:
    | 'Entrée'
    | 'Sortie'
    | 'Ajustement'
    | 'Retour'
    | 'Réservation'
    | 'Libération de réservation'
    | 'Vente'
    | 'Annulation de vente';
  reason: string;
  referenceType?: string;
  referenceId?: string | null;
  referenceLabel?: string;
  actor: StockActor;
}) {
  const settings = await getOrCreateStoreSettings();
  const product = await Product.findById(params.productId);
  if (!product) {
    throw new Error('Produit introuvable.');
  }

  const prevAvail = Number(product.stockAvailable) || 0;
  const nextAvail = prevAvail + params.deltaAvailable;
  const allowNeg = Boolean(product.allowNegativeStock || settings.allowNegativeStock);

  if (params.deltaAvailable < 0 && nextAvail < 0 && !allowNeg) {
    throw new Error(
      `Stock disponible insuffisant pour "${product.name}" (disponible: ${prevAvail}, demandé: ${Math.abs(
        params.deltaAvailable
      )}).`
    );
  }

  const nextReserved = Math.max(0, (Number(product.stockReserved) || 0) + (params.deltaReserved || 0));
  const nextPending = Math.max(0, (Number(product.stockPending) || 0) + (params.deltaPending || 0));

  product.stockAvailable = nextAvail;
  product.stockReserved = nextReserved;
  product.stockPending = nextPending;
  await product.save();

  const movement = await StockMovement.create({
    productId: product._id,
    quantity: params.deltaAvailable !== 0 ? params.deltaAvailable : params.deltaReserved || 0,
    previousAvailable: prevAvail,
    newAvailable: nextAvail,
    type: params.movementType,
    reason: params.reason,
    referenceType: params.referenceType || '',
    referenceId: params.referenceId || null,
    referenceLabel: params.referenceLabel || '',
    userId: params.actor.userId || null,
    userName: params.actor.userName,
  });

  return { product, movement };
}

export async function getPackMaxAvailable(packDoc: any): Promise<number> {
  if (packDoc.usePreassembledStock) {
    return Math.max(0, Number(packDoc.preassembledStock) || 0);
  }
  if (!Array.isArray(packDoc.items) || packDoc.items.length === 0) return 0;

  const productIds = packDoc.items.map((i: any) => i.productId);
  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const productMap = new Map(products.map((p: any) => [String(p._id), p]));

  let minPackQty = Infinity;
  for (const item of packDoc.items) {
    const prod = productMap.get(String(item.productId));
    if (!prod || prod.status !== 'Actif') return 0;
    const needed = Math.max(1, Number(item.quantity) || 1);
    const possible = Math.floor(Math.max(0, Number(prod.stockAvailable) || 0) / needed);
    if (possible < minPackQty) minPackQty = possible;
  }
  return minPackQty === Infinity ? 0 : minPackQty;
}

export async function applyPackStockAction(params: {
  packId: string;
  packQty: number;
  action: 'reserve' | 'release' | 'deduct_from_available' | 'deduct_from_reserved' | 'restock_cancel';
  reason: string;
  referenceType: string;
  referenceId: string;
  referenceLabel: string;
  actor: StockActor;
}) {
  const pack = await Pack.findById(params.packId);
  if (!pack) throw new Error('Pack introuvable.');

  if (pack.usePreassembledStock) {
    const settings = await getOrCreateStoreSettings();
    const cur = Number(pack.preassembledStock) || 0;
    if (params.action === 'deduct_from_available' || params.action === 'reserve') {
      if (cur < params.packQty && !settings.allowNegativeStock) {
        throw new Error(`Stock pré-assemblé insuffisant pour le pack "${pack.name}".`);
      }
      pack.preassembledStock = cur - params.packQty;
      await pack.save();
    } else if (params.action === 'restock_cancel' || params.action === 'release') {
      pack.preassembledStock = cur + params.packQty;
      await pack.save();
    }
    return;
  }

  // Validate all component stocks first before mutating any component (atomic-like guard)
  if (params.action === 'deduct_from_available' || params.action === 'reserve') {
    const settings = await getOrCreateStoreSettings();
    for (const item of pack.items) {
      const prod = await Product.findById(item.productId);
      if (!prod) throw new Error('Composant de pack introuvable.');
      const totalNeeded = item.quantity * params.packQty;
      const allowNeg = Boolean(prod.allowNegativeStock || settings.allowNegativeStock);
      if ((Number(prod.stockAvailable) || 0) < totalNeeded && !allowNeg) {
        throw new Error(
          `Stock insuffisant pour "${prod.name}" dans le pack "${pack.name}" (disponible: ${prod.stockAvailable}, requis: ${totalNeeded}).`
        );
      }
    }
  }

  for (const item of pack.items) {
    const qty = item.quantity * params.packQty;
    if (params.action === 'reserve') {
      await adjustProductStock({
        productId: String(item.productId),
        deltaAvailable: -qty,
        deltaReserved: qty,
        movementType: 'Réservation',
        reason: `${params.reason} (Pack ${pack.name})`,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceLabel: params.referenceLabel,
        actor: params.actor,
      });
    } else if (params.action === 'release') {
      await adjustProductStock({
        productId: String(item.productId),
        deltaAvailable: qty,
        deltaReserved: -qty,
        movementType: 'Libération de réservation',
        reason: `${params.reason} (Pack ${pack.name})`,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceLabel: params.referenceLabel,
        actor: params.actor,
      });
    } else if (params.action === 'deduct_from_available') {
      await adjustProductStock({
        productId: String(item.productId),
        deltaAvailable: -qty,
        movementType: 'Vente',
        reason: `${params.reason} (Pack ${pack.name})`,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceLabel: params.referenceLabel,
        actor: params.actor,
      });
    } else if (params.action === 'deduct_from_reserved') {
      await adjustProductStock({
        productId: String(item.productId),
        deltaAvailable: 0,
        deltaReserved: -qty,
        movementType: 'Vente',
        reason: `${params.reason} (Pack ${pack.name} — expédié depuis réservation)`,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceLabel: params.referenceLabel,
        actor: params.actor,
      });
    } else if (params.action === 'restock_cancel') {
      await adjustProductStock({
        productId: String(item.productId),
        deltaAvailable: qty,
        movementType: 'Annulation de vente',
        reason: `${params.reason} (Pack ${pack.name})`,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        referenceLabel: params.referenceLabel,
        actor: params.actor,
      });
    }
  }
}
