import crypto from 'crypto';
import { Interaction, Product, Sale, StoreOrder, User } from '../models.ts';
import { getOrCreatePricingConfig, getOrCreateStoreSettings } from '../pricing.ts';
import { hashPassword, verifyPassword } from '../security.ts';
import { logActivity } from './activityService.ts';
import { seedMultishopnewsFromFile } from './seedService.ts';

export const DEFAULT_SUPER_ADMIN = {
  firstName: 'Ahmed Amine',
  lastName: 'Nafti',
  name: 'Ahmed Amine Nafti',
  phone: '92702533',
  email: 'nafti.ahmed.amine@gmail.com',
};

export async function ensureDatabaseAndSuperAdmin(): Promise<void> {
  const envPassword = (process.env.SUPER_ADMIN_PASSWORD || '').trim();
  const hasEnvPassword = envPassword.length >= 6;

  let superAdmin = await User.findOne({ role: 'super_admin' });
  if (superAdmin) {
    if (hasEnvPassword) {
      const matchesCurrent = superAdmin.passwordHash
        ? await verifyPassword(envPassword, superAdmin.passwordHash).catch(() => false)
        : false;
      if (superAdmin.mustSetPassword || !matchesCurrent) {
        superAdmin.passwordHash = await hashPassword(envPassword);
        superAdmin.mustSetPassword = false;
        superAdmin.isActive = true;
        await superAdmin.save();
        console.log(`[MultiShop] Mot de passe Super Admin synchronisé (${superAdmin.email})`);
      }
    }
  } else {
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
      if (hasEnvPassword) {
        const matchesCurrent = existingByEmail.passwordHash
          ? await verifyPassword(envPassword, existingByEmail.passwordHash).catch(() => false)
          : false;
        if (existingByEmail.mustSetPassword || !matchesCurrent) {
          existingByEmail.passwordHash = await hashPassword(envPassword);
          existingByEmail.mustSetPassword = false;
        }
      }
      superAdmin = await existingByEmail.save();
    } else {
      const initialPassword = hasEnvPassword ? envPassword : crypto.randomBytes(32).toString('hex');
      const passwordHash = await hashPassword(initialPassword);

      superAdmin = await User.create({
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
        actorId: String(superAdmin._id),
        actorName: 'Système MultiShop',
        actorRole: 'system',
        action: 'Initialisation automatique base & Super Admin',
        entityType: 'User',
        entityId: String(superAdmin._id),
        entityLabel: `${superAdmin.name} (${superAdmin.email})`,
        details: `Téléphone: ${superAdmin.phone}`,
      });

      console.log(
        `[MultiShop] Super Admin prêt : ${DEFAULT_SUPER_ADMIN.name} (${DEFAULT_SUPER_ADMIN.email})`
      );
    }
  }

  // Auto-seed realistic multishopnews data from multishopnews.json if DB is empty
  await seedMultishopnewsFromFile({
    force: false,
    superAdminId: superAdmin ? String(superAdmin._id) : undefined,
  });

  // Ensure singleton settings/pricing configs & partial unique indexes always exist
  await Promise.all([
    getOrCreatePricingConfig(),
    getOrCreateStoreSettings(),
    Product.syncIndexes().catch(() => {}),
    StoreOrder.syncIndexes().catch(() => {}),
    Interaction.syncIndexes().catch(() => {}),
    Sale.syncIndexes().catch(() => {}),
  ]);
}
