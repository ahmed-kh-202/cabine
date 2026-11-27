/**
 * Live appointment slot length (30 or 45 minutes).
 * Read from settings/shop (public read), so the booking form and the back office
 * always use the same grid. Falls back to the local settings cache, then 30.
 */
import { create } from 'zustand';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_SLOT_MINUTES, SlotMinutes, normalizeSlotMinutes } from '../lib/schedule';

function cachedSlotMinutes(): SlotMinutes {
  try {
    const raw = localStorage.getItem('cabine_settings');
    return raw ? normalizeSlotMinutes(JSON.parse(raw)?.settings?.slotMinutes) : DEFAULT_SLOT_MINUTES;
  } catch {
    return DEFAULT_SLOT_MINUTES;
  }
}

interface ScheduleState {
  slotMinutes: SlotMinutes;
  init: () => () => void;
  setSlotMinutes: (value: number) => void;
}

export const useScheduleStore = create<ScheduleState>((set) => ({
  slotMinutes: cachedSlotMinutes(),
  init: () => onSnapshot(
    doc(db, 'settings', 'shop'),
    (snap) => {
      const data = snap.exists() ? snap.data() : null;
      set({ slotMinutes: normalizeSlotMinutes(data?.settings?.slotMinutes) });
    },
    (err) => console.warn('slot length unavailable, using cache:', err),
  ),
  setSlotMinutes: (value) => set({ slotMinutes: normalizeSlotMinutes(value) }),
}));
