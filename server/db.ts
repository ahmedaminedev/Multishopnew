import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import { MongoBinary, MongoMemoryServer } from 'mongodb-memory-server';

let mongodInstance: MongoMemoryServer | null = null;
let connectionMode: 'external' | 'embedded' | 'disconnected' = 'disconnected';
let connectionError: string | null = null;

export function getDbStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    mode: connectionMode,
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

  // If an existing database is present, ensure WiredTiger journal/metadata are consistent before launch
  const wtMeta = path.join(dbDir, 'WiredTiger.wt');
  if (fs.existsSync(wtMeta)) {
    try {
      const binPath = await MongoBinary.getPath();
      execFileSync(binPath, ['--repair', '--dbpath', dbDir], {
        stdio: 'ignore',
        timeout: 20000,
      });
    } catch {
      // Corrupted unrecoverable local state: recreate a clean directory before starting MongoMemoryServer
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

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  const externalUri = (process.env.MONGODB_URI || '').trim();
  if (externalUri) {
    try {
      await mongoose.connect(externalUri, {
        serverSelectionTimeoutMS: 8000,
      });
      connectionMode = 'external';
      connectionError = null;
      console.log('[MongoDB] Connected to external MONGODB_URI');
      return;
    } catch (err) {
      connectionError = err instanceof Error ? err.message : 'Erreur de connexion MongoDB';
      console.error('[MongoDB] External connection failed:', connectionError);
      throw err;
    }
  }

  // Store embedded MongoDB outside the applet workspace directory so file sync never corrupts WiredTiger logs
  const baseDir = (process.env.MONGODB_DATA_DIR || '').trim() || path.join(os.homedir(), '.multishop-mongodb');
  const dirState = await preparePersistentDbDir(baseDir);

  if (dirState === 'ready') {
    try {
      mongodInstance = await MongoMemoryServer.create({
        instance: {
          dbName: 'multishop',
          dbPath: baseDir,
          storageEngine: 'wiredTiger',
        },
      });
      const uri = mongodInstance.getUri();
      await mongoose.connect(uri);
      connectionMode = 'embedded';
      connectionError = null;
      console.log('[MongoDB] Connected to local persistent MongoDB instance');
      return;
    } catch {
      // Fall through cleanly to ephemeral instance below
    }
  }

  try {
    mongodInstance = await MongoMemoryServer.create({
      instance: { dbName: 'multishop' },
    });
    const uri = mongodInstance.getUri();
    await mongoose.connect(uri);
    connectionMode = 'embedded';
    connectionError = null;
    console.log('[MongoDB] Connected to local ephemeral MongoDB instance');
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
