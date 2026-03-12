import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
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
    
    const app = initializeApp(appConfig);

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