import { PricingConfig, StoreSettings } from './models.ts';

export function roundTnd(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export async function getOrCreatePricingConfig() {
  let config = await PricingConfig.findOne({ singletonKey: 'default' }).lean();
  if (!config) {
    const created = await PricingConfig.create({ singletonKey: 'default' });
    config = created.toObject();
  }
  return config;
}

export async function getOrCreateStoreSettings() {
  let settings = await StoreSettings.findOne({ singletonKey: 'default' }).lean();
  if (!settings) {
    const created = await StoreSettings.create({ singletonKey: 'default' });
    settings = created.toObject();
  }
  return settings;
}

export interface ProductPricingInput {
  unitPrice: number;
  quantity?: number;
  transportFee?: number;
  extraFees?: number;
  typeId?: string | null;
}

export interface ComputedPricingResult {
  purchasePrice: number;
  transportFeePerUnit: number;
  extraFeePerUnit: number;
  extraChargeAmount: number;
  estimatedCost: number;
  forecastCoefficient: number;
  minPriceCoefficient: number;
  forecastPrice: number;
  minAllowedPrice: number;
  estimatedGrossMargin: number;
  estimatedMarginPercent: number;
}

export async function calculateProductPricing(
  input: ProductPricingInput
): Promise<ComputedPricingResult> {
  const config = await getOrCreatePricingConfig();
  const qty = Math.max(1, Number(input.quantity) || 1);
  const unitPrice = Math.max(0, Number(input.unitPrice) || 0);
  const transportFee = Math.max(0, Number(input.transportFee ?? config.defaultTransportFee) || 0);
  const extraFees = Math.max(0, Number(input.extraFees) || 0);

  const transportFeePerUnit = roundTnd(transportFee / qty);
  const extraFeePerUnit = roundTnd(extraFees / qty);

  let forecastCoefficient = Number(config.globalCoefficient) || 1.45;
  let minPriceCoefficient = Number(config.minPriceCoefficient) || 1.2;
  let extraChargePercent = Number(config.defaultExtraChargePercent) || 0;

  if (input.typeId && Array.isArray(config.typeRules)) {
    const rule = config.typeRules.find(
      (r: any) => String(r.typeId) === String(input.typeId)
    );
    if (rule) {
      forecastCoefficient = Number(rule.forecastCoefficient) || forecastCoefficient;
      minPriceCoefficient = Number(rule.minPriceCoefficient) || minPriceCoefficient;
      extraChargePercent = Number(rule.extraChargePercent ?? extraChargePercent) || 0;
    }
  }

  const baseCost = unitPrice + transportFeePerUnit + extraFeePerUnit;
  const extraChargeAmount = roundTnd(baseCost * (extraChargePercent / 100));
  const estimatedCost = roundTnd(baseCost + extraChargeAmount);

  const forecastPrice = roundTnd(estimatedCost * forecastCoefficient);
  const minAllowedPrice = roundTnd(estimatedCost * minPriceCoefficient);
  const estimatedGrossMargin = roundTnd(forecastPrice - estimatedCost);
  const estimatedMarginPercent =
    forecastPrice > 0 ? roundTnd((estimatedGrossMargin / forecastPrice) * 100) : 0;

  return {
    purchasePrice: roundTnd(unitPrice),
    transportFeePerUnit,
    extraFeePerUnit,
    extraChargeAmount,
    estimatedCost,
    forecastCoefficient,
    minPriceCoefficient,
    forecastPrice,
    minAllowedPrice,
    estimatedGrossMargin,
    estimatedMarginPercent,
  };
}

export async function calculatePackPricing(
  components: Array<{ estimatedCost: number; quantity: number }>,
  sellingPrice?: number
) {
  const config = await getOrCreatePricingConfig();
  const forecastCoeff = Number(config.packForecastCoefficient) || 1.4;
  const minCoeff = Number(config.packMinPriceCoefficient) || 1.18;

  const estimatedCost = roundTnd(
    components.reduce((acc, item) => acc + Number(item.estimatedCost || 0) * Number(item.quantity || 1), 0)
  );
  const forecastPrice = roundTnd(estimatedCost * forecastCoeff);
  const minAllowedPrice = roundTnd(estimatedCost * minCoeff);
  const activeSellPrice = sellingPrice !== undefined ? Number(sellingPrice) : forecastPrice;
  const estimatedGrossMargin = roundTnd(activeSellPrice - estimatedCost);
  const estimatedMarginPercent =
    activeSellPrice > 0 ? roundTnd((estimatedGrossMargin / activeSellPrice) * 100) : 0;

  return {
    estimatedCost,
    forecastCoefficient: forecastCoeff,
    minPriceCoefficient: minCoeff,
    forecastPrice,
    minAllowedPrice,
    estimatedGrossMargin,
    estimatedMarginPercent,
  };
}

export function filterPricingForStaff(
  pricing: Partial<ComputedPricingResult>,
  role: 'super_admin' | 'collaborator',
  canCollaboratorViewCost = true
) {
  if (role === 'super_admin') {
    return pricing;
  }
  // Collaborator NEVER sees coefficients or raw formulas
  return {
    estimatedCost: canCollaboratorViewCost ? pricing.estimatedCost : undefined,
    forecastPrice: pricing.forecastPrice,
    minAllowedPrice: pricing.minAllowedPrice,
  };
}
