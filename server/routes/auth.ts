import { Router } from 'express';
import crypto from 'crypto';
import { User, StoreCustomer } from '../models.ts';
import {
  type AuthenticatedRequest,
  clearAuthCookie,
  createCustomerMiddleware,
  createStaffMiddleware,
  CUSTOMER_COOKIE_NAME,
  hashPassword,
  isValidObjectId,
  requireSuperAdmin,
  sanitizeInput,
  setAuthCookie,
  signToken,
  STAFF_COOKIE_NAME,
  verifyPassword,
} from '../security.ts';
import { logActivity } from '../services/activityService.ts';

const router = Router();
const requireStaff = createStaffMiddleware(User);
const requireCustomer = createCustomerMiddleware(StoreCustomer);

// ================= BACK OFFICE AUTH & COLLABORATORS =================

router.get('/staff/bootstrap-status', async (_req, res) => {
  try {
    const superAdmin = await User.findOne({ role: 'super_admin' })
      .select('firstName lastName name email phone mustSetPassword')
      .lean();
    const requiresSetupCode = Boolean((process.env.ADMIN_SETUP_CODE || '').trim());
    const needsSetup = !superAdmin;
    const needsPasswordSetup = Boolean(superAdmin?.mustSetPassword);

    res.json({
      needsSetup,
      needsPasswordSetup,
      requiresSetupCode,
      superAdmin: needsPasswordSetup
        ? {
            firstName: superAdmin!.firstName || 'Ahmed Amine',
            lastName: superAdmin!.lastName || 'Nafti',
            name: superAdmin!.name,
            email: superAdmin!.email,
            phone: superAdmin!.phone,
          }
        : null,
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la vérification du statut administrateur.' });
  }
});

router.post('/staff/activate-super-admin', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const expectedCode = (process.env.ADMIN_SETUP_CODE || '').trim();
    if (expectedCode && body.setupCode !== expectedCode) {
      return res.status(403).json({ error: 'Code de configuration Super Admin invalide.' });
    }

    const admin = await User.findOne({ role: 'super_admin', mustSetPassword: true });
    if (!admin) {
      return res.status(409).json({ error: 'Le compte Super Admin est déjà activé.' });
    }

    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');
    if (password.length < 6) {
      return res.status(400).json({
        error: 'Le mot de passe doit contenir au moins 6 caractères.',
      });
    }
    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ error: 'Les mots de passe ne correspondent pas.' });
    }

    admin.passwordHash = await hashPassword(password);
    admin.mustSetPassword = false;
    await admin.save();

    await logActivity({
      actorType: 'staff',
      actorId: String(admin._id),
      actorName: admin.name,
      actorRole: 'super_admin',
      action: 'Activation initiale du mot de passe Super Admin',
      entityType: 'User',
      entityId: String(admin._id),
      entityLabel: admin.email,
    });

    const token = signToken({
      sub: String(admin._id),
      scope: 'staff',
      role: 'super_admin',
    });
    setAuthCookie(req, res, STAFF_COOKIE_NAME, token);

    res.json({
      token,
      user: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role,
        permissions: admin.permissions,
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de l’activation du compte Super Admin.' });
  }
});

router.post('/staff/bootstrap', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const expectedCode = (process.env.ADMIN_SETUP_CODE || '').trim();
    if (expectedCode && body.setupCode !== expectedCode) {
      return res.status(403).json({ error: 'Code de configuration Super Admin invalide.' });
    }

    const existingAdmin = await User.countDocuments({ role: 'super_admin' });
    if (existingAdmin > 0) {
      return res.status(409).json({ error: 'Un Super Admin est déjà configuré.' });
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const password = String(body.password || '');

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        error: 'Veuillez renseigner un nom, un email valide et un mot de passe (6 caractères min.).',
      });
    }

    const passwordHash = await hashPassword(password);
    const admin = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'super_admin',
      isActive: true,
      permissions: {
        viewCost: true,
        manageTypesCategories: true,
        approveOrders: true,
      },
    });

    await logActivity({
      actorType: 'staff',
      actorId: String(admin._id),
      actorName: admin.name,
      actorRole: 'super_admin',
      action: 'Création du compte Super Admin initial',
      entityType: 'User',
      entityId: String(admin._id),
      entityLabel: admin.email,
    });

    const token = signToken({
      sub: String(admin._id),
      scope: 'staff',
      role: 'super_admin',
    });
    setAuthCookie(req, res, STAFF_COOKIE_NAME, token);

    res.status(201).json({
      token,
      user: {
        id: String(admin._id),
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        role: admin.role,
        permissions: admin.permissions,
      },
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé.' });
    }
    res.status(500).json({ error: 'Erreur lors de la création du compte Super Admin.' });
  }
});

router.post('/staff/login', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const rawIdentifier = String(body.identifier || body.email || '').trim();
    const password = String(body.password || '');

    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: 'Email ou téléphone et mot de passe requis.' });
    }

    const user = await User.findOne({
      $or: [{ email: rawIdentifier.toLowerCase() }, { phone: rawIdentifier }],
    });
    if (!user) {
      return res.status(401).json({ error: 'Identifiants Back Office incorrects.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'Ce compte collaborateur est désactivé.' });
    }
    if (user.mustSetPassword) {
      return res.status(403).json({
        error: 'Veuillez définir votre mot de passe Super Admin initial avant la première connexion.',
        needsPasswordSetup: true,
      });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Identifiants Back Office incorrects.' });
    }

    const token = signToken({
      sub: String(user._id),
      scope: 'staff',
      role: user.role,
    });
    setAuthCookie(req, res, STAFF_COOKIE_NAME, token);

    res.json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        permissions: user.permissions,
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la connexion Back Office.' });
  }
});

router.post('/staff/logout', (req, res) => {
  clearAuthCookie(req, res, STAFF_COOKIE_NAME);
  res.json({ ok: true });
});

router.get('/staff/me', requireStaff, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.staffUser });
});

router.get('/staff/directory', requireStaff, async (_req, res) => {
  const staff = await User.find({ isActive: true })
    .select('_id name email role')
    .sort({ name: 1 })
    .lean();
  res.json({
    staff: staff.map((s: any) => ({
      id: String(s._id),
      name: s.name,
      email: s.email,
      role: s.role,
    })),
  });
});

// Collaborator Management (Super Admin only)
router.get('/staff/collaborators', requireStaff, requireSuperAdmin, async (_req, res) => {
  const users = await User.find({})
    .select('-passwordHash')
    .sort({ role: -1, createdAt: -1 })
    .lean();
  res.json({
    collaborators: users.map((u: any) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      isActive: u.isActive,
      permissions: u.permissions,
      notes: u.notes,
      createdAt: u.createdAt,
    })),
  });
});

router.post('/staff/collaborators', requireStaff, requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const password = String(body.password || '');

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        error: 'Nom, email valide et mot de passe (6 caractères minimum) sont requis.',
      });
    }

    const passwordHash = await hashPassword(password);
    const collab = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'collaborator',
      isActive: body.isActive !== false,
      permissions: {
        viewCost: body.permissions?.viewCost !== false,
        manageTypesCategories: body.permissions?.manageTypesCategories !== false,
        approveOrders: body.permissions?.approveOrders !== false,
      },
      notes: String(body.notes || ''),
      createdBy: req.staffUser!.id,
    });

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Création d’un collaborateur',
      entityType: 'User',
      entityId: String(collab._id),
      entityLabel: `${collab.name} (${collab.email})`,
    });

    res.status(201).json({
      collaborator: {
        id: String(collab._id),
        name: collab.name,
        email: collab.email,
        phone: collab.phone,
        role: collab.role,
        isActive: collab.isActive,
        permissions: collab.permissions,
        notes: collab.notes,
        createdAt: collab.createdAt,
      },
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Un compte existe déjà avec cet email.' });
    }
    res.status(500).json({ error: 'Impossible de créer le collaborateur.' });
  }
});

router.patch('/staff/collaborators/:id', requireStaff, requireSuperAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) return res.status(400).json({ error: 'Identifiant invalide.' });
    const body = sanitizeInput(req.body || {});
    const target = await User.findById(id);
    if (!target) return res.status(404).json({ error: 'Collaborateur introuvable.' });

    if (target.role === 'super_admin' && body.isActive === false) {
      return res.status(400).json({ error: 'Impossible de désactiver le Super Admin principal.' });
    }

    const oldSnapshot = {
      name: target.name,
      isActive: target.isActive,
      permissions: target.permissions,
    };

    if (body.name !== undefined) target.name = String(body.name).trim();
    if (body.email !== undefined) target.email = String(body.email).trim().toLowerCase();
    if (body.phone !== undefined) target.phone = String(body.phone).trim();
    if (body.notes !== undefined) target.notes = String(body.notes);
    if (body.isActive !== undefined && target.role !== 'super_admin') {
      target.isActive = Boolean(body.isActive);
    }
    if (body.permissions && typeof body.permissions === 'object') {
      target.permissions = {
        viewCost: body.permissions.viewCost !== undefined ? Boolean(body.permissions.viewCost) : target.permissions.viewCost,
        manageTypesCategories:
          body.permissions.manageTypesCategories !== undefined
            ? Boolean(body.permissions.manageTypesCategories)
            : target.permissions.manageTypesCategories,
        approveOrders:
          body.permissions.approveOrders !== undefined
            ? Boolean(body.permissions.approveOrders)
            : target.permissions.approveOrders,
      };
    }
    if (body.newPassword && String(body.newPassword).length >= 6) {
      target.passwordHash = await hashPassword(String(body.newPassword));
    }

    await target.save();

    await logActivity({
      actorType: 'staff',
      actorId: req.staffUser!.id,
      actorName: req.staffUser!.name,
      actorRole: req.staffUser!.role,
      action: 'Modification d’un collaborateur',
      entityType: 'User',
      entityId: String(target._id),
      entityLabel: target.name,
      oldValue: oldSnapshot,
      newValue: { name: target.name, isActive: target.isActive, permissions: target.permissions },
    });

    res.json({
      collaborator: {
        id: String(target._id),
        name: target.name,
        email: target.email,
        phone: target.phone,
        role: target.role,
        isActive: target.isActive,
        permissions: target.permissions,
        notes: target.notes,
        createdAt: target.createdAt,
      },
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé.' });
    }
    res.status(500).json({ error: 'Erreur lors de la mise à jour du collaborateur.' });
  }
});

// ================= FRONT OFFICE CLIENT AUTH =================

router.post('/customer/register', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const phone = String(body.phone || '').trim();
    const email = body.email ? String(body.email).trim().toLowerCase() : undefined;
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!firstName || !lastName || !phone || password.length < 6) {
      return res.status(400).json({
        error: 'Prénom, nom, téléphone et mot de passe (6 caractères min.) sont obligatoires.',
      });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Les mots de passe ne correspondent pas.' });
    }

    const existingPhone = await StoreCustomer.findOne({ phone }).lean();
    if (existingPhone) {
      return res.status(409).json({ error: 'Un compte client existe déjà avec ce numéro de téléphone.' });
    }
    if (email) {
      const existingEmail = await StoreCustomer.findOne({ email }).lean();
      if (existingEmail) {
        return res.status(409).json({ error: 'Un compte client existe déjà avec cet email.' });
      }
    }

    const passwordHash = await hashPassword(password);
    const customer = await StoreCustomer.create({
      firstName,
      lastName,
      phone,
      email,
      passwordHash,
      address: String(body.address || ''),
      city: String(body.city || ''),
    });

    await logActivity({
      actorType: 'customer',
      actorId: String(customer._id),
      actorName: `${customer.firstName} ${customer.lastName}`,
      actorRole: 'customer',
      action: 'Inscription client boutique',
      entityType: 'StoreCustomer',
      entityId: String(customer._id),
      entityLabel: customer.phone,
    });

    const token = signToken({ sub: String(customer._id), scope: 'customer' });
    setAuthCookie(req, res, CUSTOMER_COOKIE_NAME, token);
    res.status(201).json({
      token,
      customer: {
        id: String(customer._id),
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        email: customer.email || '',
        address: customer.address,
        city: customer.city,
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la création du compte client.' });
  }
});

router.post('/customer/login', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const identifier = String(body.identifier || '').trim();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Téléphone/email et mot de passe requis.' });
    }

    const customer = await StoreCustomer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    });
    if (!customer) {
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }
    if (!customer.isActive) {
      return res.status(403).json({ error: 'Votre compte client est désactivé.' });
    }

    const valid = await verifyPassword(password, customer.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    const token = signToken({ sub: String(customer._id), scope: 'customer' });
    setAuthCookie(req, res, CUSTOMER_COOKIE_NAME, token);
    res.json({
      token,
      customer: {
        id: String(customer._id),
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        email: customer.email || '',
        address: customer.address,
        city: customer.city,
      },
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la connexion client.' });
  }
});

router.post('/customer/logout', (req, res) => {
  clearAuthCookie(req, res, CUSTOMER_COOKIE_NAME);
  res.json({ ok: true });
});

router.post('/customer/forgot-password', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const identifier = String(body.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({ error: 'Veuillez indiquer votre téléphone ou email.' });
    }
    const customer = await StoreCustomer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    });
    if (!customer) {
      return res.json({
        message: 'Si un compte correspond, un code de réinitialisation a été généré.',
      });
    }
    const code = crypto.randomInt(100000, 999999).toString();
    customer.resetTokenHash = crypto.createHash('sha256').update(code).digest('hex');
    customer.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
    await customer.save();

    res.json({
      message: 'Un code de réinitialisation temporaire (valable 15 min) a été généré.',
      previewResetCode: process.env.NODE_ENV !== 'production' ? code : undefined,
    });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la demande de réinitialisation.' });
  }
});

router.post('/customer/reset-password', async (req, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const identifier = String(body.identifier || '').trim();
    const code = String(body.code || '').trim();
    const newPassword = String(body.newPassword || '');

    if (!identifier || !code || newPassword.length < 6) {
      return res.status(400).json({ error: 'Code et nouveau mot de passe (6 caractères min.) requis.' });
    }
    const customer = await StoreCustomer.findOne({
      $or: [{ phone: identifier }, { email: identifier.toLowerCase() }],
    });
    if (!customer || !customer.resetTokenHash || !customer.resetTokenExpires) {
      return res.status(400).json({ error: 'Demande de réinitialisation invalide.' });
    }
    if (customer.resetTokenExpires.getTime() < Date.now()) {
      return res.status(400).json({ error: 'Le code de réinitialisation a expiré.' });
    }
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    if (codeHash !== customer.resetTokenHash) {
      return res.status(400).json({ error: 'Code de réinitialisation incorrect.' });
    }

    customer.passwordHash = await hashPassword(newPassword);
    customer.resetTokenHash = null;
    customer.resetTokenExpires = null;
    await customer.save();

    res.json({ message: 'Mot de passe mis à jour avec succès. Vous pouvez vous connecter.' });
  } catch {
    res.status(500).json({ error: 'Erreur lors de la réinitialisation.' });
  }
});

router.get('/customer/me', requireCustomer, async (req: AuthenticatedRequest, res) => {
  const customer = await StoreCustomer.findById(req.customerUser!.id)
    .select('-passwordHash -resetTokenHash -resetTokenExpires')
    .lean();
  if (!customer) return res.status(404).json({ error: 'Client introuvable.' });
  res.json({
    customer: {
      id: String(customer._id),
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      email: customer.email || '',
      address: customer.address,
      city: customer.city,
    },
  });
});

router.patch('/customer/profile', requireCustomer, async (req: AuthenticatedRequest, res) => {
  try {
    const body = sanitizeInput(req.body || {});
    const customer = await StoreCustomer.findById(req.customerUser!.id);
    if (!customer) return res.status(404).json({ error: 'Client introuvable.' });

    if (body.firstName !== undefined) customer.firstName = String(body.firstName).trim();
    if (body.lastName !== undefined) customer.lastName = String(body.lastName).trim();
    if (body.address !== undefined) customer.address = String(body.address).trim();
    if (body.city !== undefined) customer.city = String(body.city).trim();
    if (body.email !== undefined) {
      customer.email = body.email ? String(body.email).trim().toLowerCase() : undefined;
    }

    await customer.save();
    res.json({
      customer: {
        id: String(customer._id),
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone,
        email: customer.email || '',
        address: customer.address,
        city: customer.city,
      },
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Cet email est déjà utilisé.' });
    }
    res.status(500).json({ error: 'Erreur lors de la mise à jour du profil.' });
  }
});

export default router;
