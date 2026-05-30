import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, sendPasswordResetEmail, signInAnonymously } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs, addDoc, orderBy, limit, arrayUnion, arrayRemove, increment } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { devLog, devWarn } from "@/lib/debug-log";

// Check if Firebase is properly configured.
// VITE_FIREBASE_AUTH_DOMAIN is optional: when absent the SDK derives it as
// `${projectId}.firebaseapp.com` which is correct for the vast majority of
// projects. Set it explicitly only if you use a custom auth domain.
const REQUIRED_FIREBASE_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const missingFirebaseVars = REQUIRED_FIREBASE_VARS.filter(
  (key) => !import.meta.env[key]
);

if (import.meta.env.DEV && missingFirebaseVars.length > 0) {
  console.warn(
    `[Firebase] Missing environment variables — Google login will not work:\n  ${missingFirebaseVars.join('\n  ')}`
  );
}

// NOTE: For Google sign-in to work, the Replit preview domain
// (e.g. *.riker.replit.dev) AND the production domain must be added to
// Firebase console → Authentication → Settings → Authorized domains.
const isFirebaseConfigured = missingFirebaseVars.length === 0;

// Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "demo-api-key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-project"}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-project",
  storageBucket: import.meta.env.VITE_INBONAIRE_FIREBASE_BUCKET ||
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    `${import.meta.env.VITE_FIREBASE_PROJECT_ID || "demo-project"}.appspot.com`,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "demo-app-id",
};

// Initialize Firebase only if configured (prevent duplicate initialization during HMR)
let app: any = null;
let auth: any = null;
let db: any = null;
let storage: any = null;
let googleProvider: GoogleAuthProvider | null = null;

try {
  if (isFirebaseConfigured) {
    // Check if Firebase app already exists (for HMR support)
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
    
    // Initialize Google provider
    googleProvider = new GoogleAuthProvider();
    
    devLog("Firebase initialized successfully");
  } else {
    devWarn("Firebase configuration missing. Social login features will be disabled.");
  }
} catch (error) {
  if (import.meta.env.DEV) console.error("Firebase initialization error:", error);
}

// Firestore helper functions
export async function createUserProfile(userId: string, data: Record<string, any>): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  await setDoc(doc(db, "users", userId), data);
}

export async function getUserProfile(userId: string): Promise<Record<string, any> | null> {
  if (!db) throw new Error("Firestore not initialized");
  const docSnap = await getDoc(doc(db, "users", userId));
  return docSnap.exists() ? docSnap.data() : null;
}

export async function updateUserProfile(userId: string, data: Record<string, any>): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  await updateDoc(doc(db, "users", userId), data);
}

export async function deleteUserProfile(userId: string): Promise<void> {
  if (!db) throw new Error("Firestore not initialized");
  await deleteDoc(doc(db, "users", userId));
}

// Firebase Storage helper functions
export async function uploadImage(file: File, userId: string): Promise<string> {
  if (!storage) throw new Error("Firebase Storage not initialized");
  await ensureFirebaseAuth();
  const storageRef = ref(storage, `uploads/${userId}/${file.name}`);
  await uploadBytes(storageRef, file);
  return await getDownloadURL(storageRef);
}

export async function uploadFile(file: File, path: string): Promise<string> {
  if (!storage) throw new Error("Firebase Storage not initialized");
  await ensureFirebaseAuth();
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || "application/octet-stream" });
  return await getDownloadURL(storageRef);
}

export async function deleteFile(path: string): Promise<void> {
  if (!storage) throw new Error("Firebase Storage not initialized");
  const storageRef = ref(storage, path);
  await deleteObject(storageRef);
}

export async function getFileUrl(path: string): Promise<string> {
  if (!storage) throw new Error("Firebase Storage not initialized");
  const storageRef = ref(storage, path);
  return await getDownloadURL(storageRef);
}

// Ensure Firebase is authenticated (signs in anonymously if needed) before storage operations
export async function ensureFirebaseAuth(): Promise<void> {
  if (!auth) return;
  if (auth.currentUser) return;
  try {
    await signInAnonymously(auth);
  } catch (e) {
    devWarn("Firebase anonymous auth failed:", e);
  }
}

// Upload a file to Firebase Storage with automatic auth
export async function uploadToFirebase(file: File, path: string): Promise<string> {
  if (!storage) throw new Error("Firebase Storage not initialized");
  await ensureFirebaseAuth();
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || "application/octet-stream" });
  return await getDownloadURL(storageRef);
}

// Delete a file from Firebase Storage by its download URL or storage path
export async function deleteFromFirebase(urlOrPath: string): Promise<void> {
  if (!storage) return;
  try {
    let storageRef;
    if (urlOrPath.startsWith('http')) {
      const url = new URL(urlOrPath);
      const pathMatch = url.pathname.match(/\/o\/(.+?)(\?|$)/);
      if (!pathMatch) return;
      const decodedPath = decodeURIComponent(pathMatch[1]);
      storageRef = ref(storage, decodedPath);
    } else {
      storageRef = ref(storage, urlOrPath);
    }
    await deleteObject(storageRef);
  } catch (e) {
    devWarn("Firebase delete failed (may already be gone):", e);
  }
}

export { auth, db, storage, googleProvider, isFirebaseConfigured, doc, setDoc, getDoc, updateDoc, collection, query, where, getDocs, addDoc, orderBy, limit, arrayUnion, arrayRemove, increment, ref, uploadBytes, getDownloadURL, deleteObject };

// Password reset function
export const resetPassword = async (email: string): Promise<void> => {
  return sendPasswordResetEmail(auth, email);
};

export default app;