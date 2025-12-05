import { getFirestore, Firestore, DocumentReference, DocumentData, QuerySnapshot, WriteBatch } from 'firebase-admin/firestore';
import { getApps, initializeApp } from 'firebase-admin/app';
import { COLLECTIONS } from '../../shared/firestore/schema';
import { logger } from '../logger';

let firestoreDb: Firestore | null = null;
let firestoreInitialized = false;

export function initializeFirestoreAdmin(): Firestore | null {
  if (firestoreInitialized && firestoreDb) {
    return firestoreDb;
  }

  try {
    if (!process.env.VITE_FIREBASE_PROJECT_ID) {
      logger.warn('Firebase project ID not found. Firestore Admin not initialized.');
      return null;
    }

    if (getApps().length === 0) {
      initializeApp({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      });
    }

    firestoreDb = getFirestore();
    firestoreInitialized = true;
    logger.info('Firestore Admin SDK initialized successfully');
    return firestoreDb;
  } catch (error) {
    logger.error('Failed to initialize Firestore Admin SDK:', error);
    return null;
  }
}

export function getFirestoreDb(): Firestore {
  if (!firestoreDb) {
    const db = initializeFirestoreAdmin();
    if (!db) {
      throw new Error('Firestore not initialized');
    }
    return db;
  }
  return firestoreDb;
}

export async function createDocument<T extends DocumentData>(
  collection: string,
  data: T,
  docId?: string
): Promise<string> {
  const db = getFirestoreDb();
  const collectionRef = db.collection(collection);
  
  if (docId) {
    await collectionRef.doc(docId).set(data);
    return docId;
  } else {
    const docRef = await collectionRef.add(data);
    return docRef.id;
  }
}

export async function getDocument<T>(
  collection: string,
  docId: string
): Promise<T | null> {
  const db = getFirestoreDb();
  const docRef = db.collection(collection).doc(docId);
  const docSnap = await docRef.get();
  
  if (!docSnap.exists) {
    return null;
  }
  
  return { id: docSnap.id, ...docSnap.data() } as T;
}

export async function updateDocument(
  collection: string,
  docId: string,
  data: Partial<DocumentData>
): Promise<void> {
  const db = getFirestoreDb();
  await db.collection(collection).doc(docId).update(data);
}

export async function deleteDocument(
  collection: string,
  docId: string
): Promise<void> {
  const db = getFirestoreDb();
  await db.collection(collection).doc(docId).delete();
}

export async function queryDocuments<T>(
  collection: string,
  field: string,
  operator: FirebaseFirestore.WhereFilterOp,
  value: any
): Promise<T[]> {
  const db = getFirestoreDb();
  const querySnapshot = await db.collection(collection)
    .where(field, operator, value)
    .get();
  
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T));
}

export async function queryDocumentsComplex<T>(
  collection: string,
  conditions: Array<{ field: string; operator: FirebaseFirestore.WhereFilterOp; value: any }>,
  orderByField?: string,
  orderDirection?: 'asc' | 'desc',
  limitCount?: number
): Promise<T[]> {
  const db = getFirestoreDb();
  let query: FirebaseFirestore.Query = db.collection(collection);
  
  for (const condition of conditions) {
    query = query.where(condition.field, condition.operator, condition.value);
  }
  
  if (orderByField) {
    query = query.orderBy(orderByField, orderDirection || 'asc');
  }
  
  if (limitCount) {
    query = query.limit(limitCount);
  }
  
  const querySnapshot = await query.get();
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T));
}

export async function getAllDocuments<T>(collection: string): Promise<T[]> {
  const db = getFirestoreDb();
  const querySnapshot = await db.collection(collection).get();
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T));
}

export async function batchWrite(
  operations: Array<{
    type: 'create' | 'update' | 'delete';
    collection: string;
    docId: string;
    data?: DocumentData;
  }>
): Promise<void> {
  const db = getFirestoreDb();
  const batch = db.batch();
  
  for (const op of operations) {
    const docRef = db.collection(op.collection).doc(op.docId);
    
    switch (op.type) {
      case 'create':
        batch.set(docRef, op.data || {});
        break;
      case 'update':
        batch.update(docRef, op.data || {});
        break;
      case 'delete':
        batch.delete(docRef);
        break;
    }
  }
  
  await batch.commit();
}

export async function incrementField(
  collection: string,
  docId: string,
  field: string,
  incrementBy: number = 1
): Promise<void> {
  const db = getFirestoreDb();
  const { FieldValue } = require('firebase-admin/firestore');
  await db.collection(collection).doc(docId).update({
    [field]: FieldValue.increment(incrementBy)
  });
}

export async function addToArray(
  collection: string,
  docId: string,
  field: string,
  value: any
): Promise<void> {
  const db = getFirestoreDb();
  const { FieldValue } = require('firebase-admin/firestore');
  await db.collection(collection).doc(docId).update({
    [field]: FieldValue.arrayUnion(value)
  });
}

export async function removeFromArray(
  collection: string,
  docId: string,
  field: string,
  value: any
): Promise<void> {
  const db = getFirestoreDb();
  const { FieldValue } = require('firebase-admin/firestore');
  await db.collection(collection).doc(docId).update({
    [field]: FieldValue.arrayRemove(value)
  });
}

export { COLLECTIONS };
