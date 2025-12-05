
import { Storage } from '@google-cloud/storage';
import { logger } from './logger';
import * as fs from 'fs';
import * as path from 'path';

let storage: Storage | null = null;
const bucketName = process.env.GOOGLE_CLOUD_BUCKET_NAME || 'inbonaire-v2-1.firebasestorage.app';

// Initialize Google Cloud Storage
try {
  let credentials: any = null;
  
  // Try to read from environment variable first
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    try {
      credentials = JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
    } catch (e) {
      // Not valid JSON, try file path
    }
  }
  
  // Try to read from attached credentials file
  if (!credentials) {
    const credentialsFiles = [
      'attached_assets/inbonaire-v2-1-firebase-adminsdk-fbsvc-4c4741e678_1764965217786.json',
      'attached_assets/Pasted--type-service-account-project-id-inbonaire-v2-1-private_1764965497186.txt'
    ];
    
    for (const filePath of credentialsFiles) {
      try {
        const fullPath = path.join(process.cwd(), filePath);
        if (fs.existsSync(fullPath)) {
          const fileContent = fs.readFileSync(fullPath, 'utf8');
          credentials = JSON.parse(fileContent);
          break;
        }
      } catch (e) {
        // Continue to next file
      }
    }
  }
  
  if (credentials) {
    storage = new Storage({
      projectId: credentials.project_id,
      credentials: credentials
    });
    logger.info('Google Cloud Storage initialized successfully');
  } else {
    logger.warn('Google Cloud Storage credentials not found, using local storage');
  }
} catch (error) {
  logger.error('Failed to initialize Google Cloud Storage:', error);
}

// Upload file to Google Cloud Storage
export const uploadFile = async (filePath: string, buffer: Buffer) => {
  try {
    if (storage && bucketName) {
      const bucket = storage.bucket(bucketName);
      const file = bucket.file(filePath);
      
      await file.save(buffer, {
        metadata: {
          contentType: 'auto'
        }
      });
      
      // Make file publicly accessible (optional)
      await file.makePublic();
      
      // Return the public URL
      return `https://storage.googleapis.com/${bucketName}/${filePath}`;
    } else {
      // Fallback to local storage
      const fs = require('fs');
      const path = require('path');
      
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(filePath, buffer);
      return filePath;
    }
  } catch (error: any) {
    logger.error(`Error uploading file to ${filePath}: ${error}`);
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
