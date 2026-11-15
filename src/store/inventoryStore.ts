import { create } from 'zustand';
import {
  collection,
  onSnapshot,
  setDoc,
  doc,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { InventoryItem } from '../types';

interface InventoryState {
  inventory: InventoryItem[];
  isInitialized: boolean;
  init: () => () => void;
  addInventory: (item: InventoryItem) => Promise<void>;
  updateInventory: (item: InventoryItem) => Promise<void>;
  deleteInventory: (id: string) => Promise<void>;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  inventory: [],
  isInitialized: false,

  init: () => {
    if (get().isInitialized) return () => {};

    const unsub = onSnapshot(
      collection(db, 'inventory'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as InventoryItem);
        set({ inventory: list, isInitialized: true });
        localStorage.setItem('cabine_inventory', JSON.stringify(list));
      },
      () => {
        const stored = localStorage.getItem('cabine_inventory');
        if (stored) {
          try {
            set({ inventory: JSON.parse(stored), isInitialized: true });
          } catch {
            set({ inventory: [], isInitialized: true });
          }
        } else {
          set({ inventory: [], isInitialized: true });
        }
      }
    );

    return unsub;
  },

  addInventory: async (item: InventoryItem) => {
    try {
      await setDoc(doc(db, 'inventory', item.id), item);
    } catch {
      const updated = [...get().inventory, item];
      set({ inventory: updated });
      localStorage.setItem('cabine_inventory', JSON.stringify(updated));
    }
  },

  updateInventory: async (item: InventoryItem) => {
    try {
      await setDoc(doc(db, 'inventory', item.id), item);
    } catch {
      set({ inventory: get().inventory.map((i) => (i.id === item.id ? item : i)) });
    }
  },

  deleteInventory: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'inventory', id));
    } catch {
      set({ inventory: get().inventory.filter((i) => i.id !== id) });
    }
  },
}));
