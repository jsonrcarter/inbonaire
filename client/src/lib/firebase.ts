import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithRedirect, 
  signInWithPopup, 
  GoogleAuthProvider, 
  FacebookAuthProvider,
  signOut,
  getRedirectResult,
  onAuthStateChanged,
  User as FirebaseUser
} from "firebase/auth";

// Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.appspot.com`,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Authentication providers
const googleProvider = new GoogleAuthProvider();
const facebookProvider = new FacebookAuthProvider();

// Function to handle Google sign-in with redirect
export function signInWithGoogle() {
  return signInWithRedirect(auth, googleProvider);
}

// Function to handle Google sign-in with popup (fallback for mobile)
export function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

// Function to handle Facebook sign-in with redirect
export function signInWithFacebook() {
  return signInWithRedirect(auth, facebookProvider);
}

// Function to handle Facebook sign-in with popup (fallback for mobile)
export function signInWithFacebookPopup() {
  return signInWithPopup(auth, facebookProvider);
}

// Function to sign out the current user
export function signOutUser() {
  return signOut(auth);
}

// Function to get the result of the redirect sign-in
export function handleRedirectResult() {
  return getRedirectResult(auth);
}

// Function to get the current user's ID token for server authentication
export async function getCurrentUserIdToken() {
  const user = auth.currentUser;
  if (!user) return null;
  
  try {
    return await user.getIdToken();
  } catch (error) {
    console.error("Error getting ID token:", error);
    return null;
  }
}

// Hook for monitoring authentication state changes
export function onAuthStateChange(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, callback);
}

// Function to check if user is authenticated
export function isAuthenticated() {
  return !!auth.currentUser;
}

// Export the auth instance
export { auth };