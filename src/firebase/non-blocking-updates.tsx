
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
 * Respeta objetos especiales de Firebase (como Timestamps) y evita enviar objetos vacíos innecesarios.
 */
function sanitizeData(data: any): any {
  if (data === undefined) return null;
  if (data === null) return null;
  if (Array.isArray(data)) return data.map(sanitizeData).filter(v => v !== undefined);
  
  // Si es un objeto y NO es un Timestamp ni una Fecha de JS
  if (typeof data === 'object' && data !== null && !data.toDate && !(data instanceof Date)) {
    const sanitized: any = {};
    let hasKeys = false;
    Object.keys(data).forEach(key => {
      const value = data[key];
      if (value !== undefined) {
        const cleaned = sanitizeData(value);
        if (cleaned !== undefined) {
          sanitized[key] = cleaned;
          hasKeys = true;
        }
      }
    });
    return hasKeys ? sanitized : {};
  }
  return data;
}

export function setDocumentNonBlocking(docRef: DocumentReference, data: any, options: SetOptions = {}) {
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
