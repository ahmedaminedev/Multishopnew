import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import { MongoBinary, MongoMemoryServer } from 'mongodb-memory-server';

mongoose.set('bufferCommands', false);

export const DEFAULT_DB_NAME = 'multishopnews';

let mongodInstance: MongoMemoryServer | null = null;
let connectionMode: 'external' | 'local' | 'embedded' | 'disconnected' = 'disconnected';
let connectionError: string | null = null;

export function getDbStatus() {
  const clientAny = mongoose.connection as any;
  return {
    connected: mongoose.connection.readyState === 1,
    mode: connectionMode,
    dbName: mongoose.connection.name || DEFAULT_DB_NAME,
    host: clientAny?.host || '',
    port: typeof clientAny?.port === 'number' ? clientAny.port : null,
    error: connectionError,
  };
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function preparePersistentDbDir(dbDir: string): Promise<'ready' | 'locked' | 'unwritable'> {
  try {
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    fs.accessSync(dbDir, fs.constants.W_OK);
  } catch {
    return 'unwritable';
  }

  const lockFile = path.join(dbDir, 'mongod.lock');
  if (fs.existsSync(lockFile)) {
    const lockContent = fs.readFileSync(lockFile, 'utf8').trim();
    if (lockContent) {
      const lockedPid = Number(lockContent);
      if (isPidAlive(lockedPid)) {
        return 'locked';
      }
    }
  }

  const wtMeta = path.join(dbDir, 'WiredTiger.wt');
  if (fs.existsSync(wtMeta)) {
    try {
      const binPath = await MongoBinary.getPath();
      execFileSync(binPath, ['--repair', '--dbpath', dbDir], {
        stdio: 'ignore',
        timeout: 20000,
      });
    } catch {
      try {
        fs.rmSync(dbDir, { recursive: true, force: true });
        fs.mkdirSync(dbDir, { recursive: true });
      } catch {
        return 'unwritable';
      }
    }
  }

  return 'ready';
}

function isLoopbackMongoUri(uri: string): boolean {
  if (!uri.startsWith('mongodb://')) return false;
  const withoutProto = uri.slice('mongodb://'.length);
  const authorityAndRest = withoutProto.split('/')[0] || '';
  const hostSection = authorityAndRest.includes('@')
    ? authorityAndRest.split('@').slice(1).join('@')
    : authorityAndRest;
  const hosts = hostSection.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (hosts.length === 0) return false;
  return hosts.every((hostPort) => {
    const host = hostPort.startsWith('[')
      ? hostPort.slice(1, hostPort.indexOf(']'))
      : hostPort.split(':')[0];
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  });
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  const externalUri = (process.env.MONGODB_URI || '').trim();
  if (externalUri) {
    const loopbackUri = isLoopbackMongoUri(externalUri);
    try {
      await mongoose.connect(externalUri, {
        dbName: DEFAULT_DB_NAME,
        serverSelectionTimeoutMS: loopbackUri ? 2500 : 8000,
        connectTimeoutMS: loopbackUri ? 2500 : 8000,
      });
      connectionMode = loopbackUri ? 'local' : 'external';
      connectionError = null;
      console.log(
        `[MongoDB] Connected to ${loopbackUri ? 'local' : 'external'} MONGODB_URI (db forced: ${mongoose.connection.name})`
      );
      return;
    } catch (err) {
      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }
      } catch {}
      if (!loopbackUri) {
        connectionError = err instanceof Error ? err.message : 'Erreur de connexion MongoDB';
        console.error('[MongoDB] External connection failed:', connectionError);
        throw err;
      }
      console.warn(
        '[MongoDB] Local MONGODB_URI (localhost/127.0.0.1) unreachable — falling back to embedded multishopnews.'
      );
    }
  }

  // Try user's local MongoDB daemon (both IPv4 127.0.0.1 and localhost/IPv6 on Windows/macOS/Linux)
  const localCandidates = Array.from(
    new Set(
      [
        (process.env.LOCAL_MONGODB_URI || '').trim(),
        `mongodb://127.0.0.1:27017/${DEFAULT_DB_NAME}`,
        `mongodb://localhost:27017/${DEFAULT_DB_NAME}`,
      ].filter(Boolean)
    )
  );

  for (const candidateUri of localCandidates) {
    try {
      await mongoose.connect(candidateUri, {
        dbName: DEFAULT_DB_NAME,
        serverSelectionTimeoutMS: 2500,
        connectTimeoutMS: 2500,
      });
      connectionMode = 'local';
      connectionError = null;
      console.log(`[MongoDB] Connected to local MongoDB server (${candidateUri}, db: ${mongoose.connection.name})`);
      return;
    } catch {
      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }
      } catch {}
    }
  }

  // Fallback to persistent local embedded MongoDB stored outside the workspace (cloud preview or machines without mongod)
  const baseDir =
    (process.env.MONGODB_DATA_DIR || '').trim() || path.join(os.homedir(), '.multishopnews-mongodb');
  const dirState = await preparePersistentDbDir(baseDir);

  if (dirState === 'ready') {
    try {
      mongodInstance = await MongoMemoryServer.create({
        instance: {
          dbName: DEFAULT_DB_NAME,
          dbPath: baseDir,
          storageEngine: 'wiredTiger',
        },
      });
      const uri = mongodInstance.getUri(DEFAULT_DB_NAME);
      await mongoose.connect(uri, { dbName: DEFAULT_DB_NAME });
      connectionMode = 'embedded';
      connectionError = null;
      console.log(`[MongoDB] Connected to persistent embedded MongoDB (db: ${mongoose.connection.name})`);
      return;
    } catch {
      try {
        if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
      } catch {}
    }
  }

  try {
    mongodInstance = await MongoMemoryServer.create({
      instance: { dbName: DEFAULT_DB_NAME },
    });
    const uri = mongodInstance.getUri(DEFAULT_DB_NAME);
    await mongoose.connect(uri, { dbName: DEFAULT_DB_NAME });
    connectionMode = 'embedded';
    connectionError = null;
    console.log(`[MongoDB] Connected to ephemeral embedded MongoDB (db: ${mongoose.connection.name})`);
  } catch (innerErr) {
    connectionMode = 'disconnected';
    connectionError = innerErr instanceof Error ? innerErr.message : 'Impossible de démarrer MongoDB';
    console.error('[MongoDB] Startup failed:', connectionError);
    throw innerErr;
  }
}

export async function disconnectDatabase(): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } finally {
    if (mongodInstance) {
      await mongodInstance.stop();
      mongodInstance = null;
    }
  }
}
