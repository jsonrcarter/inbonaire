
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyAQA9pYnY13ysXldOZVfD9FqgGevOGVkq4",
  authDomain: "inbonaire-v2-1.firebaseapp.com",
  projectId: "inbonaire-v2-1",
  storageBucket: "inbonaire-v2-1.firebasestorage.app",
  messagingSenderId: "900110087052",
  appId: "1:900110087052:web:083ec8102e24cc6b5c5ca9"
};

// Prevent duplicate Firebase app initialization
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { auth, db, storage };
