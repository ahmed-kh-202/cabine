/**
 * pricesStore — Firestore-backed price map for repair issue types.
 * Admin writes via updatePrices(); FrontOffice reads via getPriceForIssue().
 */
import { create } from 'zustand';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { REPAIR_ISSUES } from '../data';

/** Default prices taken from data.ts — used as fallback when Firestore is unreachable */
const DEFAULT_PRICES: Record<string, number> = Object.fromEntries(
  REPAIR_ISSUES.map((i) => [i.id, i.basePrice])
);

interface PricesState {
  /** Map of issueType id -> base price in TND */
  prices: Record<string, number>;
  isLoaded: boolean;
  isSaving: boolean;
  /** Load prices from Firestore once on app start */
  init: () => Promise<void>;
  /** Admin: persist updated prices to Firestore */
  updatePrices: (updated: Record<string, number>) => Promise<void>;
  /** Read the price for a single issue type (with fallback) */
  getPriceForIssue: (id: string) => number;
}

const FIRESTORE_DOC = 'settings/prices';

export const usePricesStore = create<PricesState>((set, get) => ({
  prices: { ...DEFAULT_PRICES },
  isLoaded: false,
  isSaving: false,

  init: async () => {
    if (get().isLoaded) return;
    try {
      const snap = await getDoc(doc(db, 'settings', 'prices'));
      if (snap.exists()) {
        const data = snap.data() as Record<string, number>;
        set({ prices: { ...DEFAULT_PRICES, ...data }, isLoaded: true });
      } else {
        await setDoc(doc(db, 'settings', 'prices'), DEFAULT_PRICES);
        set({ prices: { ...DEFAULT_PRICES }, isLoaded: true });
      }
    } catch (err) {
      console.warn('pricesStore: Firestore unavailable, using defaults.', err);
      set({ prices: { ...DEFAULT_PRICES }, isLoaded: true });
    }
  },

  updatePrices: async (updated: Record<string, number>) => {
    set({ isSaving: true });
    try {
      await setDoc(doc(db, 'settings', 'prices'), updated);
      set({ prices: updated, isSaving: false });
    } catch (err) {
      console.error('pricesStore: Failed to save prices to Firestore.', err);
      set({ prices: updated, isSaving: false });
      throw err;
    }
  },

  getPriceForIssue: (id: string) => {
    return get().prices[id] ?? DEFAULT_PRICES[id] ?? 0;
  },
}));
