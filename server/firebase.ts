import { initializeApp, cert, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { logger, logSecurityEvent } from './logger';

let firebaseInitialized = false;

/**
 * Initialize Firebase Admin SDK
 * This is used for verifying Firebase Auth tokens and sending notifications to business owners
 */
export function initializeFirebase() {
  if (firebaseInitialized) {
    return;
  }

  try {
    // Check if Firebase credentials are available
    if (!process.env.VITE_FIREBASE_PROJECT_ID) {
      logger.warn('Firebase project ID not found in environment variables. Firebase Admin SDK not initialized.');
      return;
    }

    // Initialize Firebase Admin SDK with service account credentials
    let appConfig: any = { projectId: process.env.VITE_FIREBASE_PROJECT_ID };
    
    const serviceAccountJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (serviceAccountJson) {
      try {
        const serviceAccount = JSON.parse(serviceAccountJson);
        appConfig = { credential: cert(serviceAccount) };
      } catch (e) {
        logger.warn('Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON, using default credentials');
      }
    }
    
    initializeApp(appConfig);

    firebaseInitialized = true;
    logger.info('Firebase Admin SDK initialized successfully');
    logSecurityEvent('Firebase Admin SDK initialized', { projectId: process.env.VITE_FIREBASE_PROJECT_ID });
  } catch (error) {
    logger.error('Failed to initialize Firebase Admin SDK:', error);
  }
}

/**
 * Verify a Firebase ID token
 * @param idToken Firebase ID token
 * @returns User record or null if verification fails
 */
export async function verifyFirebaseToken(idToken: string) {
  if (!firebaseInitialized) {
    logger.error('Firebase Admin SDK not initialized. Cannot verify token.');
    return null;
  }

  try {
    const decodedToken = await getAuth().verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    logger.error('Error verifying Firebase token:', error);
    return null;
  }
}

/**
 * Parse a Firebase Storage download URL to extract bucket name and file path.
 * URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encoded_path}?...
 */
function parseFirebaseStorageUrl(url: string): { bucket: string; filePath: string } | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('firebasestorage.googleapis.com')) return null;
    // pathname: /v0/b/{bucket}/o/{encoded_path}
    const match = parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (!match) return null;
    return {
      bucket: decodeURIComponent(match[1]),
      filePath: decodeURIComponent(match[2]),
    };
  } catch {
    return null;
  }
}

/**
 * Delete a file from Firebase Storage using the Admin SDK.
 * Accepts a Firebase Storage download URL or a storage path.
 * Failures are logged but never thrown — storage cleanup is best-effort.
 */
export async function deleteFirebaseStorageFile(urlOrPath: string): Promise<void> {
  if (!firebaseInitialized || !urlOrPath) return;

  try {
    const parsed = parseFirebaseStorageUrl(urlOrPath);
    if (!parsed) {
      // Not a Firebase Storage URL — skip silently
      return;
    }

    const { bucket, filePath } = parsed;
    await getStorage().bucket(bucket).file(filePath).delete();
    logger.info(`[FirebaseStorage] Deleted file: ${filePath} from bucket: ${bucket}`);
  } catch (error: any) {
    // 404 = already deleted — not an error worth logging loudly
    if (error?.code === 404 || error?.message?.includes('No such object')) {
      logger.warn(`[FirebaseStorage] File not found (already deleted?): ${urlOrPath}`);
    } else {
      logger.warn(`[FirebaseStorage] Failed to delete file: ${urlOrPath}`, error?.message);
    }
  }
}
