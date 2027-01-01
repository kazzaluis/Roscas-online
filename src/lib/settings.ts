'use client';

import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { AppSettings } from './definitions';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';

const SETTINGS_COLLECTION = 'settings';
const GENERAL_SETTING_ID = 'general';
const SETTINGS_PATH = `${SETTINGS_COLLECTION}/${GENERAL_SETTING_ID}`;

export const DEFAULT_DELIVERY_TIME_SLOTS: string[] = [
  '10:00 AM',
  '12:00 PM',
  '2:00 PM',
  '4:00 PM',
  '6:00 PM',
];

export const DEFAULT_SETTINGS: AppSettings = {
  prices: {
    chica: 260,
    mediana: 370,
    grande: 450,
  },
  brandName: 'El mundo de Cioccolatini',
  brandSubtitle: 'Roscas Rellenas',
  greetingName: 'Thalia',
  productionDaysAhead: 2,
  suggestedDepositPercent: 50,
  deliveryTimeSlots: DEFAULT_DELIVERY_TIME_SLOTS,
};

function sanitizePrice(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return Math.min(100000, num);
}

export function normalizeDeliveryTimeSlots(rawSlots: unknown): string[] {
  if (!Array.isArray(rawSlots)) {
    return [...DEFAULT_DELIVERY_TIME_SLOTS];
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawSlots) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 50);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
    if (cleaned.length >= 24) break;
  }
  return cleaned.length > 0 ? cleaned : [...DEFAULT_DELIVERY_TIME_SLOTS];
}

export function normalizeSettings(raw?: Partial<AppSettings> | DocumentData): AppSettings {
  if (!raw) {
    return DEFAULT_SETTINGS;
  }

  const rawPrices = raw.prices as Partial<AppSettings['prices']> | undefined;
  const days = Number(raw.productionDaysAhead);
  const depositPct = Number(raw.suggestedDepositPercent);

  return {
    prices: {
      chica: sanitizePrice(rawPrices?.chica, DEFAULT_SETTINGS.prices.chica),
      mediana: sanitizePrice(rawPrices?.mediana, DEFAULT_SETTINGS.prices.mediana),
      grande: sanitizePrice(rawPrices?.grande, DEFAULT_SETTINGS.prices.grande),
    },
    brandName:
      (typeof raw.brandName === 'string' ? raw.brandName.trim() : '').slice(0, 100) ||
      DEFAULT_SETTINGS.brandName,
    brandSubtitle:
      (typeof raw.brandSubtitle === 'string' ? raw.brandSubtitle.trim() : '').slice(0, 100) ||
      DEFAULT_SETTINGS.brandSubtitle,
    greetingName:
      (typeof raw.greetingName === 'string' ? raw.greetingName.trim() : '').slice(0, 60) ||
      DEFAULT_SETTINGS.greetingName,
    productionDaysAhead:
      Number.isFinite(days) && days >= 1
        ? Math.min(30, Math.floor(days))
        : DEFAULT_SETTINGS.productionDaysAhead,
    suggestedDepositPercent:
      Number.isFinite(depositPct) && depositPct >= 0 && depositPct <= 100
        ? depositPct
        : DEFAULT_SETTINGS.suggestedDepositPercent,
    deliveryTimeSlots: normalizeDeliveryTimeSlots(raw.deliveryTimeSlots),
  };
}

export async function getSettings(): Promise<AppSettings> {
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, GENERAL_SETTING_ID));
    if (!snap.exists()) {
      return DEFAULT_SETTINGS;
    }
    return normalizeSettings(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, SETTINGS_PATH);
  }
}

export function subscribeToSettings(
  onData: (settings: AppSettings) => void,
  onError?: (error: Error) => void
): () => void {
  const settingsRef = doc(db, SETTINGS_COLLECTION, GENERAL_SETTING_ID);
  return onSnapshot(
    settingsRef,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_SETTINGS);
        return;
      }
      onData(normalizeSettings(snap.data()));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, SETTINGS_PATH);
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

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const normalized = normalizeSettings(settings);
  try {
    await setDoc(doc(db, SETTINGS_COLLECTION, GENERAL_SETTING_ID), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SETTINGS_PATH);
  }
}

export async function resetSettings(): Promise<AppSettings> {
  return saveSettings(DEFAULT_SETTINGS);
}
