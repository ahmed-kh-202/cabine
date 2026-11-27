/**
 * Shop costs that sit under the repair profit.
 * Rent is a fixed month. A worker is paid only on a day he is present.
 * Advertising and the other weekly costs change from week to week.
 */
import { eachDate, isSunday, localISODate } from './dates';
import { MoneyTicket, realizedAmount, realizedDay, roundMoney } from './revenue';

export interface ShopWorker {
  id: string;
  name: string;
  dailyWage: number;
}

export interface WeeklyExpense {
  id: string;
  weekStart: string;
  label: string;
  amount: number;
}

export type DailyExpenseCategory = 'cleaning' | 'broken_part' | 'accident' | 'other';

export const DAILY_EXPENSE_CATEGORIES: { id: DailyExpenseCategory; ar: string; fr: string }[] = [
  { id: 'cleaning', ar: 'مواد تنظيف', fr: 'Produits de nettoyage' },
  { id: 'broken_part', ar: 'قطعة تكسّرت', fr: 'Pièce cassée' },
  { id: 'accident', ar: 'حادث / خسارة', fr: 'Accident / perte' },
  { id: 'other', ar: 'مصروف آخر', fr: 'Autre' },
];

export function categoryLabel(id: string | undefined, isAr: boolean): string {
  const found = DAILY_EXPENSE_CATEGORIES.find((c) => c.id === id) || DAILY_EXPENSE_CATEGORIES[3];
  return isAr ? found.ar : found.fr;
}

export interface DailyExpense {
  id: string;
  day: string;
  /** Short title shown in lists. Older lines only have this. */
  label: string;
  amount: number;
  category?: DailyExpenseCategory;
  note?: string;
}

export interface ExpenseBook {
  rentMonthly: number;
  workers: ShopWorker[];
  /** `${workerId}|YYYY-MM-DD` — that day is not paid. */
  absent: string[];
  weekly: WeeklyExpense[];
  /** Cleaning supplies and the other costs that change every day. */
  daily: DailyExpense[];
}

export const DEFAULT_EXPENSES: ExpenseBook = {
  rentMonthly: 380,
  workers: [
    { id: 'monji', name: 'منجي', dailyWage: 35 },
    { id: 'ayoub', name: 'أيوب', dailyWage: 27 },
  ],
  absent: [],
  weekly: [],
  daily: [],
};

export function absenceKey(workerId: string, day: string): string {
  return `${workerId}|${day}`;
}

export function isAbsent(book: ExpenseBook, workerId: string, day: string): boolean {
  return book.absent.includes(absenceKey(workerId, day));
}

/** A worker is paid on Monday–Saturday when he is present. Sunday is off. */
export function isPayable(book: ExpenseBook, workerId: string, day: string): boolean {
  return !isSunday(day) && !isAbsent(book, workerId, day);
}

export interface WageLine {
  id: string;
  name: string;
  days: number;
  amount: number;
}

export interface MoneyAnalysis {
  revenue: number;
  parts: number;
  afterParts: number;
  rent: number;
  wages: WageLine[];
  wagesTotal: number;
  weekly: number;
  weeklyLines: WeeklyExpense[];
  daily: number;
  dailyLines: DailyExpense[];
  expenses: number;
  net: number;
}

function asBook(raw: unknown): ExpenseBook {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<ExpenseBook>;
  const workers = Array.isArray(r.workers) && r.workers.length
    ? r.workers.map((w, i) => ({
        id: String(w?.id || `worker-${i}`),
        name: String(w?.name || ''),
        dailyWage: Number(w?.dailyWage) || 0,
      })).filter((w) => w.name)
    : DEFAULT_EXPENSES.workers;
  const weekly = Array.isArray(r.weekly)
    ? r.weekly.map((w, i) => ({
        id: String(w?.id || `week-${i}`),
        weekStart: String(w?.weekStart || ''),
        label: String(w?.label || ''),
        amount: Number(w?.amount) || 0,
      })).filter((w) => w.weekStart && w.amount > 0)
    : [];
  const daily = Array.isArray(r.daily)
    ? r.daily.map((item, i): DailyExpense => {
        const category = DAILY_EXPENSE_CATEGORIES.some((c) => c.id === item?.category)
          ? item.category as DailyExpenseCategory
          : undefined;
        const line: DailyExpense = {
          id: String(item?.id || `day-${i}`),
          day: String(item?.day || ''),
          label: String(item?.label || ''),
          amount: Number(item?.amount) || 0,
        };
        if (category) line.category = category;
        if (item?.note) line.note = String(item.note).slice(0, 300);
        return line;
      }).filter((item) => item.day && item.amount > 0)
    : [];
  return {
    rentMonthly: typeof r.rentMonthly === 'number' && r.rentMonthly >= 0 ? r.rentMonthly : DEFAULT_EXPENSES.rentMonthly,
    workers,
    absent: Array.isArray(r.absent) ? r.absent.filter((k) => typeof k === 'string') : [],
    weekly,
    daily,
  };
}

export function normalizeExpenses(raw: unknown): ExpenseBook {
  return asBook(raw);
}

/**
 * One set of figures for a date range.
 * Income and part cost come from the same tickets.
 * Rent is the full month amount, once for every month in the range.
 * Wages count Monday to Saturday only, and skip a day marked absent.
 * Sunday is the day off and is not paid.
 */
export function analyzeMoney(
  tickets: MoneyTicket[],
  book: ExpenseBook,
  from: string,
  to: string,
  options?: { rent?: boolean; weekly?: boolean },
): MoneyAnalysis {
  const todayIso = localISODate();
  const end = to < todayIso ? to : todayIso;
  const days = eachDate(from, end);

  let revenue = 0;
  let parts = 0;
  for (const ticket of tickets) {
    const day = realizedDay(ticket);
    if (!day || day < from || day > end) continue;
    revenue += realizedAmount(ticket);
    parts += ticket.partCost || 0;
  }

  const months = new Set(days.map((day) => day.slice(0, 7)));
  const rent = options?.rent === false ? 0 : book.rentMonthly * months.size;

  const wages: WageLine[] = book.workers.map((worker) => {
    const present = days.filter((day) => isPayable(book, worker.id, day));
    return {
      id: worker.id,
      name: worker.name,
      days: present.length,
      amount: roundMoney(present.length * worker.dailyWage),
    };
  });

  const weeklyLines = options?.weekly === false
    ? []
    : book.weekly.filter((line) => line.weekStart >= from && line.weekStart <= end);
  const weekly = weeklyLines.reduce((sum, line) => sum + line.amount, 0);
  const dailyLines = book.daily.filter((line) => line.day >= from && line.day <= end);
  const daily = dailyLines.reduce((sum, line) => sum + line.amount, 0);
  const wagesTotal = wages.reduce((sum, line) => sum + line.amount, 0);
  const expenses = rent + wagesTotal + weekly + daily;

  return {
    revenue: roundMoney(revenue),
    parts: roundMoney(parts),
    afterParts: roundMoney(revenue - parts),
    rent: roundMoney(rent),
    wages,
    wagesTotal: roundMoney(wagesTotal),
    weekly: roundMoney(weekly),
    weeklyLines,
    daily: roundMoney(daily),
    dailyLines,
    expenses: roundMoney(expenses),
    net: roundMoney(revenue - parts - expenses),
  };
}

export interface DayMoney {
  day: string;
  /** Spare-part cost of that day's repairs (same partCost the profit uses). */
  parts: number;
  /** Repair profit of the day: money taken minus the parts of those repairs. */
  profit: number;
  /** Daily expenses entered for that day (cleaning, broken part, …). */
  expenses: number;
  /** profit − expenses */
  net: number;
}

/**
 * Day-by-day money, oldest first. Rent, wages and weekly costs are left out here:
 * they are shown in the month analysis.
 */
export function dailyMoney(tickets: MoneyTicket[], book: ExpenseBook, from: string, to: string): DayMoney[] {
  const days = eachDate(from, to);
  const byDay = new Map<string, DayMoney>(days.map((day) => [day, { day, parts: 0, profit: 0, expenses: 0, net: 0 }]));
  for (const ticket of tickets) {
    const row = byDay.get(realizedDay(ticket));
    if (!row) continue;
    row.parts += ticket.partCost || 0;
    row.profit += realizedAmount(ticket) - (ticket.partCost || 0);
  }
  for (const line of book.daily) {
    const row = byDay.get(line.day);
    if (row) row.expenses += line.amount;
  }
  return days.map((day) => {
    const row = byDay.get(day)!;
    return { day, parts: roundMoney(row.parts), profit: roundMoney(row.profit), expenses: roundMoney(row.expenses), net: roundMoney(row.profit - row.expenses) };
  });
}
