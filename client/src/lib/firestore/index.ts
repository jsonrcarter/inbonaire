import { db, isFirebaseConfigured } from '../firebase';
import { devWarn } from '@/lib/debug-log';
import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  deleteDoc, 
  collection, 
  query, 
  where, 
  getDocs,
  orderBy,
  limit,
  addDoc,
  arrayUnion,
  arrayRemove,
  increment,
  DocumentData,
  QueryConstraint
} from 'firebase/firestore';
import { COLLECTIONS } from '../../../../shared/firestore/schema';

export { COLLECTIONS };

export function checkFirestoreAvailable(): boolean {
  if (!isFirebaseConfigured || !db) {
    devWarn('Firestore not available');
    return false;
  }
  return true;
}

export async function createDocument<T extends DocumentData>(
  collectionName: string,
  data: T,
  docId?: string
): Promise<string> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  const collectionRef = collection(db, collectionName);
  
  if (docId) {
    await setDoc(doc(db, collectionName, docId), data);
    return docId;
  } else {
    const docRef = await addDoc(collectionRef, data);
    return docRef.id;
  }
}

export async function getDocument<T>(
  collectionName: string,
  docId: string
): Promise<(T & { id: string }) | null> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  const docRef = doc(db, collectionName, docId);
  const docSnap = await getDoc(docRef);
  
  if (!docSnap.exists()) {
    return null;
  }
  
  return { id: docSnap.id, ...docSnap.data() } as T & { id: string };
}

export async function updateDocument(
  collectionName: string,
  docId: string,
  data: Partial<DocumentData>
): Promise<void> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  await updateDoc(doc(db, collectionName, docId), data);
}

export async function deleteDocument(
  collectionName: string,
  docId: string
): Promise<void> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  await deleteDoc(doc(db, collectionName, docId));
}

export async function queryDocuments<T>(
  collectionName: string,
  field: string,
  operator: '==' | '!=' | '<' | '<=' | '>' | '>=' | 'array-contains' | 'in' | 'not-in' | 'array-contains-any',
  value: any
): Promise<(T & { id: string })[]> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  const q = query(collection(db, collectionName), where(field, operator, value));
  const querySnapshot = await getDocs(q);
  
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T & { id: string }));
}

export async function queryDocumentsComplex<T>(
  collectionName: string,
  conditions: Array<{ field: string; operator: '==' | '!=' | '<' | '<=' | '>' | '>=' | 'array-contains' | 'in' | 'not-in' | 'array-contains-any'; value: any }>,
  orderByField?: string,
  orderDirection?: 'asc' | 'desc',
  limitCount?: number
): Promise<(T & { id: string })[]> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  const constraints: QueryConstraint[] = conditions.map(c => where(c.field, c.operator, c.value));
  
  if (orderByField) {
    constraints.push(orderBy(orderByField, orderDirection || 'asc'));
  }
  
  if (limitCount) {
    constraints.push(limit(limitCount));
  }
  
  const q = query(collection(db, collectionName), ...constraints);
  const querySnapshot = await getDocs(q);
  
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T & { id: string }));
}

export async function getAllDocuments<T>(collectionName: string): Promise<(T & { id: string })[]> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  const querySnapshot = await getDocs(collection(db, collectionName));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T & { id: string }));
}

export async function addToArrayField(
  collectionName: string,
  docId: string,
  field: string,
  value: any
): Promise<void> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  await updateDoc(doc(db, collectionName, docId), {
    [field]: arrayUnion(value)
  });
}

export async function removeFromArrayField(
  collectionName: string,
  docId: string,
  field: string,
  value: any
): Promise<void> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  await updateDoc(doc(db, collectionName, docId), {
    [field]: arrayRemove(value)
  });
}

export async function incrementField(
  collectionName: string,
  docId: string,
  field: string,
  incrementBy: number = 1
): Promise<void> {
  if (!checkFirestoreAvailable()) throw new Error('Firestore not initialized');
  
  await updateDoc(doc(db, collectionName, docId), {
    [field]: increment(incrementBy)
  });
}
