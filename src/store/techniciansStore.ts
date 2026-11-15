import { create } from 'zustand';
import {
  collection,
  onSnapshot,
  setDoc,
  doc,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Technician } from '../types';

interface TechniciansState {
  technicians: Technician[];
  isInitialized: boolean;
  init: () => () => void;
  addTechnician: (technician: Technician) => Promise<void>;
  updateTechnician: (technician: Technician) => Promise<void>;
  deleteTechnician: (id: string) => Promise<void>;
}

export const useTechniciansStore = create<TechniciansState>((set, get) => ({
  technicians: [],
  isInitialized: false,

  init: () => {
    if (get().isInitialized) return () => {};

    const unsub = onSnapshot(
      collection(db, 'technicians'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Technician);
        set({ technicians: list, isInitialized: true });
        localStorage.setItem('cabine_technicians', JSON.stringify(list));
      },
      () => {
        const stored = localStorage.getItem('cabine_technicians');
        if (stored) {
          try {
            set({ technicians: JSON.parse(stored), isInitialized: true });
          } catch {
            set({ technicians: [], isInitialized: true });
          }
        } else {
          set({ technicians: [], isInitialized: true });
        }
      }
    );

    return unsub;
  },

  addTechnician: async (t: Technician) => {
    try {
      await setDoc(doc(db, 'technicians', t.id), t);
    } catch {
      set({ technicians: [...get().technicians, t] });
    }
  },

  updateTechnician: async (t: Technician) => {
    try {
      await setDoc(doc(db, 'technicians', t.id), t);
    } catch {
      set({ technicians: get().technicians.map((x) => (x.id === t.id ? t : x)) });
    }
  },

  deleteTechnician: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'technicians', id));
    } catch {
      set({ technicians: get().technicians.filter((t) => t.id !== id) });
    }
  },
}));
