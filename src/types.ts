/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type RepairStatus = 'pending' | 'diagnosing' | 'repairing' | 'ready' | 'delivered' | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMethod = 'cash' | 'card' | 'virement' | 'none';

export interface Booking {
  id: string; // e.g., TN-10293
  customerName: string;
  customerPhone: string;
  governorate: string;
  city: string;
  phoneBrand: string;
  phoneModel: string;
  issueType: string;
  description: string;
  preferredDate: string;
  preferredTimeSlot: string;
  estimatedPrice: number; // in TND
  actualPrice?: number;   // in TND
  status: RepairStatus;
  createdAt: string;
  notes?: string;
  // NEW fields
  technicianId?: string;         // Assigned technician ID
  imei?: string;                 // Device IMEI or serial number
  warrantyExpiry?: string;       // ISO date string
  warrantyDays?: number;         // Warranty duration in days
  partsUsed?: string[];          // Array of inventory item IDs
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;           // Amount paid so far (for partial)
  statusLogs: {
    status: RepairStatus;
    timestamp: string;
    note?: string;
    technicianId?: string;
  }[];
  /** Workshop ticket number from the live repairs page, e.g. REP-2026-0001. */
  repairNumber?: string;
  /** Firestore document id in the live `repairs` collection. */
  externalId?: string;
  /** Original live status: NEW, DIAGNOSIS, IN_REPAIR, READY, … */
  shopStatus?: string;
  /** Workshop part flag: NONE, TO_BUY, RECEIVED. */
  partStatus?: string;
  /** What the spare part cost the shop, in TND. Profit is the repair price minus this. */
  partCost?: number;
  /** Set when the live ticket is marked ready or delivered. */
  completedDate?: string;
  /** Pickup reminder stored on a delivered workshop ticket. */
  followUp?: {
    remindDate?: string | null;
    deliveredDate?: string | null;
    status?: string;
    rescheduled?: boolean;
  } | null;
}

export interface BrandModelMap {
  [brand: string]: string[];
}

export interface IssueType {
  id: string;
  nameAr: string;
  nameFr: string;
  basePrice: number; // in TND
  estimatedTimeAr: string;
  estimatedTimeFr: string;
  warrantyDays?: number; // default warranty days
}

export type Language = 'ar' | 'fr';

export interface AdminUser {
  email: string;
  role: 'admin' | 'technician';
  addedBy: string;
  addedAt: string;
}

// NEW: Inventory / Spare Parts
export interface InventoryItem {
  id: string;
  name: string;
  nameFr?: string;
  sku: string;
  brand: string;
  compatibleModels: string[];
  category: 'screen' | 'battery' | 'charging' | 'camera' | 'sound' | 'other';
  qty: number;
  minQty: number;
  costPrice: number;   // purchase price TND
  sellPrice: number;   // sell/use price TND
  supplier?: string;
  location?: string;   // shelf/drawer location
  createdAt: string;
  updatedAt: string;
}

// NEW: Technician
export interface Technician {
  id: string;
  name: string;
  nameFr?: string;
  specialty: string[];  // array of issueType ids
  phone: string;
  email?: string;
  status: 'active' | 'inactive';
  hireDate?: string;
  color?: string;       // for avatar/label color
  createdAt: string;
}

// NEW: Shop Settings
export interface ShopSettings {
  shopName: string;
  shopNameFr: string;
  address: string;
  addressFr: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  workingDays: string[]; // ['mon','tue','wed','thu','fri','sat']
  openTime: string;      // '09:00'
  closeTime: string;     // '18:00'
  warrantyDefaults: { issueTypeId: string; days: number }[];
  smsTemplates: {
    diagnosing: string;
    repairing: string;
    ready: string;
    delivered: string;
  };
}
