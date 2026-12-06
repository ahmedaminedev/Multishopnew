import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import {
  ActivityLog,
  AgeRange,
  Category,
  FollowUp,
  FutureProduct,
  Interaction,
  Pack,
  PricingConfig,
  Product,
  ProductType,
  ProspectClient,
  PurchaseOrder,
  Sale,
  StockMovement,
  StoreOrder,
  StoreSettings,
  Supplier,
  SupplierOffer,
} from '../models.ts';
import { getOrCreatePricingConfig, getOrCreateStoreSettings } from '../pricing.ts';

const SUPER_ADMIN_PLACEHOLDER_ID = '660000000000000000000001';

const OBJECT_ID_FIELDS = new Set([
  '_id',
  'typeId',
  'categoryId',
  'ageRangeId',
  'futureProductId',
  'supplierId',
  'offerId',
  'purchaseOrderId',
  'linkedProductId',
  'convertedProductId',
  'mainSupplierId',
  'productId',
  'packId',
  'clientId',
  'interactionId',
  'convertedSaleId',
  'referenceId',
  'customerId',
  'assignedTo',
  'collaboratorId',
  'superAdminExceptionBy',
  'actorId',
  'userId',
  'createdBy',
  'updatedBy',
  'itemId',
]);

const OBJECT_ID_ARRAY_FIELDS = new Set(['similarProductIds']);

const DATE_FIELDS = new Set([
  'firstContactDate',
  'date',
  'followUpDate',
  'discoveryDate',
  'offerDate',
  'changedAt',
  'orderDate',
  'expectedDeliveryDate',
  'nextContactDate',
  'scheduledDate',
  'saleDate',
  'createdAt',
  'updatedAt',
]);

function toObjectIdIfValid(val: string, superAdminId: string): mongoose.Types.ObjectId | string {
  const mapped = val === SUPER_ADMIN_PLACEHOLDER_ID ? superAdminId : val;
  if (/^[a-f\d]{24}$/i.test(mapped)) {
    return new mongoose.Types.ObjectId(mapped);
  }
  return val;
}

function hydrateDocument(value: unknown, superAdminId: string, currentKey?: string): unknown {
  if (Array.isArray(value)) {
    if (currentKey && OBJECT_ID_ARRAY_FIELDS.has(currentKey)) {
      return value
        .map((item) => {
          if (item && typeof item === 'object' && '$oid' in (item as any) && typeof (item as any).$oid === 'string') {
            return toObjectIdIfValid((item as any).$oid, superAdminId);
          }
          return typeof item === 'string'
            ? toObjectIdIfValid(item, superAdminId)
            : hydrateDocument(item, superAdminId);
        });
    }
    return value.map((item) => hydrateDocument(item, superAdminId));
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    if (
      value instanceof mongoose.Types.ObjectId ||
      (value as { _bsontype?: string })._bsontype === 'ObjectId'
    ) {
      return toObjectIdIfValid(String(value), superAdminId);
    }
    const entries = Object.entries(value as Record<string, unknown>);
    // Support MongoDB Compass Extended JSON {$oid} / {$date} safely before stripping $ keys
    if (entries.length === 1 && entries[0][0] === '$oid' && typeof entries[0][1] === 'string') {
      return toObjectIdIfValid(entries[0][1], superAdminId);
    }
    if (entries.length === 1 && entries[0][0] === '$date') {
      const rawDate = entries[0][1];
      const parsed =
        typeof rawDate === 'string'
          ? new Date(rawDate)
          : rawDate && typeof rawDate === 'object' && '$numberLong' in (rawDate as any)
          ? new Date(Number((rawDate as any).$numberLong))
          : null;
      return parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
    }

    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        continue;
      }
      if (typeof v === 'string') {
        if (OBJECT_ID_FIELDS.has(k)) {
          out[k] = toObjectIdIfValid(v, superAdminId);
          continue;
        }
        if (DATE_FIELDS.has(k)) {
          const parsed = new Date(v);
          out[k] = Number.isNaN(parsed.getTime()) ? v : parsed;
          continue;
        }
      }
      out[k] = hydrateDocument(v, superAdminId, k);
    }
    return out;
  }

  return value;
}

export const COLLECTION_MODELS: Array<{ key: string; label: string; model: mongoose.Model<any> }> = [
  { key: 'storesettings', label: 'Paramètres boutique', model: StoreSettings },
  { key: 'pricingconfigs', label: 'Règles de pricing', model: PricingConfig },
  { key: 'producttypes', label: 'Types de produits', model: ProductType },
  { key: 'categories', label: 'Catégories', model: Category },
  { key: 'ageranges', label: 'Tranches d’âge', model: AgeRange },
  { key: 'suppliers', label: 'Fournisseurs', model: Supplier },
  { key: 'futureproducts', label: 'Future Products', model: FutureProduct },
  { key: 'supplieroffers', label: 'Offres fournisseurs', model: SupplierOffer },
  { key: 'purchaseorders', label: 'Achats fournisseurs', model: PurchaseOrder },
  { key: 'products', label: 'Produits', model: Product },
  { key: 'stockmovements', label: 'Mouvements de stock', model: StockMovement },
  { key: 'packs', label: 'Packs commerciaux', model: Pack },
  { key: 'prospectclients', label: 'Prospects & Clients', model: ProspectClient },
  { key: 'interactions', label: 'Négociations clients', model: Interaction },
  { key: 'followups', label: 'Follow-ups', model: FollowUp },
  { key: 'sales', label: 'Ventes directes', model: Sale },
  { key: 'storeorders', label: 'Commandes boutique', model: StoreOrder },
  { key: 'activitylogs', label: 'Journal d’activité', model: ActivityLog },
];

export interface SeedSummary {
  seeded: boolean;
  reason?: string;
  counts: Record<string, number>;
}

function extractCollectionsMap(payload: unknown): Record<string, unknown[]> | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const obj = payload as Record<string, unknown>;
  const source =
    obj.collections && typeof obj.collections === 'object' && !Array.isArray(obj.collections)
      ? (obj.collections as Record<string, unknown>)
      : obj;

  const normalized: Record<string, unknown[]> = {};
  let validCount = 0;

  for (const { key } of COLLECTION_MODELS) {
    const val = source[key];
    if (Array.isArray(val)) {
      normalized[key] = val.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
      validCount += 1;
    }
  }

  return validCount > 0 ? normalized : null;
}

export async function seedMultishopnewsFromPayload(
  payload: unknown,
  options?: { superAdminId?: string }
): Promise<SeedSummary> {
  const collections = extractCollectionsMap(payload);
  if (!collections) {
    throw new Error('Format JSON invalide : aucune collection multishopnews reconnue.');
  }

  const totalItems = Object.values(collections).reduce((acc, arr) => acc + arr.length, 0);
  if (totalItems === 0) {
    throw new Error('Le fichier JSON ne contient aucun document à importer.');
  }

  const superAdminId = options?.superAdminId || SUPER_ADMIN_PLACEHOLDER_ID;

  // Replace business collections cleanly while keeping User and StoreCustomer accounts intact
  await Promise.all([
    ...COLLECTION_MODELS.map(({ model }) => model.deleteMany({})),
    FutureProduct.syncIndexes().catch(() => {}),
    Product.syncIndexes().catch(() => {}),
    StoreOrder.syncIndexes().catch(() => {}),
    Interaction.syncIndexes().catch(() => {}),
    Sale.syncIndexes().catch(() => {}),
  ]);

  const counts: Record<string, number> = {};
  for (const { key, model } of COLLECTION_MODELS) {
    const rawDocs = collections[key] || [];
    if (rawDocs.length === 0) {
      counts[key] = 0;
      continue;
    }
    const docs = rawDocs.map((doc) => hydrateDocument(doc, superAdminId));
    await model.insertMany(docs, { ordered: true });
    counts[key] = docs.length;
  }

  // Ensure mandatory singleton configs always exist cleanly
  await Promise.all([getOrCreatePricingConfig(), getOrCreateStoreSettings()]);

  console.log('[MultiShop] Données importées avec succès dans la base "multishopnews"');
  return { seeded: true, counts };
}

export async function seedMultishopnewsFromFile(options?: {
  force?: boolean;
  superAdminId?: string;
}): Promise<SeedSummary> {
  const force = Boolean(options?.force);
  const filePath = path.resolve(process.cwd(), 'multishopnews.json');

  if (!fs.existsSync(filePath)) {
    return { seeded: false, reason: 'Fichier multishopnews.json introuvable.', counts: {} };
  }

  if (!force) {
    const [prodCount, typeCount, fpCount] = await Promise.all([
      Product.countDocuments(),
      ProductType.countDocuments(),
      FutureProduct.countDocuments(),
    ]);
    if (prodCount > 0 || typeCount > 0 || fpCount > 0) {
      return { seeded: false, reason: 'La base multishopnews contient déjà des données.', counts: {} };
    }
  }

  const rawText = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(rawText);
  return seedMultishopnewsFromPayload(parsed, { superAdminId: options?.superAdminId });
}

export async function getDatabaseCollectionStats(): Promise<{
  stats: Record<string, number>;
  totalDocuments: number;
}> {
  const counts = await Promise.all(
    COLLECTION_MODELS.map(async ({ key, model }) => ({
      key,
      count: await model.countDocuments(),
    }))
  );
  const stats: Record<string, number> = {};
  let totalDocuments = 0;
  for (const row of counts) {
    stats[row.key] = row.count;
    totalDocuments += row.count;
  }
  return { stats, totalDocuments };
}

export async function exportMultishopnewsPayload() {
  const collections: Record<string, unknown[]> = {};
  for (const { key, model } of COLLECTION_MODELS) {
    const docs = await model.find({}).lean();
    collections[key] = docs.map((d: any) => {
      const copy = { ...d };
      delete copy.__v;
      return copy;
    });
  }
  return {
    database: 'multishopnews',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    description: 'Export complet de la base MongoDB multishopnews (hors identifiants privés)',
    collections,
  };
}
