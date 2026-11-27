import { localISODate } from './dates';

/**
 * Realized turnover is money already taken.
 * A delivered ticket still counts its sale price when the payment field was left empty.
 * An open ticket counts only what was paid. The rest stays "on the way".
 */

export type MoneyTicket = {
  status: string;
  actualPrice?: number;
  estimatedPrice?: number;
  paidAmount?: number;
  partCost?: number;
  createdAt?: string;
  preferredDate?: string;
  completedDate?: string;
  followUp?: { deliveredDate?: string | null } | null;
};

export function saleAmount(ticket: MoneyTicket): number {
  if (typeof ticket.actualPrice === 'number' && ticket.actualPrice > 0) return ticket.actualPrice;
  return ticket.estimatedPrice || 0;
}

export function realizedAmount(ticket: MoneyTicket): number {
  const paid = ticket.paidAmount || 0;
  if (ticket.status === 'delivered') return Math.max(paid, saleAmount(ticket));
  return paid;
}

export function pipelineAmount(ticket: MoneyTicket): number {
  if (ticket.status === 'delivered' || ticket.status === 'cancelled') return 0;
  return Math.max(saleAmount(ticket) - (ticket.paidAmount || 0), 0);
}

/** Day the money belongs to: delivery day for a handed-over phone, received day otherwise. */
export function realizedDay(ticket: MoneyTicket): string {
  const raw = ticket.status === 'delivered'
    ? (ticket.followUp?.deliveredDate || ticket.completedDate || ticket.preferredDate || ticket.createdAt || '')
    : (ticket.preferredDate || ticket.createdAt || '');
  return String(raw).slice(0, 10);
}

/** The day the phone arrived at the shop. Delivery day is not an arrival. */
export function arrivedDay(ticket: { preferredDate?: string; createdAt?: string }): string {
  if (ticket.preferredDate && /^\d{4}-\d{2}-\d{2}$/.test(ticket.preferredDate)) return ticket.preferredDate;
  if (!ticket.createdAt) return '';
  const parsed = new Date(ticket.createdAt);
  return Number.isNaN(parsed.getTime()) ? '' : localISODate(parsed);
}

export function roundMoney(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Repair price on the ticket. Same number as the green price in the list. */
export function jobSale(ticket: { actualPrice?: number; estimatedPrice?: number }): number {
  return ticket.actualPrice || ticket.estimatedPrice || 0;
}

/** Profit of one repair: its price minus the spare-part cost. */
export function jobProfit(ticket: { actualPrice?: number; estimatedPrice?: number; partCost?: number }): number {
  return roundMoney(jobSale(ticket) - (ticket.partCost || 0));
}
