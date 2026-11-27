/**
 * shop.ts — single source of truth for CABINE branding + shop settings.
 *
 * Public shop info (name, phone, WhatsApp, address) is stored in Firestore at
 * settings/shop (public read, admin write — see firestore.rules) and cached in
 * localStorage ('cabine_settings') so the back office and receipts work offline.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { REPAIR_ISSUES } from '../data';
import { DEFAULT_SLOT_MINUTES, normalizeSlotMinutes } from './schedule';

// ── Brand constants (from the CABINE logo / storefront) ─────────────────────
export const BRAND = {
  name: 'CABINE',
  /** Colours sampled from public/cabine-logo.png */
  colors: {
    blue: '#1584d6',   // phone outline + tools
    ink: '#334654',    // "CABINE" lettering
    mist: '#f4fafa',   // logo background
    glow: '#e3f6fd',   // soft halo around the logo
  },
  taglineAr: 'إصلاح فوري و ضمان شامل',
  taglineFr: 'Réparation immédiate & garantie complète',
  alwaysOpenAr: 'في خدمتكم على مدار الساعة',
  alwaysOpenFr: 'À votre service 24h/24, 7j/7',
  services: [
    { id: 'all-devices', ar: 'صيانة مختلف الأجهزة', fr: 'Réparation de tous les appareils' },
    { id: 'battery', ar: 'تبديل بطاريات', fr: 'Remplacement de batteries' },
    { id: 'charging', ar: 'إصلاح مخارج الشحن', fr: 'Réparation des connecteurs de charge' },
    { id: 'software', ar: 'حل مشاكل البرمجيات', fr: 'Résolution des problèmes logiciels' },
  ],
} as const;

// ── Shop phone (51 23 79 16) in every format the UI needs ───────────────────
export const SHOP_PHONE = {
  local: '51 23 79 16',
  display: '+216 51 23 79 16',
  e164: '+21651237916',
  /** wa.me expects digits only, country code included, no "+" */
  wa: '21651237916',
} as const;

export const SHOP_TEL_HREF = `tel:${SHOP_PHONE.e164}`;
export const SHOP_WHATSAPP_HREF = `https://wa.me/${SHOP_PHONE.wa}`;

// ── Settings model ───────────────────────────────────────────────────────────
export interface ShopInfo {
  shopNameAr: string;
  shopNameFr: string;
  address: string;
  addressFr: string;
  phone: string;
  whatsapp: string;
  email: string;
  openTime: string;
  closeTime: string;
  workingDays: string[];
  /** Appointment length in minutes (30 or 45). One client per slot, 09:00–17:00. */
  slotMinutes: number;
}

export interface SmsTemplates {
  diagnosing: string;
  repairing: string;
  ready: string;
  delivered: string;
}

export interface StoredShopSettings {
  settings: ShopInfo;
  warranty: Record<string, number>;
  smsTemplates: SmsTemplates;
}

export const DEFAULT_SHOP_INFO: ShopInfo = {
  shopNameAr: 'CABINE',
  shopNameFr: 'CABINE',
  // TODO(owner): confirm the exact street address of the shop.
  address: 'قابس، تونس',
  addressFr: 'Gabès, Tunisie',
  phone: SHOP_PHONE.display,
  whatsapp: SHOP_PHONE.display,
  email: '',
  // Storefront sign: "في خدمتكم على مدار الساعة" (24/7)
  openTime: '00:00',
  closeTime: '23:59',
  workingDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  slotMinutes: DEFAULT_SLOT_MINUTES,
};

export function defaultSmsTemplates(isAr: boolean): SmsTemplates {
  return isAr
    ? {
        diagnosing: 'مرحباً {name}، هاتفك {brand} {model} قيد التشخيص في CABINE. سنوافيك بالسعر قريباً.',
        repairing: 'مرحباً {name}، بدأنا إصلاح هاتفك {brand} {model}. شكراً لثقتك بـ CABINE.',
        ready: 'بشرى سارة {name} 🎉 هاتفك {brand} {model} جاهز للاستلام! التكلفة: {price} د.ت. CABINE في انتظارك.',
        delivered: 'شكراً لزيارتك CABINE يا {name}! ضمانك مفعّل. للاستفسار: 51 23 79 16',
      }
    : {
        diagnosing: 'Bonjour {name}, votre {brand} {model} est en diagnostic chez CABINE. Devis très bientôt.',
        repairing: 'Bonjour {name}, la réparation de votre {brand} {model} a commencé. Merci de votre confiance — CABINE.',
        ready: 'Bonne nouvelle {name} 🎉 Votre {brand} {model} est prêt ! Tarif : {price} TND. CABINE vous attend.',
        delivered: 'Merci {name} ! Votre garantie est activée. À bientôt chez CABINE — 51 23 79 16',
      };
}

export function defaultWarranty(): Record<string, number> {
  return Object.fromEntries(REPAIR_ISSUES.map((i) => [i.id, i.warrantyDays || 30]));
}

const LS_KEY = 'cabine_settings';
const FS_DOC = ['settings', 'shop'] as const;

const isPlaceholder = (v: unknown) =>
  typeof v !== 'string' || v.trim() === '' || /X{2,}/i.test(v) || v.includes('55 123 456');

const OLD_NAMES = ['Cabine Repair', 'CABINE REPAIR', 'Tunisia Phone Repair'];

/** Merge stored data with defaults and repair old placeholder values. */
export function normalizeShopSettings(raw: unknown, isAr = true): StoredShopSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<StoredShopSettings> & {
    settings?: Partial<ShopInfo> & { adminPassword?: unknown };
  };
  // Never keep the legacy client-side "adminPassword" field.
  const { adminPassword: _drop, ...storedInfo } = (r.settings || {}) as Record<string, unknown>;
  const settings: ShopInfo = { ...DEFAULT_SHOP_INFO, ...(storedInfo as Partial<ShopInfo>) };
  if (isPlaceholder(settings.phone)) settings.phone = DEFAULT_SHOP_INFO.phone;
  if (isPlaceholder(settings.whatsapp)) settings.whatsapp = DEFAULT_SHOP_INFO.whatsapp;
  if (OLD_NAMES.includes(settings.shopNameAr)) settings.shopNameAr = 'CABINE';
  if (OLD_NAMES.includes(settings.shopNameFr)) settings.shopNameFr = 'CABINE';
  if (settings.email === 'contact@cabinerepair.tn') settings.email = '';
  settings.slotMinutes = normalizeSlotMinutes(settings.slotMinutes);

  const tpl = { ...defaultSmsTemplates(isAr), ...(r.smsTemplates || {}) } as SmsTemplates;
  (Object.keys(tpl) as (keyof SmsTemplates)[]).forEach((k) => {
    OLD_NAMES.forEach((n) => { tpl[k] = tpl[k].split(n).join('CABINE'); });
  });

  return {
    settings,
    warranty: { ...defaultWarranty(), ...(r.warranty || {}) },
    smsTemplates: tpl,
  };
}

/** Synchronous read from the local cache (used by receipts / notifications). */
export function loadLocalShopSettings(isAr = true): StoredShopSettings {
  try {
    const stored = localStorage.getItem(LS_KEY);
    return normalizeShopSettings(stored ? JSON.parse(stored) : null, isAr);
  } catch {
    return normalizeShopSettings(null, isAr);
  }
}

/** Read from Firestore (falls back to the local cache) and refresh the cache. */
export async function fetchShopSettings(isAr = true): Promise<StoredShopSettings> {
  try {
    const snap = await getDoc(doc(db, ...FS_DOC));
    if (snap.exists()) {
      const s = normalizeShopSettings(snap.data(), isAr);
      localStorage.setItem(LS_KEY, JSON.stringify(s));
      return s;
    }
  } catch (err) {
    console.warn('shop settings: Firestore unavailable, using local cache.', err);
  }
  return loadLocalShopSettings(isAr);
}

/** Persist to localStorage always, and to Firestore (admin only by rules). */
export async function saveShopSettings(s: StoredShopSettings): Promise<void> {
  const clean = normalizeShopSettings(s);
  localStorage.setItem(LS_KEY, JSON.stringify(clean));
  await setDoc(doc(db, ...FS_DOC), { ...clean, updatedAt: new Date().toISOString() });
}
