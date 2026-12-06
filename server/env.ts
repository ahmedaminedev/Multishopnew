import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

if (process.env.NODE_ENV !== 'production') {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const parsedEnv = dotenv.parse(fs.readFileSync(envPath));
    if (parsedEnv.SUPER_ADMIN_PASSWORD && parsedEnv.SUPER_ADMIN_PASSWORD.trim().length >= 6) {
      process.env.SUPER_ADMIN_PASSWORD = parsedEnv.SUPER_ADMIN_PASSWORD.trim();
    }
  }
}
