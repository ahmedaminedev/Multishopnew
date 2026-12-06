import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    passwordHash: { type: String, required: true },
    mustSetPassword: { type: Boolean, default: false },
    role: { type: String, enum: ['super_admin', 'collaborator'], default: 'collaborator' },
    isActive: { type: Boolean, default: true },
    permissions: {
      viewCost: { type: Boolean, default: true },
      manageTypesCategories: { type: Boolean, default: true },
      approveOrders: { type: Boolean, default: true },
    },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const StoreCustomerSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    cart: [
      {
        itemType: { type: String, enum: ['product', 'pack'], required: true },
        itemId: { type: Schema.Types.ObjectId, required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

const ProductTypeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    icon: { type: String, default: 'Package' },
    pastelColor: { type: String, default: '#EFF6FF' },
    isActive: { type: Boolean, default: true },
    isArchived: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const CategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    typeId: { type: Schema.Types.ObjectId, ref: 'ProductType', required: true },
    image: { type: String, default: '' },
    pastelColor: { type: String, default: '#EFF6FF' },
    ageRangeMode: { type: String, enum: ['optional', 'required', 'none'], default: 'optional' },
    isActive: { type: Boolean, default: true },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const AgeRangeSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    minAge: { type: Number, default: 0 },
    maxAge: { type: Number, default: 99 },
    isActive: { type: Boolean, default: true },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const PricingConfigSchema = new Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    globalCoefficient: { type: Number, default: 1.45, min: 1 },
    minPriceCoefficient: { type: Number, default: 1.2, min: 1 },
    defaultTransportFee: { type: Number, default: 0, min: 0 },
    defaultExtraChargePercent: { type: Number, default: 0, min: 0 },
    packForecastCoefficient: { type: Number, default: 1.4, min: 1 },
    packMinPriceCoefficient: { type: Number, default: 1.18, min: 1 },
    typeRules: [
      {
        typeId: { type: Schema.Types.ObjectId, ref: 'ProductType', required: true },
        forecastCoefficient: { type: Number, required: true, min: 1 },
        minPriceCoefficient: { type: Number, required: true, min: 1 },
        extraChargePercent: { type: Number, default: 0, min: 0 },
      },
    ],
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const SupplierSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    companyOrPageName: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    whatsapp: { type: String, default: '', trim: true },
    address: { type: String, default: '' },
    facebookUrl: { type: String, default: '' },
    websiteUrl: { type: String, default: '' },
    otherLinks: { type: String, default: '' },
    notes: { type: String, default: '' },
    firstContactDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['Prospect', 'Contacté', 'En négociation', 'Confirmé', 'Non retenu'],
      default: 'Prospect',
    },
    interactions: [
      {
        date: { type: Date, default: Date.now },
        futureProductId: { type: Schema.Types.ObjectId, ref: 'FutureProduct', default: null },
        contactSource: { type: String, default: 'Téléphone', trim: true },
        proposedUnitPrice: { type: Number, default: null },
        outcome: {
          type: String,
          enum: ['En attente de retour', 'Validée', 'Refusée', 'Info'],
          default: 'Info',
        },
        followUpDate: { type: Date, default: null },
        remindBeforeHours: { type: Number, default: 4, min: 0 },
        followUpDone: { type: Boolean, default: false },
        discussionCapture: { type: String, default: '' },
        note: { type: String, required: true },
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        userName: { type: String, default: '' },
      },
    ],
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const FutureProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    mainImage: { type: String, default: '' },
    extraImages: [{ type: String }],
    videos: [{ type: String }],
    description: { type: String, default: '' },
    discoverySource: {
      type: String,
      default: 'Facebook',
      trim: true,
    },
    customSourceLabel: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    sourcePublisher: { type: String, default: '' },
    discoveryDate: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    priority: { type: String, enum: ['Basse', 'Normale', 'Haute', 'Urgente'], default: 'Normale' },
    status: {
      type: String,
      enum: [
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
      ],
      default: 'Nouveau',
    },
    typeId: { type: Schema.Types.ObjectId, ref: 'ProductType', default: null },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    ageRangeId: { type: Schema.Types.ObjectId, ref: 'AgeRange', default: null },
    storeDecision: { type: String, enum: ['Oui', 'Non', 'À décider'], default: 'À décider' },
    convertedProductId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
FutureProductSchema.index(
  { convertedProductId: 1 },
  { unique: true, partialFilterExpression: { convertedProductId: { $type: 'objectId' } } }
);

const SupplierOfferSchema = new Schema(
  {
    futureProductId: { type: Schema.Types.ObjectId, ref: 'FutureProduct', required: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    minOrderQty: { type: Number, default: 1, min: 1 },
    tierPricing: [
      {
        minQty: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
      },
    ],
    desiredQty: { type: Number, default: 1, min: 1 },
    transportFee: { type: Number, default: 0, min: 0 },
    extraFees: { type: Number, default: 0, min: 0 },
    offerDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['Active', 'En négociation', 'Retenue', 'Refusée', 'Expirée'],
      default: 'Active',
    },
    paymentTerms: { type: String, default: '' },
    estimatedLeadDays: { type: Number, default: null },
    discussionCapture: { type: String, default: '' },
    notes: { type: String, default: '' },
    priceHistory: [
      {
        unitPrice: { type: Number, required: true },
        transportFee: { type: Number, default: 0 },
        extraFees: { type: Number, default: 0 },
        changedAt: { type: Date, default: Date.now },
        changedByName: { type: String, default: '' },
        note: { type: String, default: '' },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const PurchaseOrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    futureProductId: { type: Schema.Types.ObjectId, ref: 'FutureProduct', required: true },
    offerId: { type: Schema.Types.ObjectId, ref: 'SupplierOffer', default: null },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    quantity: { type: Number, required: true, min: 1 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    extraFees: { type: Number, default: 0, min: 0 },
    totalEstimatedCost: { type: Number, required: true, min: 0 },
    orderDate: { type: Date, default: Date.now },
    expectedDeliveryDate: { type: Date, default: null },
    orderStatus: {
      type: String,
      enum: ['À confirmer', 'Commandé', 'En attente', 'Partiellement reçu', 'Reçu', 'Annulé'],
      default: 'À confirmer',
    },
    paymentStatus: {
      type: String,
      default: 'Non payé',
      trim: true,
    },
    customPaymentStatus: { type: String, default: '' },
    linkedProductId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    stockPendingSynced: { type: Number, default: 0 },
    stockReceivedSynced: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const ProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    reference: { type: String, required: true, unique: true, trim: true },
    sku: { type: String, default: '', trim: true },
    images: [{ type: String }],
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    posterImage: { type: String, default: '' },
    highlights: [{ type: String }],
    videoUrl: { type: String, default: '' },
    faqs: [
      {
        question: { type: String, required: true, trim: true },
        answer: { type: String, required: true, trim: true },
      },
    ],
    similarProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    typeId: { type: Schema.Types.ObjectId, ref: 'ProductType', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    ageRangeId: { type: Schema.Types.ObjectId, ref: 'AgeRange', default: null },
    futureProductId: { type: Schema.Types.ObjectId, ref: 'FutureProduct', default: null },
    mainSupplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    supplierHistory: [
      {
        supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
        purchaseOrderId: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder' },
        unitPrice: { type: Number },
        date: { type: Date, default: Date.now },
      },
    ],
    purchasePrice: { type: Number, required: true, min: 0, default: 0 },
    transportFeePerUnit: { type: Number, min: 0, default: 0 },
    extraFeePerUnit: { type: Number, min: 0, default: 0 },
    estimatedCost: { type: Number, required: true, min: 0, default: 0 },
    forecastPrice: { type: Number, required: true, min: 0, default: 0 },
    minAllowedPrice: { type: Number, required: true, min: 0, default: 0 },
    storePrice: { type: Number, required: true, min: 0, default: 0 },
    promoOldPrice: { type: Number, default: null },
    isHotPromo: { type: Boolean, default: false },
    stockAvailable: { type: Number, default: 0 },
    stockReserved: { type: Number, default: 0, min: 0 },
    stockPending: { type: Number, default: 0, min: 0 },
    stockMinimum: { type: Number, default: 5, min: 0 },
    allowNegativeStock: { type: Boolean, default: false },
    status: { type: String, enum: ['Actif', 'Inactif', 'Archivé'], default: 'Actif' },
    visibleInStore: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
ProductSchema.index(
  { futureProductId: 1 },
  { unique: true, partialFilterExpression: { futureProductId: { $type: 'objectId' } } }
);

const StockMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true },
    previousAvailable: { type: Number, required: true },
    newAvailable: { type: Number, required: true },
    type: {
      type: String,
      enum: [
        'Entrée',
        'Sortie',
        'Ajustement',
        'Retour',
        'Réservation',
        'Libération de réservation',
        'Vente',
        'Annulation de vente',
      ],
      required: true,
    },
    reason: { type: String, default: '' },
    referenceType: { type: String, default: '' },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    referenceLabel: { type: String, default: '' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    userName: { type: String, default: 'Système' },
  },
  { timestamps: true }
);

const PackSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    reference: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    images: [{ type: String }],
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    usePreassembledStock: { type: Boolean, default: false },
    preassembledStock: { type: Number, default: 0, min: 0 },
    storePrice: { type: Number, required: true, min: 0 },
    promoOldPrice: { type: Number, default: null },
    status: { type: String, enum: ['Actif', 'Inactif', 'Archivé'], default: 'Actif' },
    visibleInStore: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const ProspectClientSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, default: '', trim: true },
    source: { type: String, default: 'Facebook' },
    notes: { type: String, default: '' },
    status: {
      type: String,
      default: 'Nouveau',
      trim: true,
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isArchived: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const InteractionSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'ProspectClient', required: true },
    targetType: { type: String, enum: ['product', 'pack'], required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    packId: { type: Schema.Types.ObjectId, ref: 'Pack', default: null },
    date: { type: Date, default: Date.now },
    time: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    proposedUnitPrice: { type: Number, required: true, min: 0 },
    hasDiscount: { type: Boolean, default: false },
    discountAmount: { type: Number, default: 0, min: 0 },
    finalProposedUnitPrice: { type: Number, required: true, min: 0 },
    minAllowedPriceAtTime: { type: Number, required: true, min: 0 },
    belowMinWarning: { type: Boolean, default: false },
    superAdminExceptionApproved: { type: Boolean, default: false },
    superAdminExceptionBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    superAdminExceptionNote: { type: String, default: '' },
    status: {
      type: String,
      default: 'Première prise de contact',
      trim: true,
    },
    contactSource: { type: String, default: 'Facebook', trim: true },
    discussionCapture: { type: String, default: '' },
    notes: { type: String, default: '' },
    nextContactDate: { type: Date, default: null },
    remindBeforeHours: { type: Number, default: 4, min: 0 },
    collaboratorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    collaboratorName: { type: String, required: true },
    convertedSaleId: { type: Schema.Types.ObjectId, ref: 'Sale', default: null },
  },
  { timestamps: true }
);
InteractionSchema.index(
  { convertedSaleId: 1 },
  { unique: true, partialFilterExpression: { convertedSaleId: { $type: 'objectId' } } }
);

const FollowUpSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'ProspectClient', required: true },
    interactionId: { type: Schema.Types.ObjectId, ref: 'Interaction', default: null },
    targetType: { type: String, enum: ['product', 'pack', 'general'], default: 'general' },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    packId: { type: Schema.Types.ObjectId, ref: 'Pack', default: null },
    scheduledDate: { type: Date, required: true },
    scheduledTime: { type: String, default: '' },
    reason: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['À faire', 'En cours', 'Terminé', 'Annulé'],
      default: 'À faire',
    },
    remindBeforeHours: { type: Number, default: 4, min: 0 },
    discussionCapture: { type: String, default: '' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedToName: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const SaleSchema = new Schema(
  {
    saleNumber: { type: String, required: true, unique: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'ProspectClient', required: true },
    interactionId: { type: Schema.Types.ObjectId, ref: 'Interaction', default: null },
    targetType: { type: String, enum: ['product', 'pack'], required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    packId: { type: Schema.Types.ObjectId, ref: 'Pack', default: null },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    saleDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['En attente', 'Confirmée', 'En préparation', 'Livrée', 'Annulée'],
      default: 'Confirmée',
    },
    stockState: {
      type: String,
      enum: ['none', 'reserved', 'deducted', 'released'],
      default: 'none',
    },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
SaleSchema.index(
  { interactionId: 1 },
  { unique: true, partialFilterExpression: { interactionId: { $type: 'objectId' } } }
);

const StoreOrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'StoreCustomer', default: null },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    normalizedPhone: { type: String, default: '', index: true },
    deliveryAddress: { type: String, required: true },
    city: { type: String, default: '' },
    deliveryNotes: { type: String, default: '' },
    source: {
      type: String,
      enum: ['Site Web', 'Facebook', 'TikTok', 'Instagram', 'WhatsApp', 'Autre'],
      default: 'Site Web',
    },
    paymentMethod: { type: String, enum: ['cash_on_delivery'], default: 'cash_on_delivery' },
    items: [
      {
        itemType: { type: String, enum: ['product', 'pack'], required: true },
        itemId: { type: Schema.Types.ObjectId, required: true },
        name: { type: String, required: true },
        reference: { type: String, default: '' },
        image: { type: String, default: '' },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        totalPrice: { type: Number, required: true, min: 0 },
      },
    ],
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['En cours', 'Confirmée (par tél)', 'Annulée'],
      default: 'En cours',
    },
    courierStatus: {
      type: String,
      enum: ['Pas encore prise par le livreur', 'Prise par le livreur', 'Retour'],
      default: 'Pas encore prise par le livreur',
    },
    deliveryStatus: {
      type: String,
      enum: ['En cours de livraison', 'Livrée au client', 'Retour'],
      default: 'En cours de livraison',
    },
    stockState: {
      type: String,
      enum: ['none', 'reserved', 'deducted', 'released'],
      default: 'none',
    },
    duplicateReviewed: { type: Boolean, default: false },
    idempotencyKey: { type: String },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
StoreOrderSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const ActivityLogSchema = new Schema(
  {
    actorType: { type: String, enum: ['staff', 'customer', 'system'], required: true },
    actorId: { type: Schema.Types.ObjectId, default: null },
    actorName: { type: String, required: true },
    actorRole: { type: String, default: '' },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: '' },
    entityLabel: { type: String, default: '' },
    details: { type: String, default: '' },
    oldValue: { type: Schema.Types.Mixed, default: null },
    newValue: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const StoreSettingsSchema = new Schema(
  {
    singletonKey: { type: String, default: 'default', unique: true },
    storeName: { type: String, default: 'MultiShop' },
    logoUrl: { type: String, default: '' },
    heroSlides: [
      {
        badge: { type: String, default: '' },
        titleStart: { type: String, default: '' },
        titleHighlight: { type: String, default: '' },
        subtitle: { type: String, default: '' },
        ctaLabel: { type: String, default: 'Voir nos produits' },
        ctaTo: { type: String, default: '/produits' },
        image: { type: String, default: '' },
      },
    ],
    currency: { type: String, default: 'DT' },
    allowNegativeStock: { type: Boolean, default: false },
    allowCollaboratorViewCost: { type: Boolean, default: true },
    blockBelowMinForCollaborator: { type: Boolean, default: true },
    aboutText: {
      type: String,
      default:
        'MultiShop sélectionne des produits de qualité au meilleur prix partout en Tunisie, avec paiement à la livraison et support client 7j/7.',
    },
    contactPhone: { type: String, default: '+216 00 000 000' },
    contactEmail: { type: String, default: 'contact@multishop.tn' },
    contactAddress: { type: String, default: 'Tunis, Tunisie' },
    customDiscoverySources: [{ type: String }],
    customClientStatuses: [{ type: String }],
    customInteractionStatuses: [{ type: String }],
    customPaymentStatuses: [{ type: String }],
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', UserSchema);
export const StoreCustomer =
  mongoose.models.StoreCustomer || mongoose.model('StoreCustomer', StoreCustomerSchema);
export const ProductType =
  mongoose.models.ProductType || mongoose.model('ProductType', ProductTypeSchema);
export const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);
export const AgeRange = mongoose.models.AgeRange || mongoose.model('AgeRange', AgeRangeSchema);
export const PricingConfig =
  mongoose.models.PricingConfig || mongoose.model('PricingConfig', PricingConfigSchema);
export const Supplier = mongoose.models.Supplier || mongoose.model('Supplier', SupplierSchema);
export const FutureProduct =
  mongoose.models.FutureProduct || mongoose.model('FutureProduct', FutureProductSchema);
export const SupplierOffer =
  mongoose.models.SupplierOffer || mongoose.model('SupplierOffer', SupplierOfferSchema);
export const PurchaseOrder =
  mongoose.models.PurchaseOrder || mongoose.model('PurchaseOrder', PurchaseOrderSchema);
export const Product = mongoose.models.Product || mongoose.model('Product', ProductSchema);
export const StockMovement =
  mongoose.models.StockMovement || mongoose.model('StockMovement', StockMovementSchema);
export const Pack = mongoose.models.Pack || mongoose.model('Pack', PackSchema);
export const ProspectClient =
  mongoose.models.ProspectClient || mongoose.model('ProspectClient', ProspectClientSchema);
export const Interaction =
  mongoose.models.Interaction || mongoose.model('Interaction', InteractionSchema);
export const FollowUp = mongoose.models.FollowUp || mongoose.model('FollowUp', FollowUpSchema);
export const Sale = mongoose.models.Sale || mongoose.model('Sale', SaleSchema);
export const StoreOrder =
  mongoose.models.StoreOrder || mongoose.model('StoreOrder', StoreOrderSchema);
export const ActivityLog =
  mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);
export const StoreSettings =
  mongoose.models.StoreSettings || mongoose.model('StoreSettings', StoreSettingsSchema);
