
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
 * Verifica si un valor es un objeto plano (no un Array, ni una fecha, ni un objeto de Firebase)
 */
function isPlainObject(obj: any) {
  return Object.prototype.toString.call(obj) === '[object Object]';
}

/**
 * Elimina recursivamente campos undefined de un objeto para evitar errores de Firestore.
 * Respeta objetos especiales de Firebase (como Timestamps) al verificar si son objetos planos.
 */
function sanitizeData(data: any): any {
  if (Array.isArray(data)) return data.map(sanitizeData);
  if (!isPlainObject(data)) return data;
  
  const sanitized: any = {};
  Object.keys(data).forEach(key => {
    const value = data[key];
    if (value !== undefined) {
      sanitized[key] = sanitizeData(value);
    }
  });
  return sanitized;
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
