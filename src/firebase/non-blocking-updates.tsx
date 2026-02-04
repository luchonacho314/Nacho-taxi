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
 * Limpia profundamente los datos eliminando claves con valor 'undefined'.
 * Imprescindible para evitar el error "Unsupported field value: undefined".
 * Se ha mejorado para no destruir objetos especiales de Firestore (sentinels/fieldvalues).
 */
function sanitizeData(data: any): any {
  if (data === undefined) return undefined;
  if (data === null) return null;
  
  // No tocar objetos especiales de Firebase o fechas
  if (data instanceof Date || (data && typeof data.toDate === 'function')) {
    return data;
  }

  // Preservar objetos que no son planos (como los FieldValue / Sentinels de Firestore)
  // Si el objeto tiene un constructor distinto a Object y no es un Array, lo devolvemos tal cual.
  if (typeof data === 'object' && data.constructor !== Object && !Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(v => sanitizeData(v)).filter(v => v !== undefined);
  }
  
  if (typeof data === 'object' && data !== null) {
    const sanitized: any = {};
    Object.keys(data).forEach(key => {
      const value = data[key];
      const cleaned = sanitizeData(value);
      if (cleaned !== undefined) {
        sanitized[key] = cleaned;
      }
    });
    return sanitized;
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
  if (!cleanData || Object.keys(cleanData).length === 0) return;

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
