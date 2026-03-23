import { logger } from './logger';
import { objectStorageClient } from './replit_integrations/object_storage/objectStorage';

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

export async function validateObjectStorageConfig(): Promise<void> {
  const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!privateDir) {
    logger.warn("[ObjectStorage] PRIVATE_OBJECT_DIR is not set — file uploads will fail");
    return;
  }

  const { bucketName } = parseObjectPath(privateDir);
  const publicPaths = process.env.PUBLIC_OBJECT_SEARCH_PATHS || "";
  logger.info(`[ObjectStorage] Configured bucket: ${bucketName}`);
  logger.info(`[ObjectStorage] PRIVATE_OBJECT_DIR: ${privateDir}`);
  logger.info(`[ObjectStorage] PUBLIC_OBJECT_SEARCH_PATHS: ${publicPaths}`);

  if (publicPaths && !publicPaths.includes(bucketName)) {
    logger.error(`[ObjectStorage] Bucket mismatch! PRIVATE_OBJECT_DIR uses bucket "${bucketName}" but PUBLIC_OBJECT_SEARCH_PATHS does not reference it. Uploads may fail.`);
  }

  try {
    const bucket = objectStorageClient.bucket(bucketName);
    const [exists] = await bucket.exists();
    if (exists) {
      logger.info(`[ObjectStorage] GCS client verified OK for bucket "${bucketName}"`);
    } else {
      logger.warn(`[ObjectStorage] Bucket "${bucketName}" does not exist or is not accessible`);
    }
  } catch (error: any) {
    logger.warn(`[ObjectStorage] GCS client check returned: ${error.message}`);
  }
}

export const deleteObjectStorageFile = async (servedPath: string): Promise<void> => {
  const prefix = '/objects/uploads/';
  if (!servedPath || !servedPath.startsWith(prefix)) {
    return;
  }

  try {
    const privateObjectDir = getPrivateObjectDir();
    const relPath = servedPath.slice(prefix.length);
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
    logger.error(`Error uploading file to ${filePath}: ${error.message}`);
    throw new Error(`File upload failed: ${error.message}`);
  }
};
