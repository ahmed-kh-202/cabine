/**
 * Appointment scheduling rules, shared by the public booking form and the back office.
 *
 * - The workshop takes appointments from 09:00 to 17:00.
 * - The slot length (30 or 45 minutes) is a setting (settings/shop → settings.slotMinutes).
 * - ONE client per slot: an appointment blocks every slot it overlaps.
 * - Sunday is the day off. Past slots are never offered.
 *
 * A slot is stored on the booking as `preferredTimeSlot = "HH:MM - HH:MM"`.
 * Older bookings use 2-hour windows ("09:00 - 11:00"); they still parse and
 * still block the time they cover.
 */
import { isSunday, localISODate, shiftISODate } from './dates';

export const WORK_START_MIN = 9 * 60;
export const WORK_END_MIN = 17 * 60;

export type SlotMinutes = 30 | 45;
export const SLOT_CHOICES: SlotMinutes[] = [30, 45];
export const DEFAULT_SLOT_MINUTES: SlotMinutes = 30;

export function normalizeSlotMinutes(value: unknown): SlotMinutes {
  return Number(value) === 45 ? 45 : 30;
}

export interface Slot {
  /** Stored value, e.g. "09:30 - 10:00". */
  id: string;
  start: number;
  end: number;
}

/** What the calendar needs to know about a taken slot. */
export interface Occupied {
  id?: string;
  date: string;
  slot: string;
}

export function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function makeSlot(start: number, length: number): Slot {
  return { id: `${toHHMM(start)} - ${toHHMM(start + length)}`, start, end: start + length };
}

/** Every slot of a working day, in order: 09:00, 09:30, … (last one ends at or before 17:00). */
export function daySlots(length: SlotMinutes): Slot[] {
  const out: Slot[] = [];
  for (let start = WORK_START_MIN; start + length <= WORK_END_MIN; start += length) {
    out.push(makeSlot(start, length));
  }
  return out;
}

/** "09:30 - 10:00" → { start: 570, end: 600 }. Anything else (e.g. "Comptoir") → null. */
export function parseSlot(value: string | undefined | null): { start: number; end: number } | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (!(end > start)) return null;
  return { start, end };
}

export function isClosedDay(date: string): boolean {
  return isSunday(date);
}

export function minutesNow(now = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

/** A slot is past once its start time has passed. */
export function isPastSlot(date: string, start: number, now = new Date()): boolean {
  const today = localISODate(now);
  if (date < today) return true;
  if (date > today) return false;
  return start <= minutesNow(now);
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** The appointments that already sit on this range (excluding `excludeId`). */
export function conflicts(
  date: string,
  start: number,
  end: number,
  occupied: Occupied[],
  excludeId?: string,
): Occupied[] {
  return occupied.filter((item) => {
    if (item.date !== date) return false;
    if (excludeId && item.id === excludeId) return false;
    const range = parseSlot(item.slot);
    return !!range && overlaps(start, end, range.start, range.end);
  });
}

export type PlaceProblem = 'closed' | 'hours' | 'past' | 'taken';

/** Can a `length`-minute appointment start at `start` on `date`? */
export function checkPlacement(
  date: string,
  start: number,
  length: number,
  occupied: Occupied[],
  opts: { excludeId?: string; now?: Date } = {},
): PlaceProblem | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isClosedDay(date)) return 'closed';
  if (start < WORK_START_MIN || start + length > WORK_END_MIN) return 'hours';
  if (isPastSlot(date, start, opts.now)) return 'past';
  if (conflicts(date, start, start + length, occupied, opts.excludeId).length) return 'taken';
  return null;
}

/** Free slots of one day, in order. Booked, past and closed-day slots are left out. */
export function freeSlots(
  date: string,
  length: SlotMinutes,
  occupied: Occupied[],
  opts: { excludeId?: string; now?: Date } = {},
): Slot[] {
  if (!date || isClosedDay(date)) return [];
  return daySlots(length).filter((slot) => checkPlacement(date, slot.start, length, occupied, opts) === null);
}

/**
 * First free slot from `fromDate` on (never before now).
 * `after` skips everything up to that point (used by "postpone").
 */
export function nextFreeSlot(
  fromDate: string,
  length: SlotMinutes,
  occupied: Occupied[],
  opts: { excludeId?: string; now?: Date; after?: { date: string; start: number }; maxDays?: number } = {},
): { date: string; slot: Slot } | null {
  const now = opts.now || new Date();
  const today = localISODate(now);
  let date = fromDate && fromDate > today ? fromDate : today;
  if (opts.after && opts.after.date > date) date = opts.after.date;
  const maxDays = opts.maxDays ?? 90;
  for (let i = 0; i < maxDays; i++) {
    const slots = freeSlots(date, length, occupied, { excludeId: opts.excludeId, now });
    const pick = slots.find((slot) => !opts.after || date > opts.after.date || slot.start > opts.after.start);
    if (pick) return { date, slot: pick };
    date = shiftISODate(date, 1);
  }
  return null;
}

/**
 * Booking → Occupied, for appointments that hold a real time on the calendar.
 * Cancelled and delivered ones free their slot (same as the public bookedSlots list).
 */
export function occupiedFrom(
  items: { id: string; preferredDate: string; preferredTimeSlot: string; status: string }[],
): Occupied[] {
  return items
    .filter((item) => item.status !== 'cancelled' && item.status !== 'delivered' && !!parseSlot(item.preferredTimeSlot))
    .map((item) => ({ id: item.id, date: item.preferredDate, slot: item.preferredTimeSlot }));
}
