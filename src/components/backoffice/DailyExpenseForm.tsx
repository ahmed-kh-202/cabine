/**
 * Add a daily expense (cleaning supplies, a broken part, an accident…) and list
 * that day's expenses. Saved in settings/expenses (admin only to write).
 * The amount comes off that day's profit everywhere: dashboard, journal, reports.
 */
import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Language } from '../../types';
import { localISODate } from '../../lib/dates';
import { DAILY_EXPENSE_CATEGORIES, DailyExpenseCategory, categoryLabel } from '../../lib/expenses';
import { roundMoney } from '../../lib/revenue';
import { useExpensesStore } from '../../store/expensesStore';

export default function DailyExpenseForm({
  language, day, onDayChange, showList = true, title,
}: {
  language: Language;
  /** The day the expense is booked on. */
  day: string;
  /** When given, a date field lets the user pick another day. */
  onDayChange?: (day: string) => void;
  showList?: boolean;
  title?: string;
}) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const save = useExpensesStore((state) => state.save);
  const today = localISODate();
  const [category, setCategory] = useState<DailyExpenseCategory>('cleaning');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const lines = book.daily.filter((line) => line.day === day);
  const total = roundMoney(lines.reduce((sum, line) => sum + line.amount, 0));
  const future = day > today;

  const add = async () => {
    const value = parseFloat(amount.replace(',', '.'));
    if (!value || value <= 0) {
      setError(isAr ? 'اكتب المبلغ بالدينار.' : 'Entrez le montant en TND.');
      return;
    }
    if (future) {
      setError(isAr ? 'ما تنجمش تزيد مصروف ليوم ما جاش.' : 'Pas de dépense pour un jour futur.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await save({
        ...book,
        daily: [...book.daily, {
          id: `d-${Date.now()}`,
          day,
          category,
          label: categoryLabel(category, isAr),
          amount: roundMoney(value),
          ...(note.trim() ? { note: note.trim() } : {}),
        }],
      });
      setAmount('');
      setNote('');
    } catch {
      setError(isAr ? 'ما تسجّلش. عاود.' : "Non enregistré. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  const remove = (id: string) => {
    if (!confirm(isAr ? 'تفسخ المصروف هذا؟' : 'Supprimer cette dépense ?')) return;
    void save({ ...book, daily: book.daily.filter((item) => item.id !== id) });
  };

  const field = 'bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500';

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white">{title || (isAr ? 'مصروف اليوم' : 'Dépenses du jour')}</h3>
        <span className="font-mono text-sm font-black text-rose-300">{total} {isAr ? 'د.ت' : 'TND'}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {onDayChange && (
          <input type="date" max={today} value={day} onChange={(e) => e.target.value && onDayChange(e.target.value)} className={`${field} font-mono col-span-2 sm:col-span-1`} aria-label={isAr ? 'اليوم' : 'Jour'} />
        )}
        <select value={category} onChange={(e) => setCategory(e.target.value as DailyExpenseCategory)} className={field} aria-label={isAr ? 'النوع' : 'Catégorie'}>
          {DAILY_EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{isAr ? c.ar : c.fr}</option>)}
        </select>
        <input type="number" inputMode="decimal" min="0" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)}
          placeholder={isAr ? 'المبلغ (د.ت)' : 'Montant (TND)'} className={`${field} font-mono text-rose-300`} />
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300}
          placeholder={isAr ? 'ملاحظة (اختياري)' : 'Note (facultatif)'} className={`${field} ${onDayChange ? '' : 'sm:col-span-1'}`} />
        <button type="button" onClick={() => { void add(); }} disabled={saving || future}
          className={`rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold px-3 py-2 cursor-pointer flex items-center justify-center gap-1 ${onDayChange ? 'col-span-2 sm:col-span-4' : ''}`}>
          <Plus className="w-3.5 h-3.5" />{isAr ? 'زيد المصروف' : 'Ajouter'}
        </button>
      </div>
      {error && <p className="text-[11px] text-rose-300">{error}</p>}
      {showList && (
        <div className="space-y-1">
          {lines.length === 0 && <p className="text-[11px] text-slate-600">{isAr ? 'ما فماش مصروف في النهار هذا.' : 'Aucune dépense ce jour.'}</p>}
          {lines.map((line) => (
            <div key={line.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs">
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300 shrink-0">{line.category ? categoryLabel(line.category, isAr) : (line.label || categoryLabel('other', isAr))}</span>
              <span className="flex-1 min-w-0 truncate text-slate-400">{line.note || ''}</span>
              <span className="font-mono font-bold text-rose-300 shrink-0">{line.amount}</span>
              <button type="button" onClick={() => remove(line.id)} className="text-slate-500 hover:text-rose-300 cursor-pointer" aria-label={isAr ? 'فسخ' : 'Supprimer'}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
