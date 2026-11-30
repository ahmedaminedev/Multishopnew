export type StaffRole = 'super_admin' | 'collaborator';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: StaffRole;
  isActive?: boolean;
  permissions: {
    viewCost?: boolean;
    manageTypesCategories?: boolean;
    approveOrders?: boolean;
  };
}

export interface StoreCustomer {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
}

export interface ProductTypeItem {
  id: string;
  name: string;
  slug: string;
  icon: string;
  pastelColor: string;
  isActive: boolean;
  isArchived: boolean;
  sortOrder: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  typeId: { _id: string; name: string } | string;
  image?: string;
  pastelColor: string;
  ageRangeMode: 'optional' | 'required' | 'none';
  isActive: boolean;
  isArchived: boolean;
}

export interface AgeRangeItem {
  id: string;
  label: string;
  minAge: number;
  maxAge: number;
  isActive: boolean;
  isArchived: boolean;
}

export interface PricingResult {
  purchasePrice?: number;
  transportFeePerUnit?: number;
  extraFeePerUnit?: number;
  extraChargeAmount?: number;
  estimatedCost?: number;
  forecastCoefficient?: number;
  minPriceCoefficient?: number;
  forecastPrice?: number;
  minAllowedPrice?: number;
  estimatedGrossMargin?: number;
  estimatedMarginPercent?: number;
}

export interface PublicProduct {
  id: string;
  name: string;
  reference: string;
  images: string[];
  description: string;
  type: { id: string; name: string } | null;
  category: { id: string; name: string } | null;
  ageRange: { id: string; label: string } | null;
  storePrice: number;
  promoOldPrice: number | null;
  promoDiscount: number;
  isHotPromo: boolean;
  inStock: boolean;
  availableQty: number;
}

export interface PublicPack {
  id: string;
  name: string;
  reference: string;
  description: string;
  images: string[];
  storePrice: number;
  promoOldPrice: number | null;
  promoDiscount?: number;
  inStock: boolean;
  availableQty: number;
  items: Array<{ id?: string; name: string; quantity: number; image?: string }>;
}

export interface CartItem {
  itemType: 'product' | 'pack';
  itemId: string;
  name: string;
  reference: string;
  image: string;
  unitPrice: number;
  quantity: number;
  availableQty: number;
  inStock: boolean;
  lineTotal: number;
}
