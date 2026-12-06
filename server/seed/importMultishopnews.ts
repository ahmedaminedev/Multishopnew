import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../db.ts';
import { User } from '../models.ts';
import { ensureDatabaseAndSuperAdmin } from '../services/bootstrapService.ts';
import { seedMultishopnewsFromFile } from '../services/seedService.ts';

async function run() {
  const force = process.argv.includes('--force');
  try {
    await connectDatabase();
    await ensureDatabaseAndSuperAdmin();
    const superAdmin = await User.findOne({ role: 'super_admin' }).select('_id').lean();
    const result = await seedMultishopnewsFromFile({
      force,
      superAdminId: superAdmin ? String(superAdmin._id) : undefined,
    });

    if (result.seeded) {
      console.log('[Seed multishopnews] Import réussi :', JSON.stringify(result.counts));
    } else {
      console.log(`[Seed multishopnews] Ignoré : ${result.reason} (utilisez --force pour réinitialiser)`);
    }
  } catch (err) {
    console.error('[Seed multishopnews] Erreur :', err);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

run();
