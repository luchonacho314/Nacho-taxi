
'use client';
    
import {
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  CollectionReference,
  DocumentReference,
  SetOptions,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/**
 * Elimina recursivamente campos undefined de un objeto para evitar errores de Firestore.
 */
function sanitizeData(data: any): any {
  if (typeof data !== 'object' || data === null) return data;
  if (Array.isArray(data)) return data.map(sanitizeData);
  
  const sanitized: any = {};
  Object.keys(data).forEach(key => {
    const value = data[key];
    if (value !== undefined) {
      sanitized[key] = (typeof value === 'object' && value !== null && !(value instanceof Date)) 
        ? sanitizeData(value) 
        : value;
    }
  });
  return sanitized;
}

export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options: SetOptions) {
  const cleanData = sanitizeData(data);
  setDoc(docRef, cleanData, options).catch(error => {
    errorEmitter.emit('permission-error', new FirestorePermissionError({
      path: docRef.path,
      operation: 'write',
      requestResourceData: cleanData,
    }));
  });
}

export function addDocumentNonBlocking(colRef: CollectionReference, data: any) {
  const cleanData = sanitizeData(data);
  return addDoc(colRef, cleanData).catch(error => {
    errorEmitter.emit('permission-error', new FirestorePermissionError({
      path: colRef.path,
      operation: 'create',
      requestResourceData: cleanData,
    }));
  });
}

export function updateDocumentNonBlocking(docRef: DocumentReference, data: any) {
  const cleanData = sanitizeData(data);
  updateDoc(docRef, cleanData).catch(error => {
    errorEmitter.emit('permission-error', new FirestorePermissionError({
      path: docRef.path,
      operation: 'update',
      requestResourceData: cleanData,
    }));
  });
}

export function deleteDocumentNonBlocking(docRef: DocumentReference) {
  deleteDoc(docRef).catch(error => {
    errorEmitter.emit('permission-error', new FirestorePermissionError({
      path: docRef.path,
      operation: 'delete',
    }));
  });
}
