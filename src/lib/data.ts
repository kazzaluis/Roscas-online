'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { Order } from './definitions';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';

const ORDERS_COLLECTION = 'orders';
const ORDERS_QUERY_LIMIT = 200;

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

function mapDocToOrder(id: string, data: DocumentData): Order {
  return {
    id,
    clientName: String(data.clientName ?? ''),
    size: data.size,
    filling: data.filling,
    customFillingNotes:
      typeof data.customFillingNotes === 'string' ? data.customFillingNotes : undefined,
    deliveryDate: toDate(data.deliveryDate),
    deliveryTime: String(data.deliveryTime ?? ''),
    contactPhone: String(data.contactPhone ?? ''),
    initialDeposit: Number(data.initialDeposit ?? 0),
    extraCost:
      typeof data.extraCost === 'number' && Number.isFinite(data.extraCost)
        ? Math.max(0, data.extraCost)
        : 0,
    extraCostNotes:
      typeof data.extraCostNotes === 'string' ? data.extraCostNotes : undefined,
    totalCost: Number(data.totalCost ?? 0),
    paymentStatus: data.paymentStatus,
    paymentMethod: data.paymentMethod,
    liquidationPaymentMethod: data.liquidationPaymentMethod,
    liquidationDate: data.liquidationDate ? toDate(data.liquidationDate) : undefined,
    deliveryStatus: data.deliveryStatus,
    preparationStatus: data.preparationStatus,
    registrationDate: toDate(data.registrationDate),
    observations: typeof data.observations === 'string' ? data.observations : undefined,
  };
}

function createOrderId(): string {
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ORD-${timePart}-${randPart}`;
}

export function subscribeToOrders(
  onData: (orders: Order[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    orderBy('registrationDate', 'desc'),
    limit(ORDERS_QUERY_LIMIT)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((snap) =>
        mapDocToOrder(snap.id, snap.data({ serverTimestamps: 'estimate' }))
      );
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export async function getOrders(): Promise<Order[]> {
  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('registrationDate', 'desc'),
      limit(ORDERS_QUERY_LIMIT)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) =>
      mapDocToOrder(snap.id, snap.data({ serverTimestamps: 'estimate' }))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
  }
}

export async function getOrderById(id: string): Promise<Order | undefined> {
  const path = `${ORDERS_COLLECTION}/${id}`;
  try {
    const snap = await getDoc(doc(db, ORDERS_COLLECTION, id));
    if (!snap.exists()) {
      return undefined;
    }
    return mapDocToOrder(snap.id, snap.data({ serverTimestamps: 'estimate' }));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function addOrder(
  order: Omit<Order, 'id' | 'registrationDate' | 'liquidationPaymentMethod' | 'preparationStatus'>
): Promise<Order> {
  const id = createOrderId();
  const path = `${ORDERS_COLLECTION}/${id}`;

  const cleanNotes = order.customFillingNotes?.trim().slice(0, 500);
  const cleanExtraNotes = order.extraCostNotes?.trim().slice(0, 300);
  const cleanObservations = order.observations?.trim().slice(0, 500);
  const sanitizedExtraCost = Math.min(100000, Math.max(0, Number(order.extraCost) || 0));

  const payload: Record<string, unknown> = {
    clientName: order.clientName.trim().slice(0, 120),
    size: order.size,
    filling: order.filling,
    deliveryDate: Timestamp.fromDate(
      order.deliveryDate instanceof Date ? order.deliveryDate : new Date(order.deliveryDate)
    ),
    deliveryTime: order.deliveryTime.trim().slice(0, 50),
    contactPhone: order.contactPhone.trim().slice(0, 30),
    initialDeposit: Math.min(100000, Math.max(0, Number(order.initialDeposit) || 0)),
    extraCost: sanitizedExtraCost,
    totalCost: Math.min(200000, Math.max(0, Number(order.totalCost) || 0)),
    paymentStatus: order.paymentStatus,
    deliveryStatus: order.deliveryStatus,
    preparationStatus: 'not-prepared',
    registrationDate: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanNotes) {
    payload.customFillingNotes = cleanNotes;
  }
  if (cleanExtraNotes && sanitizedExtraCost > 0) {
    payload.extraCostNotes = cleanExtraNotes;
  }
  if (cleanObservations) {
    payload.observations = cleanObservations;
  }
  if (order.paymentMethod) {
    payload.paymentMethod = order.paymentMethod;
  }
  if (order.paymentStatus === 'paid') {
    payload.liquidationDate = serverTimestamp();
    if (order.paymentMethod) {
      payload.liquidationPaymentMethod = order.paymentMethod;
    }
  }

  try {
    await setDoc(doc(db, ORDERS_COLLECTION, id), payload);
    const now = new Date();
    return {
      ...order,
      id,
      clientName: String(payload.clientName),
      deliveryTime: String(payload.deliveryTime),
      contactPhone: String(payload.contactPhone),
      extraCost: sanitizedExtraCost,
      extraCostNotes: cleanExtraNotes && sanitizedExtraCost > 0 ? cleanExtraNotes : undefined,
      customFillingNotes: cleanNotes || undefined,
      observations: cleanObservations || undefined,
      preparationStatus: 'not-prepared',
      registrationDate: now,
      liquidationDate: order.paymentStatus === 'paid' ? now : undefined,
      liquidationPaymentMethod:
        order.paymentStatus === 'paid' ? order.paymentMethod : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  id: string,
  updates: Partial<
    Pick<
      Order,
      'paymentStatus' | 'deliveryStatus' | 'liquidationPaymentMethod' | 'preparationStatus'
    >
  >
): Promise<void> {
  const path = `${ORDERS_COLLECTION}/${id}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.preparationStatus !== undefined) {
    payload.preparationStatus = updates.preparationStatus;
  }
  if (updates.deliveryStatus !== undefined) {
    payload.deliveryStatus = updates.deliveryStatus;
  }
  if (updates.paymentStatus !== undefined) {
    payload.paymentStatus = updates.paymentStatus;
    if (updates.paymentStatus === 'paid') {
      payload.liquidationDate = serverTimestamp();
    }
  }
  if (updates.liquidationPaymentMethod !== undefined) {
    payload.liquidationPaymentMethod = updates.liquidationPaymentMethod;
  }

  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(id: string): Promise<void> {
  const path = `${ORDERS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, ORDERS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
