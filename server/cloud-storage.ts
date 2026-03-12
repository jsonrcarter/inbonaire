
import { logger } from './logger';
import { objectStorageClient } from './replit_integrations/object_storage/objectStorage';

let bucketName: string | null = null;

try {
  const privateDir = process.env.PRIVATE_OBJECT_DIR || '';
  if (privateDir) {
    bucketName = privateDir.split('/').filter(Boolean)[0];
    logger.info(`Replit Object Storage initialized: bucket=${bucketName}`);
  } else {
    logger.warn('PRIVATE_OBJECT_DIR not set — file uploads will fail');
  }
} catch (error) {
  logger.error('Failed to initialize Replit Object Storage:', error);
}

export const uploadFile = async (filePath: string, buffer: Buffer): Promise<string> => {
  try {
    if (!bucketName) {
      throw new Error('Object storage not configured: PRIVATE_OBJECT_DIR not set');
    }

    const objectName = `.private/uploads/${filePath}`;
    const bucket = objectStorageClient.bucket(bucketName);
    const file = bucket.file(objectName);

    await file.save(buffer, {
      resumable: false,
      validation: false,
    });

    logger.info(`File uploaded to Replit Object Storage: ${objectName}`);
    return `/objects/uploads/${filePath}`;
  } catch (error: any) {
    logger.error(`Error uploading file to ${filePath}: ${error}`);
    throw new Error(`File upload failed: ${error.message}`);
  }
};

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
