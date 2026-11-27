/**
 * Live workshop tickets.
 *
 * https://firehermse-app.web.app/repairs?status=NEW reads the default
 * Firestore database, collection "repairs", ordered by createdAt, then
 * keeps documents whose status is exactly the URL value (NEW, IN_REPAIR, …).
 * This store listens to that same query and maps each ticket into a Booking.
 */
import { create } from 'zustand';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { shopDb } from '../firebase';
import { Booking, RepairStatus } from '../types';

export const SHOP_STATUSES = [
  'NEW',
  'DIAGNOSIS',
  'PART_TO_BUY',
  'PART_RECEIVED',
  'IN_REPAIR',
  'READY',
  'DELIVERED',
  'CANCELLED',
] as const;

export type ShopStatus = (typeof SHOP_STATUSES)[number];

export const SHOP_TO_LOCAL: Record<string, RepairStatus> = {
  NEW: 'pending',
  DIAGNOSIS: 'diagnosing',
  PART_TO_BUY: 'repairing',
  PART_RECEIVED: 'repairing',
  IN_REPAIR: 'repairing',
  READY: 'ready',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

const TO_SHOP: Record<RepairStatus, ShopStatus> = {
  pending: 'NEW',
  diagnosing: 'DIAGNOSIS',
  repairing: 'IN_REPAIR',
  ready: 'READY',
  delivered: 'DELIVERED',
  cancelled: 'CANCELLED',
};

export type RepairListFilter = ShopStatus | RepairStatus | 'all' | 'active';

export function isShopStatus(value: string): value is ShopStatus {
  return (SHOP_STATUSES as readonly string[]).includes(value);
}

export function normalizeShopStatus(value: unknown): string {
  return String(value ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
}

const IN_PROGRESS_SHOP = new Set<string>(['DIAGNOSIS', 'PART_TO_BUY', 'PART_RECEIVED', 'IN_REPAIR']);

export type WorkshopBucket = 'pending' | 'active' | 'ready' | 'delivered' | 'cancelled';

/** One bucket per ticket. Workshop status wins over the collapsed local status. */
export function workshopBucket(ticket: {
  status: RepairStatus;
  shopStatus?: string;
  partStatus?: string;
}): WorkshopBucket {
  const shop = normalizeShopStatus(ticket.shopStatus);
  if (shop === 'CANCELLED' || (!shop && ticket.status === 'cancelled')) return 'cancelled';
  if (shop === 'DELIVERED' || (!shop && ticket.status === 'delivered')) return 'delivered';
  if (shop === 'READY' || (!shop && ticket.status === 'ready')) return 'ready';
  if (
    IN_PROGRESS_SHOP.has(shop)
    || ticket.partStatus === 'TO_BUY'
    || ticket.partStatus === 'RECEIVED'
    || (!shop && (ticket.status === 'diagnosing' || ticket.status === 'repairing'))
  ) return 'active';
  return 'pending';
}

/** Dragging a card onto a column uses the local status. This is the workshop value that column writes. */
export function localToShop(status: RepairStatus): ShopStatus {
  return TO_SHOP[status];
}

/**
 * A workshop filter matches the exact ticket status (NEW, PART_TO_BUY, …).
 * A local filter is only for website bookings, which have no workshop status.
 */
export function ticketMatchesStatus(
  ticket: { status: RepairStatus; shopStatus?: string; partStatus?: string },
  filter: RepairListFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return workshopBucket(ticket) === 'active';
  if (isShopStatus(filter)) return normalizeShopStatus(ticket.shopStatus) === filter;
  return ticket.status === filter && !ticket.shopStatus;
}

function asNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asIso(value: unknown): string {
  if (typeof value === 'string' && value) return value;
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return '';
}

function dateOnly(value: unknown): string {
  const iso = asIso(value);
  return iso ? iso.slice(0, 10) : '';
}

function asFollowUp(value: unknown): Booking['followUp'] {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  return {
    remindDate: typeof raw.remindDate === 'string' ? raw.remindDate : null,
    deliveredDate: typeof raw.deliveredDate === 'string' ? raw.deliveredDate : null,
    status: typeof raw.status === 'string' ? raw.status : undefined,
    rescheduled: raw.rescheduled === true,
  };
}

/** Same 3-day pickup reminder the live repairs page writes on delivery. */
function nextFollowUp(existing: Booking['followUp'], deliveredDate: string): NonNullable<Booking['followUp']> {
  const base = dateOnly(deliveredDate);
  const [y, m, d] = base.split('-').map(Number);
  const remind = new Date(y, (m || 1) - 1, d || 1);
  remind.setDate(remind.getDate() + 3);
  const remindDate = `${remind.getFullYear()}-${String(remind.getMonth() + 1).padStart(2, '0')}-${String(remind.getDate()).padStart(2, '0')}`;
  if (!existing?.remindDate) {
    return { remindDate, deliveredDate, status: 'pending', rescheduled: false };
  }
  if (existing.rescheduled) return { ...existing, deliveredDate };
  if (existing.deliveredDate === deliveredDate) return { ...existing, remindDate };
  return { ...existing, deliveredDate, remindDate };
}

export function shopRepairToBooking(id: string, data: Record<string, unknown>): Booking {
  const shopStatus = normalizeShopStatus(data.status) || 'NEW';
  const partStatus = normalizeShopStatus(data.partStatus);
  const status = SHOP_TO_LOCAL[shopStatus] || 'pending';
  const total = asNumber(data.totalPrice);
  const hasFinal = data.finalPrice !== undefined && data.finalPrice !== null && data.finalPrice !== '';
  const finalPrice = hasFinal ? asNumber(data.finalPrice) : total;
  const paid = asNumber(data.amountPaid);
  const hasRemaining = data.remainingAmount !== undefined && data.remainingAmount !== null && data.remainingAmount !== '';
  const remaining = hasRemaining ? asNumber(data.remainingAmount) : Math.max(finalPrice - paid, 0);
  const repairNumber = String(data.repairNumber || id);
  const problem = String(data.reportedProblem || '');
  const createdAt = asIso(data.createdAt) || new Date(0).toISOString();

  return {
    id,
    repairNumber,
    externalId: id,
    shopStatus,
    partStatus: partStatus || undefined,
    customerName: String(data.customerName || ''),
    customerPhone: String(data.customerPhone || ''),
    governorate: typeof data.governorate === 'string' ? data.governorate : '',
    city: '',
    phoneBrand: String(data.phoneBrand || ''),
    phoneModel: String(data.phoneModel || ''),
    issueType: problem || 'other',
    description: problem,
    preferredDate: dateOnly(data.receivedDate),
    preferredTimeSlot: '',
    estimatedPrice: total || finalPrice,
    actualPrice: finalPrice,
    paidAmount: paid,
    partCost: asNumber(data.partCost),
    paymentStatus: paid <= 0 ? 'unpaid' : remaining > 0 ? 'partial' : 'paid',
    status,
    createdAt,
    completedDate: typeof data.completedDate === 'string' ? data.completedDate : undefined,
    followUp: asFollowUp(data.followUp),
    imei: String(data.imei || ''),
    notes: String(data.notes || ''),
    statusLogs: [{ status, timestamp: asIso(data.updatedAt) || createdAt, note: shopStatus }],
  };
}

function resolveShopStatus(booking: Booking, current?: Booking): ShopStatus {
  const explicit = booking.shopStatus && current && booking.shopStatus !== current.shopStatus;
  if (explicit && SHOP_STATUSES.includes(booking.shopStatus as ShopStatus)) {
    return booking.shopStatus as ShopStatus;
  }
  if (current?.shopStatus && current.status === booking.status && SHOP_STATUSES.includes(current.shopStatus as ShopStatus)) {
    return current.shopStatus as ShopStatus;
  }
  return TO_SHOP[booking.status];
}

interface ShopRepairsState {
  repairs: Booking[];
  loading: boolean;
  error: string;
  init: () => () => void;
  reset: () => void;
  updateRepair: (booking: Booking) => Promise<void>;
  removeRepair: (externalId: string) => Promise<void>;
}

export const useShopRepairsStore = create<ShopRepairsState>((set, get) => ({
  repairs: [],
  loading: true,
  error: '',

  init: () => {
    set({ loading: true, error: '' });
    let unsub = () => {};
    let alive = true;

    const start = (ordered: boolean) => {
      const repairsQuery = ordered
        ? query(collection(shopDb, 'repairs'), orderBy('createdAt', 'desc'), limit(1000))
        : query(collection(shopDb, 'repairs'), limit(1000));
      unsub = onSnapshot(
        repairsQuery,
        (snap) => {
          const repairs = snap.docs.map((entry) => shopRepairToBooking(entry.id, entry.data() as Record<string, unknown>));
          if (!ordered) repairs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          set({ repairs, loading: false, error: '' });
        },
        (err) => {
          if (ordered && alive) {
            unsub();
            start(false);
            return;
          }
          console.error('shop repairs unavailable:', err);
          set({ repairs: [], loading: false, error: err.message || 'permission-denied' });
        },
      );
    };

    start(true);
    return () => {
      alive = false;
      unsub();
    };
  },

  reset: () => set({ repairs: [], loading: false, error: '' }),

  updateRepair: async (booking) => {
    if (!booking.externalId) return;
    const current = get().repairs.find((item) => item.externalId === booking.externalId);
    const shopStatus = resolveShopStatus(booking, current);
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const today = new Date().toISOString().slice(0, 10);

    if (!current || shopStatus !== current.shopStatus) {
      patch.status = shopStatus;
      if (shopStatus === 'READY') patch.completedDate = today;
      if (shopStatus === 'DELIVERED') {
        patch.deliveredDate = today;
        if (!current?.completedDate) patch.completedDate = today;
        patch.followUp = nextFollowUp(current?.followUp, today);
      }
      if (shopStatus === 'CANCELLED') patch.followUp = null;
      if (shopStatus === 'PART_TO_BUY') patch.partStatus = 'TO_BUY';
      if (shopStatus === 'PART_RECEIVED') patch.partStatus = 'RECEIVED';
    }

    const finalPrice = booking.actualPrice ?? booking.estimatedPrice;
    if (!current || booking.customerName !== current.customerName) patch.customerName = booking.customerName;
    if (!current || booking.customerPhone !== current.customerPhone) patch.customerPhone = booking.customerPhone;
    if (!current || booking.phoneBrand !== current.phoneBrand) patch.phoneBrand = booking.phoneBrand;
    if (!current || booking.phoneModel !== current.phoneModel) patch.phoneModel = booking.phoneModel;
    if (!current || (booking.imei || '') !== (current.imei || '')) patch.imei = booking.imei || '';
    if (!current || (booking.description || '') !== (current.description || '')) patch.reportedProblem = booking.description || '';
    if (!current || (booking.notes || '') !== (current.notes || '')) patch.notes = booking.notes || '';
    if (!current || finalPrice !== (current.actualPrice ?? current.estimatedPrice)) patch.finalPrice = finalPrice;
    if (!current || (booking.partCost || 0) !== (current.partCost || 0)) patch.partCost = booking.partCost || 0;

    if (!current || booking.paymentStatus !== current.paymentStatus) {
      let paid = booking.paidAmount ?? 0;
      if (booking.paymentStatus === 'paid') paid = finalPrice;
      if (booking.paymentStatus === 'unpaid') paid = 0;
      patch.amountPaid = paid;
    }

    if ('finalPrice' in patch || 'amountPaid' in patch) {
      const paid = (patch.amountPaid as number | undefined) ?? booking.paidAmount ?? 0;
      const price = (patch.finalPrice as number | undefined) ?? finalPrice;
      patch.remainingAmount = Math.max(price - paid, 0);
    }

    await updateDoc(doc(shopDb, 'repairs', booking.externalId), patch);
  },

  removeRepair: async (externalId) => {
    await deleteDoc(doc(shopDb, 'repairs', externalId));
  },
}));
