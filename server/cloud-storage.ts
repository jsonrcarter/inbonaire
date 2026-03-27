import { logger } from './logger';
import { objectStorageClient } from './replit_integrations/object_storage/objectStorage';
import { safeErrorMessage, safeErrorCode } from './utils/errors';
import path from 'path';
import fs from 'fs';
import http from 'http';

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), '.uploads');

let useLocalFallback = false;
let storageReady = false;

function getPrivateObjectDir(): string {
  const dir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!dir) {
    throw new Error(
      "PRIVATE_OBJECT_DIR not set. Object storage is not initialized."
    );
  }
  return dir;
}

function parseObjectPath(path: string): {
  bucketName: string;
  objectName: string;
} {
  if (!path.startsWith("/")) {
    path = `/${path}`;
  }
  const pathParts = path.split("/");
  if (pathParts.length < 3) {
    throw new Error("Invalid path: must contain at least a bucket name");
  }

  const bucketName = pathParts[1];
  const objectName = pathParts.slice(2).join("/");

  return {
    bucketName,
    objectName,
  };
}

function ensureLocalDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function validateLocalPath(filePath: string): string {
  const uploadsRoot = path.resolve(LOCAL_UPLOAD_DIR, 'uploads');
  const resolved = path.resolve(LOCAL_UPLOAD_DIR, 'uploads', filePath);
  if (!resolved.startsWith(uploadsRoot + path.sep) && resolved !== uploadsRoot) {
    throw new Error('Invalid file path: path traversal detected');
  }
  return resolved;
}

function saveLocal(filePath: string, buffer: Buffer): string {
  const localPath = validateLocalPath(filePath);
  ensureLocalDir(localPath);
  fs.writeFileSync(localPath, buffer);
  logger.info(`[LocalStorage] File saved: ${filePath} (${buffer.length} bytes)`);
  return `/objects/uploads/${filePath}`;
}

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

/**
 * Probes the Replit GCS sidecar token endpoint to verify it is reachable.
 * Returns structured diagnostics for logging.
 */
async function probeSidecarEndpoint(): Promise<{ reachable: boolean; statusCode?: number; error?: string }> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({ reachable: false, error: 'timeout' });
    }, 3000);

    const req = http.get(`${REPLIT_SIDECAR_ENDPOINT}/credential`, (res) => {
      clearTimeout(timeout);
      res.resume();
      resolve({ reachable: true, statusCode: res.statusCode });
    });

    req.on('error', (err: unknown) => {
      clearTimeout(timeout);
      resolve({ reachable: false, error: safeErrorMessage(err) });
    });

    req.end();
  });
}

async function tryGcsHealthCheck(bucketName: string): Promise<boolean> {
  try {
    const bucket = objectStorageClient.bucket(bucketName);
    const testFile = bucket.file('.private/uploads/.health-check');
    await testFile.save(Buffer.from('ok'), { resumable: false });
    await testFile.delete({ ignoreNotFound: true });
    return true;
  } catch (err: unknown) {
    const code = safeErrorCode(err);
    const msg = safeErrorMessage(err);
    logger.warn(`[ObjectStorage] GCS health check error`, { code, message: msg });
    return false;
  }
}

export async function validateObjectStorageConfig(): Promise<void> {
  const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!privateDir) {
    logger.warn("[ObjectStorage] PRIVATE_OBJECT_DIR is not set — using local filesystem for uploads");
    useLocalFallback = true;
    ensureLocalDir(path.join(LOCAL_UPLOAD_DIR, 'uploads', '.keep'));
    storageReady = true;
    return;
  }

  const { bucketName } = parseObjectPath(privateDir);
  const publicPaths = process.env.PUBLIC_OBJECT_SEARCH_PATHS || "";
  logger.info(`[ObjectStorage] Configured bucket: ${bucketName}`);
  logger.info(`[ObjectStorage] PRIVATE_OBJECT_DIR: ${privateDir}`);
  logger.info(`[ObjectStorage] PUBLIC_OBJECT_SEARCH_PATHS: ${publicPaths}`);

  ensureLocalDir(path.join(LOCAL_UPLOAD_DIR, 'uploads', '.keep'));

  // Probe the sidecar to surface connectivity diagnostics before attempting GCS ops
  const sidecar = await probeSidecarEndpoint();
  if (sidecar.reachable) {
    logger.info(`[ObjectStorage] GCS sidecar reachable (HTTP ${sidecar.statusCode})`);
  } else {
    logger.warn(`[ObjectStorage] GCS sidecar not reachable`, { reason: sidecar.error });
  }

  const initialOk = await tryGcsHealthCheck(bucketName);
  if (initialOk) {
    logger.info(`[ObjectStorage] GCS upload verified OK for bucket "${bucketName}"`);
    useLocalFallback = false;
    storageReady = true;
    return;
  }

  logger.warn(`[ObjectStorage] GCS initial health check failed — using local filesystem fallback while retrying in background`);
  useLocalFallback = true;
  storageReady = true;

  // Retry GCS connection in the background with increasing delays (30s, 60s, 120s)
  const retryDelays = [30000, 60000, 120000];
  (async () => {
    for (const delay of retryDelays) {
      await new Promise(resolve => setTimeout(resolve, delay));
      logger.info(`[ObjectStorage] Retrying GCS connection for bucket "${bucketName}"...`);
      const ok = await tryGcsHealthCheck(bucketName);
      if (ok) {
        useLocalFallback = false;
        logger.info(`[ObjectStorage] GCS connection restored — switching to cloud storage`);
        return;
      }
      logger.warn(`[ObjectStorage] GCS retry failed — still using local filesystem fallback`);
    }
    logger.warn(`[ObjectStorage] GCS connection could not be established after retries — local filesystem fallback is permanent for this session`);
  })().catch(() => {});
}

export const deleteObjectStorageFile = async (servedPath: string): Promise<void> => {
  const prefix = '/objects/uploads/';
  if (!servedPath || !servedPath.startsWith(prefix)) {
    return;
  }

  const relPath = servedPath.slice(prefix.length);

  if (useLocalFallback) {
    try {
      const localPath = validateLocalPath(relPath);
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
        logger.info(`[LocalStorage] Deleted file: ${relPath}`);
      }
    } catch (error: unknown) {
      logger.warn(`[LocalStorage] Failed to delete file: ${servedPath}`, { message: safeErrorMessage(error) });
    }
    return;
  }

  try {
    const privateObjectDir = getPrivateObjectDir();
    const fullPath = `${privateObjectDir}/uploads/${relPath}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);

    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);
    await file.delete({ ignoreNotFound: true });
    logger.info(`[ObjectStorage] Deleted file: ${objectName} from bucket: ${bucketName}`);
  } catch (error: unknown) {
    logger.warn(`[ObjectStorage] Failed to delete file: ${servedPath}`, { message: safeErrorMessage(error) });
  }
};

export const uploadFile = async (filePath: string, buffer: Buffer, contentType?: string): Promise<string> => {
  if (!storageReady) {
    logger.warn('[Upload] Storage not yet initialized, using local fallback');
    return saveLocal(filePath, buffer);
  }

  if (useLocalFallback) {
    return saveLocal(filePath, buffer);
  }

  try {
    const privateObjectDir = getPrivateObjectDir();
    const fullPath = `${privateObjectDir}/uploads/${filePath}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);

    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);

    await file.save(buffer, {
      resumable: false,
      metadata: contentType ? { contentType } : undefined,
    });

    logger.info(`[ObjectStorage] File uploaded: ${filePath}`);
    return `/objects/uploads/${filePath}`;
  } catch (error: unknown) {
    const errMsg = safeErrorMessage(error);
    logger.warn(`[ObjectStorage] GCS upload failed for ${filePath}: ${errMsg} — falling back to local storage`);
    useLocalFallback = true;
    try {
      return saveLocal(filePath, buffer);
    } catch (localError: unknown) {
      const localErrMsg = safeErrorMessage(localError);
      logger.error(`[LocalStorage] Runtime fallback also failed for ${filePath}: ${localErrMsg}`);
      throw new Error(`File upload failed: ${errMsg}`);
    }
  }
};

export function getLocalFilePath(objectPath: string): string | null {
  const prefix = '/objects/';
  if (!objectPath.startsWith(prefix)) return null;
  const relPath = objectPath.slice(prefix.length);
  try {
    const uploadsRoot = path.resolve(LOCAL_UPLOAD_DIR);
    const localPath = path.resolve(LOCAL_UPLOAD_DIR, relPath);
    if (!localPath.startsWith(uploadsRoot + path.sep) && localPath !== uploadsRoot) return null;
    if (fs.existsSync(localPath)) return localPath;
  } catch {}
  return null;
}

export function isUsingLocalFallback(): boolean {
  return useLocalFallback;
}
