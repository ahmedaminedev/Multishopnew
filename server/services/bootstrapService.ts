import crypto from 'crypto';
import { Interaction, Product, Sale, StoreOrder, User } from '../models.ts';
import { getOrCreatePricingConfig, getOrCreateStoreSettings } from '../pricing.ts';
import { hashPassword } from '../security.ts';
import { logActivity } from './activityService.ts';

export const DEFAULT_SUPER_ADMIN = {
  firstName: 'Ahmed Amine',
  lastName: 'Nafti',
  name: 'Ahmed Amine Nafti',
  phone: '92702533',
  email: 'nafti.ahmed.amine@gmail.com',
};

export async function ensureDatabaseAndSuperAdmin(): Promise<void> {
  // Ensure core singleton collections and partial unique indexes exist cleanly
  await Promise.all([
    getOrCreatePricingConfig(),
    getOrCreateStoreSettings(),
    Product.syncIndexes().catch(() => {}),
    StoreOrder.syncIndexes().catch(() => {}),
    Interaction.syncIndexes().catch(() => {}),
    Sale.syncIndexes().catch(() => {}),
  ]);

  const existingSuperAdmin = await User.findOne({ role: 'super_admin' });
  if (existingSuperAdmin) {
    const envPassword = (process.env.SUPER_ADMIN_PASSWORD || '').trim();
    if (existingSuperAdmin.mustSetPassword && envPassword.length >= 6) {
      existingSuperAdmin.passwordHash = await hashPassword(envPassword);
      existingSuperAdmin.mustSetPassword = false;
      await existingSuperAdmin.save();
    }
    return;
  }

  const existingByEmail = await User.findOne({ email: DEFAULT_SUPER_ADMIN.email });
  if (existingByEmail) {
    existingByEmail.role = 'super_admin';
    existingByEmail.isActive = true;
    existingByEmail.firstName = existingByEmail.firstName || DEFAULT_SUPER_ADMIN.firstName;
    existingByEmail.lastName = existingByEmail.lastName || DEFAULT_SUPER_ADMIN.lastName;
    existingByEmail.phone = existingByEmail.phone || DEFAULT_SUPER_ADMIN.phone;
    existingByEmail.permissions = {
      viewCost: true,
      manageTypesCategories: true,
      approveOrders: true,
    };
    await existingByEmail.save();
    return;
  }

  const envPassword = (process.env.SUPER_ADMIN_PASSWORD || '').trim();
  const hasEnvPassword = envPassword.length >= 6;
  const initialPassword = hasEnvPassword ? envPassword : crypto.randomBytes(32).toString('hex');
  const passwordHash = await hashPassword(initialPassword);

  const created = await User.create({
    firstName: DEFAULT_SUPER_ADMIN.firstName,
    lastName: DEFAULT_SUPER_ADMIN.lastName,
    name: DEFAULT_SUPER_ADMIN.name,
    email: DEFAULT_SUPER_ADMIN.email,
    phone: DEFAULT_SUPER_ADMIN.phone,
    passwordHash,
    mustSetPassword: !hasEnvPassword,
    role: 'super_admin',
    isActive: true,
    permissions: {
      viewCost: true,
      manageTypesCategories: true,
      approveOrders: true,
    },
  });

  await logActivity({
    actorType: 'system',
    actorId: String(created._id),
    actorName: 'Système MultiShop',
    actorRole: 'system',
    action: 'Initialisation automatique base & Super Admin',
    entityType: 'User',
    entityId: String(created._id),
    entityLabel: `${created.name} (${created.email})`,
    details: `Téléphone: ${created.phone}`,
  });

  console.log(
    `[MultiShop] Base initialisée & Super Admin prêt : ${DEFAULT_SUPER_ADMIN.name} (${DEFAULT_SUPER_ADMIN.email})`
  );
}
