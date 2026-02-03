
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
 * Limpia los datos para Firestore eliminando valores 'undefined'.
 * A diferencia de versiones anteriores, elimina la LLAVE completa si el valor es undefined,
 * lo cual es vital para updateDoc().
 */
function sanitizeData(data: any): any {
  if (data === undefined) return undefined;
  if (data === null) return null;
  
  // Respetar objetos de Firebase (Timestamps / Fechas)
  if (data instanceof Date || (data && typeof data.toDate === 'function')) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(v => sanitizeData(v)).filter(v => v !== undefined);
  }
  
  if (typeof data === 'object' && data !== null) {
    const sanitized: any = {};
    let hasKeys = false;
    Object.keys(data).forEach(key => {
      const value = data[key];
      const cleaned = sanitizeData(value);
      if (cleaned !== undefined) {
        sanitized[key] = cleaned;
        hasKeys = true;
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
  // Si después de limpiar no quedan datos, no intentamos actualizar
  if (Object.keys(cleanData).length === 0) return;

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
