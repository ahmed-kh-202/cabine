import { create } from 'zustand';
import {
  collection,
  query,
  orderBy,
  where,
  onSnapshot,
  setDoc,
  doc,
  deleteDoc,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Booking } from '../types';

interface BookingsState {
  bookings: Booking[];
  historyBookings: Booking[];
  isInitialized: boolean;
  init: () => () => void;
  loadHistory: (from: Date, to: Date) => Promise<void>;
  addBooking: (booking: Booking) => Promise<void>;
  updateBooking: (booking: Booking) => Promise<void>;
  deleteBooking: (id: string) => Promise<void>;
}

export const useBookingsStore = create<BookingsState>((set, get) => ({
  bookings: [],
  historyBookings: [],
  isInitialized: false,

  init: () => {
    if (get().isInitialized) return () => {};

    const INACTIVE: Booking['status'][] = ['delivered', 'cancelled'];
    const q = query(
      collection(db, 'bookings'),
      where('status', 'not-in', INACTIVE),
      orderBy('status'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: Booking[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as Booking);
        });
        set({ bookings: list, isInitialized: true });
        localStorage.setItem('tounes_repair_bookings', JSON.stringify(list));
      },
      (error) => {
        console.error('Firestore active bookings sync error:', error);
        const stored = localStorage.getItem('tounes_repair_bookings');
        if (stored) {
          try {
            set({ bookings: JSON.parse(stored), isInitialized: true });
          } catch {
            set({ bookings: [], isInitialized: true });
          }
        } else {
          set({ bookings: [], isInitialized: true });
        }
      }
    );

    return unsubscribe;
  },

  loadHistory: async (from: Date, to: Date) => {
    try {
      const fromTs = Timestamp.fromDate(from);
      const toTs = Timestamp.fromDate(to);
      const INACTIVE: Booking['status'][] = ['delivered', 'cancelled'];
      const q = query(
        collection(db, 'bookings'),
        where('status', 'in', INACTIVE),
        where('createdAt', '>=', fromTs.toDate().toISOString()),
        where('createdAt', '<=', toTs.toDate().toISOString()),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      set({ historyBookings: snap.docs.map((d) => d.data() as Booking) });
    } catch (err) {
      console.error('Error loading history bookings:', err);
      set({ historyBookings: [] });
    }
  },

  addBooking: async (newBooking: Booking) => {
    try {
      await setDoc(doc(db, 'bookings', newBooking.id), newBooking);
    } catch (error) {
      console.error('Error adding booking to Firestore:', error);
      const current = get().bookings;
      const updated = [newBooking, ...current];
      set({ bookings: updated });
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  },

  updateBooking: async (updatedBooking: Booking) => {
    try {
      await setDoc(doc(db, 'bookings', updatedBooking.id), updatedBooking);
    } catch (error) {
      console.error('Error updating booking in Firestore:', error);
      const current = get().bookings;
      const updated = current.map((b) => (b.id === updatedBooking.id ? updatedBooking : b));
      set({ bookings: updated });
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  },

  deleteBooking: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'bookings', id));
    } catch (error) {
      console.error('Error deleting booking from Firestore:', error);
      const current = get().bookings;
      const updated = current.filter((b) => b.id !== id);
      set({ bookings: updated });
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  },
}));
