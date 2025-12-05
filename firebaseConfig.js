import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCyour-api-key-here",
  authDomain: "inbonaire-v2-1.firebaseapp.com",
  projectId: "inbonaire-v2-1",
  storageBucket: "inbonaire-v2-1.firebasestorage.app",
  messagingSenderId: "900110087052",
  appId: "1:900110087052:web:083ec8102e24cc6b5c5ca9"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { auth, db, storage };
