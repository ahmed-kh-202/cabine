/**
 * bookingsStore — bookings data access.
 *
 * Privacy model (see firestore.rules):
 *   bookings/{id}       full booking incl. customer name/phone. Public may only
 *                       CREATE; read/update/delete is staff-only.
 *   bookedSlots/{id}    { date, slot, createdAt } only — public read so the
 *                       booking wizard can show slot availability without PII.
 *   bookingStatus/{id}  non-personal tracking info (status, device, price,
 *                       timeline) — public `get` by tracking code only, no list.
 */
import { create } from 'zustand';
import {
  collection,
  query,
  orderBy,
  where,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  limit,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Booking, RepairStatus } from '../types';

const LS_CACHE = 'tounes_repair_bookings';
const INACTIVE: RepairStatus[] = ['delivered', 'cancelled'];

/** Public, non-personal view of a booking used for tracking by code. */
export interface PublicTracking {
  id: string;
  status: RepairStatus;
  phoneBrand: string;
  phoneModel: string;
  issueType: string;
  estimatedPrice: number;
  actualPrice?: number;
  preferredDate: string;
  preferredTimeSlot: string;
  warrantyExpiry?: string;
  statusLogs: { status: RepairStatus; timestamp: string }[];
  updatedAt: string;
}

export interface BookedSlot {
  date: string;
  slot: string;
}

const TRACKING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Hard-to-guess tracking code, e.g. FIX-TN-7KQ2M9XA. */
export function generateTrackingId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let s = '';
  bytes.forEach((b) => { s += TRACKING_ALPHABET[b % TRACKING_ALPHABET.length]; });
  return `FIX-TN-${s}`;
}

export function toPublicTracking(b: Booking): PublicTracking {
  const t: PublicTracking = {
    id: b.id,
    status: b.status,
    phoneBrand: b.phoneBrand,
    phoneModel: b.phoneModel,
    issueType: b.issueType,
    estimatedPrice: b.estimatedPrice,
    preferredDate: b.preferredDate,
    preferredTimeSlot: b.preferredTimeSlot,
    statusLogs: (b.statusLogs || []).map((l) => ({ status: l.status, timestamp: l.timestamp })),
    updatedAt: new Date().toISOString(),
  };
  if (typeof b.actualPrice === 'number') t.actualPrice = b.actualPrice;
  if (b.warrantyExpiry) t.warrantyExpiry = b.warrantyExpiry;
  return t;
}

/** Firestore rejects `undefined` values — drop them before writing. */
function stripUndefined<T extends object>(o: T): T {
  return JSON.parse(JSON.stringify(o));
}

interface BookingsState {
  bookings: Booking[];
  historyBookings: Booking[];
  isInitialized: boolean;
  slots: BookedSlot[];
  /** Staff only: live listener on active bookings. */
  init: () => () => void;
  /** Clear staff data (on logout). */
  reset: () => void;
  /** Public: live listener on booked slots (no personal data). */
  initSlots: () => () => void;
  trackBooking: (code: string) => Promise<PublicTracking | null>;
  loadHistory: (from: Date, to: Date) => Promise<Booking[]>;
  addBooking: (booking: Booking) => Promise<void>;
  updateBooking: (booking: Booking) => Promise<void>;
  deleteBooking: (id: string) => Promise<void>;
}

let backfilled = false;

export const useBookingsStore = create<BookingsState>((set, get) => ({
  bookings: [],
  historyBookings: [],
  isInitialized: false,
  slots: [],

  init: () => {
    if (get().isInitialized) return () => {};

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
        snapshot.forEach((docSnap) => list.push(docSnap.data() as Booking));
        set({ bookings: list, isInitialized: true });
        localStorage.setItem(LS_CACHE, JSON.stringify(list));

        // One-time backfill: older bookings were created before the public
        // tracking / slot collections existed.
        if (!backfilled && list.length) {
          backfilled = true;
          // Small batches: each staff write calls exists()/get() on admins/{email},
          // and a batch is limited to 20 of those calls or the whole commit is denied.
          const CHUNK = 4;
          void (async () => {
            for (let i = 0; i < list.length; i += CHUNK) {
              const batch = writeBatch(db);
              list.slice(i, i + CHUNK).forEach((b) => {
                batch.set(doc(db, 'bookingStatus', b.id), stripUndefined(toPublicTracking(b)));
                batch.set(doc(db, 'bookedSlots', b.id), {
                  date: b.preferredDate, slot: b.preferredTimeSlot, createdAt: b.createdAt,
                });
              });
              await batch.commit();
            }
          })().catch((e) => console.warn('tracking backfill failed:', e));
        }
      },
      (error) => {
        console.error('Firestore active bookings sync error:', error);
        const stored = localStorage.getItem(LS_CACHE);
        try {
          set({ bookings: stored ? JSON.parse(stored) : [], isInitialized: true });
        } catch {
          set({ bookings: [], isInitialized: true });
        }
      }
    );

    // Closed jobs are not in the live queue. A recent slice (single-field index)
    // feeds the dashboard, CRM and reports without a composite index.
    const closedQuery = query(
      collection(db, 'bookings'),
      orderBy('createdAt', 'desc'),
      limit(400)
    );
    const unsubscribeClosed = onSnapshot(
      closedQuery,
      (snapshot) => {
        const closed = snapshot.docs
          .map((d) => d.data() as Booking)
          .filter((b) => INACTIVE.includes(b.status));
        set({ historyBookings: closed });
      },
      (err) => console.warn('closed bookings unavailable:', err)
    );

    return () => {
      unsubscribe();
      unsubscribeClosed();
      set({ isInitialized: false });
    };
  },

  reset: () => {
    localStorage.removeItem(LS_CACHE);
    set({ bookings: [], historyBookings: [], isInitialized: false });
  },

  initSlots: () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const q = query(collection(db, 'bookedSlots'), where('date', '>=', today));
    return onSnapshot(
      q,
      (snap) => set({ slots: snap.docs.map((d) => ({ date: d.data().date, slot: d.data().slot })) }),
      (err) => console.warn('booked slots unavailable:', err)
    );
  },

  trackBooking: async (code: string) => {
    const id = code.trim().toUpperCase();
    if (!id) return null;
    try {
      const snap = await getDoc(doc(db, 'bookingStatus', id));
      return snap.exists() ? (snap.data() as PublicTracking) : null;
    } catch (err) {
      console.error('tracking lookup failed:', err);
      return null;
    }
  },

  loadHistory: async (from: Date, to: Date) => {
    const fromIso = from.toISOString();
    const toIso = to.toISOString();
    try {
      const q = query(
        collection(db, 'bookings'),
        where('createdAt', '>=', fromIso),
        where('createdAt', '<=', toIso),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Booking)
        .filter((b) => INACTIVE.includes(b.status));
    } catch (err) {
      console.error('Error loading history bookings:', err);
      return [];
    }
  },

  addBooking: async (newBooking: Booking) => {
    const clean = stripUndefined(newBooking);
    const batch = writeBatch(db);
    batch.set(doc(db, 'bookings', clean.id), clean);
    batch.set(doc(db, 'bookingStatus', clean.id), stripUndefined(toPublicTracking(clean)));
    if (!INACTIVE.includes(clean.status)) {
      batch.set(doc(db, 'bookedSlots', clean.id), {
        date: clean.preferredDate, slot: clean.preferredTimeSlot, createdAt: clean.createdAt,
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      console.error('Error adding booking to Firestore:', error);
      throw error;
    }
  },

  updateBooking: async (updatedBooking: Booking) => {
    const clean = stripUndefined(updatedBooking);
    const batch = writeBatch(db);
    batch.set(doc(db, 'bookings', clean.id), clean);
    batch.set(doc(db, 'bookingStatus', clean.id), stripUndefined(toPublicTracking(clean)));
    if (INACTIVE.includes(clean.status)) {
      batch.delete(doc(db, 'bookedSlots', clean.id));
    } else {
      batch.set(doc(db, 'bookedSlots', clean.id), {
        date: clean.preferredDate, slot: clean.preferredTimeSlot, createdAt: clean.createdAt,
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      console.error('Error updating booking in Firestore:', error);
      const updated = get().bookings.map((b) => (b.id === clean.id ? clean : b));
      set({ bookings: updated });
      localStorage.setItem(LS_CACHE, JSON.stringify(updated));
    }
  },

  deleteBooking: async (id: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'bookings', id));
    batch.delete(doc(db, 'bookingStatus', id));
    batch.delete(doc(db, 'bookedSlots', id));
    try {
      await batch.commit();
    } catch (error) {
      console.error('Error deleting booking from Firestore:', error);
      const updated = get().bookings.filter((b) => b.id !== id);
      set({ bookings: updated });
      localStorage.setItem(LS_CACHE, JSON.stringify(updated));
    }
  },
}));
