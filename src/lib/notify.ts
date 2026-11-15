/**
 * notify.ts — customer notifications from the back office.
 *
 * There is no SMS gateway account yet, so messages are sent by the technician
 * from their own phone/computer:
 *   • WhatsApp click-to-chat  → https://wa.me/216XXXXXXXX?text=...
 *   • SMS fallback            → sms:+216XXXXXXXX?body=...
 *
 * To plug in a real SMS provider later (e.g. a Cloud Function `sendSms`
 * calling Twilio / Orange / Ooredoo), add a NotificationChannel with
 * kind: 'auto' to CHANNELS below — the UI lists every channel automatically.
 * Example:
 *   import { httpsCallable } from 'firebase/functions';
 *   import { functions } from '../firebase';
 *   const smsApi: NotificationChannel = {
 *     id: 'sms-api', kind: 'auto', labelAr: 'SMS تلقائي', labelFr: 'SMS auto',
 *     send: async (phone, text) => { await httpsCallable(functions, 'sendSms')({ phone, text }); },
 *   };
 */
import { Booking } from '../types';
import { SmsTemplates } from './shop';

/** Normalise a Tunisian number to digits with country code: "21698123456". */
export function toTunisianIntl(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 8) digits = `216${digits}`;
  return digits;
}

export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${toTunisianIntl(phone)}?text=${encodeURIComponent(text)}`;
}

export function smsLink(phone: string, text: string): string {
  // "?body=" works on Android and recent iOS versions.
  return `sms:+${toTunisianIntl(phone)}?body=${encodeURIComponent(text)}`;
}

/** Fill {name} {brand} {model} {price} {id} placeholders. */
export function renderTemplate(template: string, b: Booking): string {
  const vars: Record<string, string> = {
    name: b.customerName,
    brand: b.phoneBrand,
    model: b.phoneModel,
    price: String(b.actualPrice || b.estimatedPrice || ''),
    id: b.id,
  };
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

export function templateForStatus(templates: SmsTemplates, status: Booking['status']): string | null {
  return (templates as unknown as Record<string, string>)[status] ?? null;
}

export interface NotificationChannel {
  id: string;
  /** 'manual' opens an app on this device; 'auto' sends from a server. */
  kind: 'manual' | 'auto';
  labelAr: string;
  labelFr: string;
  send: (phone: string, text: string) => Promise<void>;
}

const openExternal = (url: string) => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

export const CHANNELS: NotificationChannel[] = [
  {
    id: 'whatsapp',
    kind: 'manual',
    labelAr: 'إرسال عبر واتساب',
    labelFr: 'Envoyer via WhatsApp',
    send: async (phone, text) => openExternal(whatsappLink(phone, text)),
  },
  {
    id: 'sms',
    kind: 'manual',
    labelAr: 'إرسال SMS من الهاتف',
    labelFr: 'Envoyer un SMS (téléphone)',
    send: async (phone, text) => { window.location.href = smsLink(phone, text); },
  },
];
