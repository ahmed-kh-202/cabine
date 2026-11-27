/**
 * Shop costs and the one analysis that ties them to the repair money.
 * Rent is monthly. Monji and Ayoub are paid only on days they are present.
 * Advertising is entered week by week.
 */
import React, { useMemo, useState } from 'react';
import { Wallet, Plus, Trash2 } from 'lucide-react';
import { Booking, Language } from '../../types';
import { eachDate, localISODate, mondayOf, shiftISODate } from '../../lib/dates';
import { analyzeMoney, categoryLabel, ExpenseBook, isPayable } from '../../lib/expenses';
import { useExpensesStore } from '../../store/expensesStore';
import AttendanceCalendar from './AttendanceCalendar';
import DailyExpenseForm from './DailyExpenseForm';

export function MoneyBreakdown({
  language, tickets, from, to, title,
}: {
  language: Language;
  tickets: Booking[];
  from: string;
  to: string;
  title: string;
}) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const result = useMemo(() => analyzeMoney(tickets, book, from, to), [tickets, book, from, to]);
  const rows: { label: string; value: number; tone: string }[] = [
    { label: isAr ? 'المداخيل' : 'Encaissé', value: result.revenue, tone: 'text-emerald-300' },
    { label: isAr ? 'تكلفة القطع' : 'Pièces', value: -result.parts, tone: 'text-amber-300' },
    { label: isAr ? 'ربح بعد القطع' : 'Après pièces', value: result.afterParts, tone: 'text-blue-300' },
    { label: isAr ? 'إيجار الشهر' : 'Loyer du mois', value: -result.rent, tone: 'text-rose-300' },
    ...result.wages.map((line) => ({
      label: isAr ? `أجرة ${line.name} (${line.days} يوم)` : `Salaire ${line.name} (${line.days} j)`,
      value: -line.amount,
      tone: 'text-rose-300',
    })),
    { label: isAr ? 'إشهار ومصاريف الأسبوع' : 'Pub et frais de la semaine', value: -result.weekly, tone: 'text-rose-300' },
    { label: isAr ? 'مصاريف اليوم (تنظيف وغيره)' : 'Frais du jour', value: -result.daily, tone: 'text-rose-300' },
  ];

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-rose-300" />
          {title}
        </h3>
        <p className={`font-black font-mono text-lg ${result.net < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
          {result.net} د.ت
        </p>
      </div>
      <p className="text-[10px] text-slate-500">
        {isAr
          ? 'الصافي = المداخيل − القطع − الإيجار − أجرة الإثنين–السبت − مصاريف الأسبوع − مصاريف اليوم. الأحد راحة.'
          : 'Net = encaissé − pièces − loyer − lundi à samedi − semaine − jour. Dimanche chômé.'}
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        {rows.map((row) => (
          <div key={row.label} className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
            <p className="text-[10px] text-slate-500">{row.label}</p>
            <p className={`font-mono font-bold text-sm ${row.tone}`}>{row.value} د.ت</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ExpensesTab({ language, tickets }: { language: Language; tickets: Booking[] }) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const save = useExpensesStore((state) => state.save);
  const today = localISODate();
  const monthFrom = `${today.slice(0, 8)}01`;
  const [weekOffset, setWeekOffset] = useState(0);
  const [adLabel, setAdLabel] = useState(isAr ? 'إشهار' : 'Publicité');
  const [adAmount, setAdAmount] = useState('');
  const [expenseDay, setExpenseDay] = useState(today);
  const weekStart = shiftISODate(mondayOf(today), weekOffset * 7);
  const update = (next: ExpenseBook) => { void save(next); };

  const addWeekly = () => {
    const amount = parseFloat(adAmount);
    if (!amount || amount <= 0) return;
    update({
      ...book,
      weekly: [...book.weekly, { id: `w-${Date.now()}`, weekStart, label: adLabel.trim() || (isAr ? 'إشهار' : 'Publicité'), amount }],
    });
    setAdAmount('');
  };

  const workDays = eachDate(weekStart, shiftISODate(weekStart, 5)).filter((day) => day <= today);
  const weekPay = book.workers.map((worker) => {
    const days = workDays.filter((day) => isPayable(book, worker.id, day)).length;
    return { id: worker.id, name: worker.name, days, amount: Math.round(days * worker.dailyWage * 10) / 10 };
  });

  return (
    <div className="w-full space-y-5">
      <MoneyBreakdown
        language={language}
        tickets={tickets}
        from={monthFrom}
        to={today}
        title={isAr ? 'تحليل هذا الشهر' : 'Analyse de ce mois'}
      />

      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-4">
        <h3 className="font-bold text-sm text-white">{isAr ? 'مصاريف ثابتة' : 'Charges fixes'}</h3>
        <label className="block text-[11px] text-slate-400 font-bold">
          {isAr ? 'إيجار الشهر كاملاً (د.ت)' : 'Loyer du mois, en entier (TND)'}
          <input
            type="number" min="0" step="1"
            defaultValue={book.rentMonthly}
            key={book.rentMonthly}
            onBlur={(e) => update({ ...book, rentMonthly: Math.max(0, parseFloat(e.target.value) || 0) })}
            className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {book.workers.map((worker) => (
            <label key={worker.id} className="block text-[11px] text-slate-400 font-bold">
              {isAr ? `أجرة ${worker.name} في اليوم` : `Jour de ${worker.name}`}
              <input
                type="number" min="0" step="0.5"
                defaultValue={worker.dailyWage}
                key={`${worker.id}-${worker.dailyWage}`}
                onBlur={(e) => update({
                  ...book,
                  workers: book.workers.map((item) => item.id === worker.id
                    ? { ...item, dailyWage: Math.max(0, parseFloat(e.target.value) || 0) }
                    : item),
                })}
                className="mt-1 w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono text-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
          ))}
        </div>
        <p className="text-[10px] text-slate-500">
          {isAr
            ? 'يخدمو من الإثنين للسبت. الأحد راحة وما يُخلَّص. الغياب ينقص اليوم، والخلاص يتجمّع على الأسبوع.'
            : 'Ils travaillent du lundi au samedi. Dimanche n’est pas payé. L’absence retire le jour, la paie se fait à la semaine.'}
        </p>
      </div>

      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-3">
        <h3 className="font-bold text-sm text-white">{isAr ? `خلاص الأسبوع ${weekStart}` : `Paie de la semaine du ${weekStart}`}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {weekPay.map((line) => (
            <div key={line.id} className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
              <p className="text-[10px] text-slate-500">{line.name} · {line.days} {isAr ? 'يوم' : 'j'}</p>
              <p className="font-mono font-bold text-blue-300">{line.amount} د.ت</p>
            </div>
          ))}
          <div className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
            <p className="text-[10px] text-slate-500">{isAr ? 'مجموع الخلاص' : 'Total à payer'}</p>
            <p className="font-mono font-bold text-white">{Math.round(weekPay.reduce((sum, line) => sum + line.amount, 0) * 10) / 10} د.ت</p>
          </div>
        </div>
      </div>

      <AttendanceCalendar language={language} />

      <DailyExpenseForm
        language={language}
        day={expenseDay}
        onDayChange={setExpenseDay}
        title={isAr ? 'مصاريف يومية (تنظيف، قطعة تكسّرت، حادث…)' : 'Dépenses du jour (nettoyage, pièce cassée, accident…)'}
      />

      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-3">
        <h3 className="font-bold text-sm text-white">{isAr ? 'كل المصاريف اليومية' : 'Toutes les dépenses du jour'}</h3>
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {book.daily.length === 0 && <p className="text-[11px] text-slate-600">{isAr ? 'لا يوجد مصروف يومي بعد.' : 'Aucun frais du jour.'}</p>}
          {[...book.daily].sort((a, b) => b.day.localeCompare(a.day)).map((line) => (
            <div key={line.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs">
              <button type="button" onClick={() => setExpenseDay(line.day)} className="text-slate-500 font-mono cursor-pointer hover:text-blue-300">{line.day}</button>
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300 shrink-0">{line.category ? categoryLabel(line.category, isAr) : line.label}</span>
              <span className="text-slate-400 flex-1 min-w-0 truncate">{line.note || ''}</span>
              <span className="font-mono font-bold text-rose-300">{line.amount} د.ت</span>
              <button type="button" onClick={() => { if (confirm(isAr ? 'تفسخ المصروف هذا؟' : 'Supprimer cette dépense ?')) update({ ...book, daily: book.daily.filter((item) => item.id !== line.id) }); }} className="text-slate-500 hover:text-rose-300 cursor-pointer" aria-label={isAr ? 'فسخ' : 'Supprimer'}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-white">{isAr ? 'مصاريف تتغير كل أسبوع' : 'Frais qui changent chaque semaine'}</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => setWeekOffset((n) => n - 1)} className="px-2 py-1 rounded-lg bg-slate-900 text-slate-300 text-[11px] cursor-pointer">{isAr ? 'أسبوع قبل' : 'Avant'}</button>
            <button type="button" onClick={() => setWeekOffset(0)} className="px-2 py-1 rounded-lg bg-slate-900 text-slate-300 text-[11px] cursor-pointer">{isAr ? 'هذا الأسبوع' : 'Cette semaine'}</button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_auto] gap-2">
          <input
            value={adLabel}
            onChange={(e) => setAdLabel(e.target.value)}
            placeholder={isAr ? 'إشهار' : 'Publicité'}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="number" min="0" step="1" value={adAmount}
            onChange={(e) => setAdAmount(e.target.value)}
            placeholder={isAr ? 'المبلغ' : 'Montant'}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button type="button" onClick={addWeekly} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl px-3 py-2 cursor-pointer flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" />{isAr ? 'إضافة' : 'Ajouter'}
          </button>
        </div>
        <p className="text-[10px] text-slate-500">{isAr ? `تُسجَّل على أسبوع ${weekStart}` : `Enregistré sur la semaine du ${weekStart}`}</p>
        <div className="space-y-1">
          {book.weekly.length === 0 && <p className="text-[11px] text-slate-600">{isAr ? 'لا يوجد إشهار هذا السجل بعد.' : 'Aucune pub enregistrée.'}</p>}
          {[...book.weekly].sort((a, b) => b.weekStart.localeCompare(a.weekStart)).map((line) => (
            <div key={line.id} className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs">
              <span className="text-slate-500 font-mono">{line.weekStart}</span>
              <span className="text-slate-200 flex-1">{line.label}</span>
              <span className="font-mono font-bold text-rose-300">{line.amount} د.ت</span>
              <button type="button" onClick={() => update({ ...book, weekly: book.weekly.filter((item) => item.id !== line.id) })} className="text-slate-500 hover:text-rose-300 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
