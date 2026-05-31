import { initializeApp, cert, getApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { v4 as uuidv4 } from 'uuid';
import { logger, logSecurityEvent } from './logger';

let firebaseInitialized = false;

/**
 * Initialize Firebase Admin SDK
 */
export function initializeFirebase() {
  if (firebaseInitialized) {
    return;
  }

  try {
    if (!process.env.VITE_FIREBASE_PROJECT_ID) {
      logger.warn('Firebase project ID not found in environment variables. Firebase Admin SDK not initialized.');
      return;
    }

    const storageBucket = process.env.INBONAIRE_FIREBASE_BUCKET ||
      process.env.VITE_INBONAIRE_FIREBASE_BUCKET ||
      `${process.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`;

    if (!process.env.INBONAIRE_FIREBASE_BUCKET && !process.env.VITE_INBONAIRE_FIREBASE_BUCKET) {
      logger.warn(
        `Neither INBONAIRE_FIREBASE_BUCKET nor VITE_INBONAIRE_FIREBASE_BUCKET is set — falling back to derived bucket "${storageBucket}". ` +
        'Set INBONAIRE_FIREBASE_BUCKET to guarantee the correct production bucket.'
      );
    }

    let appConfig: any = {
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket,
    };

    const serviceAccountJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (serviceAccountJson) {
      try {
        const serviceAccount = JSON.parse(serviceAccountJson);
        appConfig = {
          credential: cert(serviceAccount),
          projectId: process.env.VITE_FIREBASE_PROJECT_ID,
          storageBucket,
        };
      } catch (e) {
        logger.warn('Failed to parse GOOGLE_APPLICATION_CREDENTIALS_JSON, using default credentials');
      }
    }

    if (getApps().length === 0) {
      initializeApp(appConfig);
    }

    firebaseInitialized = true;
    logger.info(`Firebase Admin SDK initialized (bucket: ${storageBucket})`);
    logSecurityEvent('Firebase Admin SDK initialized', { projectId: process.env.VITE_FIREBASE_PROJECT_ID });
  } catch (error) {
    logger.error('Failed to initialize Firebase Admin SDK:', error);
  }
}

/**
 * Actively probe Firebase Storage by fetching bucket metadata.
 * Returns 'ok' if the bucket is reachable, 'degraded' if Firebase is initialized but
 * the bucket cannot be reached (permissions error, network issue, etc.), or 'unavailable'
 * if Firebase was never initialized.
 */
export async function probeFirebaseStorage(): Promise<'ok' | 'degraded' | 'unavailable'> {
  if (!firebaseInitialized) return 'unavailable';
  try {
    const bucketName =
      process.env.INBONAIRE_FIREBASE_BUCKET ||
      process.env.VITE_INBONAIRE_FIREBASE_BUCKET ||
      `${process.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`;
    await getStorage().bucket(bucketName).getMetadata();
    return 'ok';
  } catch {
    return 'degraded';
  }
}

/**
 * Upload a file buffer to Firebase Storage and return the permanent public URL.
 * Uses a download token embedded in file metadata (works with uniform bucket-level access).
 * Throws a real error if the upload fails — no silent fallback.
 */
export async function uploadToFirebaseStorage(
  filePath: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  if (!firebaseInitialized) {
    throw new Error('Firebase Storage is not initialized. Check VITE_FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS_JSON.');
  }

  const bucketName = process.env.INBONAIRE_FIREBASE_BUCKET ||
    process.env.VITE_INBONAIRE_FIREBASE_BUCKET ||
    `${process.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`;

  try {
    const downloadToken = uuidv4();
    const bucket = getStorage().bucket(bucketName);
    const file = bucket.file(filePath);

    await file.save(buffer, {
      metadata: {
        contentType,
        metadata: {
          firebaseStorageDownloadTokens: downloadToken,
        },
      },
      resumable: false,
    });

    const encodedPath = encodeURIComponent(filePath);
    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodedPath}?alt=media&token=${downloadToken}`;
    logger.info(`[FirebaseStorage] Uploaded: ${filePath} → ${downloadUrl}`);
    return downloadUrl;
  } catch (error: any) {
    logger.error(`[FirebaseStorage] Upload failed for ${filePath}:`, error?.message || error);
    const statusCode = error?.code || error?.response?.status || error?.statusCode;
    const msg: string = error?.message || '';
    const isPermissionError =
      statusCode === 403 || statusCode === 401 ||
      msg.includes('403') || msg.includes('401') ||
      msg.toLowerCase().includes('permission') ||
      msg.toLowerCase().includes('forbidden') ||
      msg.toLowerCase().includes('unauthorized') ||
      msg.toLowerCase().includes('access denied');
    const isNetworkError =
      error?.code === 'ECONNREFUSED' || error?.code === 'ENOTFOUND' ||
      error?.code === 'ETIMEDOUT' || error?.code === 'ECONNRESET' ||
      msg.toLowerCase().includes('network') || msg.toLowerCase().includes('socket');
    if (isPermissionError) {
      throw new Error('Storage permission denied — check Firebase Storage rules and service account credentials.');
    } else if (isNetworkError) {
      throw new Error('Network error while uploading to storage — please check your connection and try again.');
    } else {
      throw new Error(`Failed to upload file to storage: ${msg || 'Unknown error'}`);
    }
  }
}

/**
 * Check whether Firebase Storage uploads are available.
 */
export function isFirebaseStorageAvailable(): boolean {
  return firebaseInitialized;
}

/**
 * Verify a Firebase ID token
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
 * Also handles GCS public URLs: https://storage.googleapis.com/{bucket}/{path}
 */
function parseFirebaseStorageUrl(url: string): { bucket: string; filePath: string } | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'storage.googleapis.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length < 2) return null;
      return {
        bucket: parts[0],
        filePath: parts.slice(1).join('/'),
      };
    }
    if (!parsed.hostname.includes('firebasestorage.googleapis.com')) return null;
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
 * Accepts a Firebase Storage download URL, GCS public URL, or a storage path.
 * Failures are logged but never thrown — storage cleanup is best-effort.
 */
export async function deleteFirebaseStorageFile(urlOrPath: string): Promise<void> {
  if (!firebaseInitialized || !urlOrPath) return;

  try {
    const bucketName = process.env.INBONAIRE_FIREBASE_BUCKET ||
      process.env.VITE_INBONAIRE_FIREBASE_BUCKET ||
      `${process.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`;

    let filePath: string;
    const parsed = parseFirebaseStorageUrl(urlOrPath);
    if (parsed) {
      filePath = parsed.filePath;
    } else if (!urlOrPath.startsWith('http')) {
      filePath = urlOrPath;
    } else {
      return;
    }

    await getStorage().bucket(bucketName).file(filePath).delete({ ignoreNotFound: true });
    logger.info(`[FirebaseStorage] Deleted file: ${filePath}`);
  } catch (error: any) {
    if (error?.code === 404 || error?.message?.includes('No such object')) {
      logger.warn(`[FirebaseStorage] File not found (already deleted?): ${urlOrPath}`);
    } else {
      logger.warn(`[FirebaseStorage] Failed to delete file: ${urlOrPath}`, error?.message);
    }
  }
}
