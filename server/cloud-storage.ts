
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
    logger.info(`Google Cloud Storage initialized: bucket=${bucketName}`);
    
    // Grant public read access on the bucket (idempotent)
    ensureBucketPublicRead(bucketName).catch(e => {
      logger.warn(`Could not ensure bucket public read: ${e.message}`);
    });
  } else {
    logger.warn('Google Cloud Storage credentials not found, uploads will fail');
  }
} catch (error) {
  logger.error('Failed to initialize Google Cloud Storage:', error);
}

// Grant allUsers public read access on the bucket
async function ensureBucketPublicRead(bucket: string) {
  if (!storage) return;
  
  try {
    const bucketObj = storage.bucket(bucket);
    const [policy] = await bucketObj.iam.getPolicy({ requestedPolicyVersion: 3 });
    
    // Check if allUsers already has objectViewer role
    const alreadyPublic = policy.bindings?.some(
      b => b.role === 'roles/storage.objectViewer' && b.members?.includes('allUsers')
    );
    
    if (!alreadyPublic) {
      policy.bindings = policy.bindings || [];
      policy.bindings.push({
        role: 'roles/storage.objectViewer',
        members: ['allUsers']
      });
      await bucketObj.iam.setPolicy(policy);
      logger.info('GCS bucket public read access granted to allUsers');
    }
  } catch (error: any) {
    logger.warn(`Could not set bucket public policy: ${error.message}`);
  }
}

// Upload file to Google Cloud Storage
export const uploadFile = async (filePath: string, buffer: Buffer): Promise<string> => {
  try {
    if (!storage || !bucketName) {
      throw new Error('Google Cloud Storage not configured');
    }

    const bucket = storage.bucket(bucketName);
    const file = bucket.file(filePath);
    
    await file.save(buffer, {
      resumable: false,
      validation: false
    });
    
    logger.info(`File uploaded to GCS: ${filePath}`);
    
    // Return the public URL
    return `https://storage.googleapis.com/${bucketName}/${filePath}`;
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
