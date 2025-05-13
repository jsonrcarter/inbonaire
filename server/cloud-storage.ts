
import { storage, db } from './firebase';
import { logger } from './logger';

export const uploadFile = async (filePath: string, buffer: Buffer) => {
  try {
    const bucket = storage.bucket();
    const file = bucket.file(filePath);
    await file.save(buffer);
    return file.publicUrl();
  } catch (error) {
    logger.error('Error uploading file:', error);
    throw error;
  }
};

export const saveToFirestore = async (collection: string, document: any) => {
  try {
    const docRef = await db.collection(collection).add(document);
    return docRef.id;
  } catch (error) {
    logger.error('Error saving to Firestore:', error);
    throw error;
  }
};

export const getFromFirestore = async (collection: string, id: string) => {
  try {
    const doc = await db.collection(collection).doc(id).get();
    return doc.exists ? doc.data() : null;
  } catch (error) {
    logger.error('Error getting from Firestore:', error);
    throw error;
  }
};
