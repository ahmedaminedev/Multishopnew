import './server/env.ts';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, disconnectDatabase, getDbStatus } from './server/db.ts';
import { ensureDatabaseAndSuperAdmin } from './server/services/bootstrapService.ts';
import authRoutes from './server/routes/auth.ts';
import sourcingRoutes from './server/routes/sourcing.ts';
import catalogRoutes from './server/routes/catalog.ts';
import prospectionRoutes from './server/routes/prospection.ts';
import storefrontRoutes from './server/routes/storefront.ts';
import dashboardRoutes from './server/routes/dashboard.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  // Serve uploaded images safely
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir));

  // Connect MongoDB and auto-initialize database & Super Admin before handling API traffic
  try {
    await connectDatabase();
    await ensureDatabaseAndSuperAdmin();
  } catch (err) {
    console.error('[Server] MongoDB failed to connect at boot:', err);
  }

  app.get('/api/health', (_req, res) => {
    const db = getDbStatus();
    res.json({ ok: db.connected, db });
  });

  // Guard API routes if MongoDB is disconnected
  app.use('/api', (req, res, next) => {
    if (req.path === '/health') return next();
    const db = getDbStatus();
    if (!db.connected) {
      return res.status(503).json({
        error:
          'Base de données MongoDB indisponible. Vérifiez la variable MONGODB_URI dans vos secrets.',
        dbError: db.error,
      });
    }
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', sourcingRoutes);
  app.use('/api/admin', catalogRoutes);
  app.use('/api/admin', prospectionRoutes);
  app.use('/api/admin', dashboardRoutes);
  app.use('/api/store', storefrontRoutes);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patchedCode = result.code
          .replace('console.debug("[vite] connecting...");', '')
          .replace('transport.connect(createHMRHandler(handleMessage));', '');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patchedCode);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[MultiShop] Server running on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(async () => {
      await disconnectDatabase();
      process.exit(0);
    }, 4000).unref();
  };

  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);
}

startServer();
