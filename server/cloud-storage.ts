import { logger } from './logger';
import { objectStorageClient } from './replit_integrations/object_storage/objectStorage';
import path from 'path';
import fs from 'fs';

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), '.uploads');

let useLocalFallback = false;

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

export async function validateObjectStorageConfig(): Promise<void> {
  const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!privateDir) {
    logger.warn("[ObjectStorage] PRIVATE_OBJECT_DIR is not set — using local filesystem for uploads");
    useLocalFallback = true;
    ensureLocalDir(path.join(LOCAL_UPLOAD_DIR, 'uploads', '.keep'));
    return;
  }

  const { bucketName } = parseObjectPath(privateDir);
  const publicPaths = process.env.PUBLIC_OBJECT_SEARCH_PATHS || "";
  logger.info(`[ObjectStorage] Configured bucket: ${bucketName}`);
  logger.info(`[ObjectStorage] PRIVATE_OBJECT_DIR: ${privateDir}`);
  logger.info(`[ObjectStorage] PUBLIC_OBJECT_SEARCH_PATHS: ${publicPaths}`);

  try {
    const bucket = objectStorageClient.bucket(bucketName);
    const testFile = bucket.file('.private/uploads/.health-check');
    await testFile.save(Buffer.from('ok'), { resumable: false });
    await testFile.delete({ ignoreNotFound: true });
    logger.info(`[ObjectStorage] GCS upload verified OK for bucket "${bucketName}"`);
  } catch (error: any) {
    logger.warn(`[ObjectStorage] GCS upload test failed: ${error.message} — using local filesystem fallback`);
    useLocalFallback = true;
    ensureLocalDir(path.join(LOCAL_UPLOAD_DIR, 'uploads', '.keep'));
  }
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
    } catch (error: any) {
      logger.warn(`[LocalStorage] Failed to delete file: ${servedPath}`, error?.message);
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
  } catch (error: any) {
    logger.warn(`[ObjectStorage] Failed to delete file: ${servedPath}`, error?.message);
  }
};

export const uploadFile = async (filePath: string, buffer: Buffer, contentType?: string): Promise<string> => {
  if (useLocalFallback) {
    try {
      const localPath = validateLocalPath(filePath);
      ensureLocalDir(localPath);
      fs.writeFileSync(localPath, buffer);
      logger.info(`[LocalStorage] File saved: ${filePath} (${buffer.length} bytes)`);
      return `/objects/uploads/${filePath}`;
    } catch (error: any) {
      logger.error(`[LocalStorage] Error saving file ${filePath}: ${error.message}`);
      throw new Error(`File upload failed: ${error.message}`);
    }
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

    logger.info(`File uploaded to Replit Storage: ${filePath}`);
    return `/objects/uploads/${filePath}`;
  } catch (error: any) {
    logger.warn(`[ObjectStorage] GCS upload failed at runtime for ${filePath}: ${error.message} — falling back to local storage`);
    useLocalFallback = true;
    try {
      const localPath = validateLocalPath(filePath);
      ensureLocalDir(localPath);
      fs.writeFileSync(localPath, buffer);
      logger.info(`[LocalStorage] File saved (runtime fallback): ${filePath} (${buffer.length} bytes)`);
      return `/objects/uploads/${filePath}`;
    } catch (localError: any) {
      logger.error(`[LocalStorage] Runtime fallback also failed for ${filePath}: ${localError.message}`);
      throw new Error(`File upload failed: ${error.message}`);
    }
  }
};

export function getLocalFilePath(objectPath: string): string | null {
  if (!useLocalFallback) return null;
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
