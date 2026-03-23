import { logger } from './logger';

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

// Get the private object directory from environment
function getPrivateObjectDir(): string {
  const dir = process.env.PRIVATE_OBJECT_DIR || "";
  if (!dir) {
    throw new Error(
      "PRIVATE_OBJECT_DIR not set. Object storage is not initialized."
    );
  }
  return dir;
}

// Parse object path into bucket and object name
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

// Sign a URL for object storage
async function signObjectURL({
  bucketName,
  objectName,
  method,
  ttlSec,
}: {
  bucketName: string;
  objectName: string;
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  ttlSec: number;
}): Promise<string> {
  const request = {
    bucket_name: bucketName,
    object_name: objectName,
    method,
    expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
  };
  const response = await fetch(
    `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    }
  );
  if (!response.ok) {
    throw new Error(
      `Failed to sign object URL: ${response.status}`
    );
  }

  const { signed_url: signedURL } = await response.json();
  return signedURL;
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
    const testObjectName = `.private/.health-check-${Date.now()}`;
    await signObjectURL({
      bucketName,
      objectName: testObjectName,
      method: "HEAD",
      ttlSec: 60,
    });
    logger.info(`[ObjectStorage] Sidecar signed URL generation verified OK for bucket "${bucketName}"`);
  } catch (error: any) {
    logger.warn(`[ObjectStorage] Sidecar signed URL check returned: ${error.message} (may be normal in development — production sidecar provides full access)`);
  }
}

// Delete a file from Replit Object Storage by its served path (/objects/uploads/...)
// Returns true if deleted, false/throws if not found or not an object-storage path.
export const deleteObjectStorageFile = async (servedPath: string): Promise<void> => {
  const prefix = '/objects/uploads/';
  if (!servedPath || !servedPath.startsWith(prefix)) {
    return; // Not an object-storage path — skip
  }

  try {
    const privateObjectDir = getPrivateObjectDir();
    const relPath = servedPath.slice(prefix.length); // strip /objects/uploads/
    const fullPath = `${privateObjectDir}/uploads/${relPath}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);

    const signedUrl = await signObjectURL({
      bucketName,
      objectName,
      method: "DELETE",
      ttlSec: 300,
    });

    const response = await fetch(signedUrl, { method: "DELETE" });
    if (!response.ok && response.status !== 404) {
      throw new Error(`DELETE failed with status ${response.status}`);
    }
    logger.info(`[ObjectStorage] Deleted file: ${objectName} from bucket: ${bucketName}`);
  } catch (error: any) {
    logger.warn(`[ObjectStorage] Failed to delete file: ${servedPath}`, error?.message);
  }
};

// Upload file to Replit Object Storage using signed PUT URL
export const uploadFile = async (filePath: string, buffer: Buffer): Promise<string> => {
  try {
    const privateObjectDir = getPrivateObjectDir();
    
    const fullPath = `${privateObjectDir}/uploads/${filePath}`;
    const { bucketName, objectName } = parseObjectPath(fullPath);
    
    const signedUrl = await signObjectURL({
      bucketName,
      objectName,
      method: "PUT",
      ttlSec: 900,
    });

    const response = await fetch(signedUrl, {
      method: "PUT",
      body: buffer,
      headers: {
        "Content-Length": buffer.length.toString(),
      },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(`PUT to signed URL failed: ${response.status} ${errorText}`);
    }
    
    logger.info(`File uploaded to Replit Storage: ${filePath}`);
    
    return `/objects/uploads/${filePath}`;
  } catch (error: any) {
    logger.error(`Error uploading file to ${filePath}: ${error.message}`);
    throw new Error(`File upload failed: ${error.message}`);
  }
};

// Save to Firestore (keeping existing implementation)
export const saveToFirestore = async (collection: string, document: any) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    const dir = path.join(process.cwd(), 'data', collection);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    const id = document.id || Date.now().toString();
    const filePath = path.join(dir, `${id}.json`);
    
    fs.writeFileSync(filePath, JSON.stringify(document, null, 2));
    
    return { id, ...document };
  } catch (error: any) {
    logger.error(`Error saving document to ${collection}: ${error}`);
    throw new Error(`Document storage failed: ${error.message}`);
  }
};

export const getFromFirestore = async (collection: string, id: string) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    const filePath = path.join(process.cwd(), 'data', collection, `${id}.json`);
    
    if (!fs.existsSync(filePath)) {
      return null;
    }
    
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error: any) {
    logger.error(`Error retrieving document from ${collection}/${id}: ${error}`);
    throw new Error(`Document retrieval failed: ${error.message}`);
  }
};
