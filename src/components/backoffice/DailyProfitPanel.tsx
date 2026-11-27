/**
 * Dashboard money of the day: repair profit, daily expenses and net profit,
 * for today and the last 7 or 30 days.
 */
import React, { useMemo, useState } from 'react';
import { TrendingUp, Wallet, Receipt, PiggyBank, Package } from 'lucide-react';
import { Booking, Language } from '../../types';
import { localISODate, shiftISODate } from '../../lib/dates';
import { analyzeMoney, dailyMoney } from '../../lib/expenses';
import { roundMoney } from '../../lib/revenue';
import { useExpensesStore } from '../../store/expensesStore';
import DailyExpenseForm from './DailyExpenseForm';

const DAY_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const DAY_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export default function DailyProfitPanel({ language, tickets }: { language: Language; tickets: Booking[] }) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const [range, setRange] = useState<7 | 30>(7);
  const [showAdd, setShowAdd] = useState(false);
  const today = localISODate();
  const tnd = isAr ? 'د.ت' : 'TND';

  const rows = useMemo(
    () => dailyMoney(tickets, book, shiftISODate(today, -(range - 1)), today),
    [tickets, book, range, today],
  );
  const todayRow = rows[rows.length - 1];
  // Parts cost this month: same source as the month analysis (analyzeMoney).
  const monthParts = useMemo(
    () => analyzeMoney(tickets, book, `${today.slice(0, 8)}01`, today, { rent: false, weekly: false }).parts,
    [tickets, book, today],
  );
  const totals = rows.reduce(
    (acc, row) => ({ parts: acc.parts + row.parts, profit: acc.profit + row.profit, expenses: acc.expenses + row.expenses, net: acc.net + row.net }),
    { parts: 0, profit: 0, expenses: 0, net: 0 },
  );
  const maxAbs = Math.max(1, ...rows.map((row) => Math.max(Math.abs(row.net), row.profit)));

  const cards: { label: string; value: number; tone: string; icon: React.ReactNode; sub?: string }[] = [
    {
      label: isAr ? 'تكلفة القطع اليوم' : 'Coût des pièces (jour)',
      value: todayRow.parts,
      tone: 'text-amber-300',
      icon: <Package className="w-4 h-4 text-amber-400" />,
      sub: isAr ? `هذا الشهر: ${monthParts} د.ت` : `Ce mois : ${monthParts} TND`,
    },
    { label: isAr ? 'ربح التصليح اليوم' : 'Bénéfice réparations', value: todayRow.profit, tone: 'text-emerald-300', icon: <TrendingUp className="w-4 h-4 text-emerald-400" /> },
    { label: isAr ? 'مصروف اليوم' : 'Dépenses du jour', value: -todayRow.expenses, tone: 'text-rose-300', icon: <Receipt className="w-4 h-4 text-rose-400" /> },
    { label: isAr ? 'الربح الصافي اليوم' : 'Bénéfice net du jour', value: todayRow.net, tone: todayRow.net < 0 ? 'text-rose-300' : 'text-blue-300', icon: <PiggyBank className="w-4 h-4 text-blue-400" /> },
  ];

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-blue-400" />
          {isAr ? 'ربح كل نهار' : 'Bénéfice par jour'}
        </h3>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5">
            {([7, 30] as const).map((n) => (
              <button key={n} type="button" onClick={() => setRange(n)} aria-pressed={range === n}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${range === n ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                {isAr ? `${n} يوم` : `${n} j`}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setShowAdd((v) => !v)}
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer hover:bg-rose-500/20">
            {showAdd ? (isAr ? 'سكّر' : 'Fermer') : (isAr ? '+ مصروف اليوم' : '+ Dépense du jour')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-slate-400">{card.label}</p>
              {card.icon}
            </div>
            <p className={`mt-1 font-mono text-2xl font-black ${card.tone}`}>{card.value} <span className="text-xs">{tnd}</span></p>
            {card.sub && <p className="mt-0.5 text-[11px] font-bold text-amber-200/80 font-mono">{card.sub}</p>}
          </div>
        ))}
      </div>
      <p className="text-[10px] text-slate-500">
        {isAr
          ? 'الربح الصافي = (فلوس التصليح المقبوضة − ثمن القطع) − مصروف النهار. الكراء والأجور في «تحليل هذا الشهر».'
          : 'Net = (encaissé − pièces) − dépenses du jour. Loyer et salaires : voir « Analyse de ce mois ».'}
      </p>

      {showAdd && <DailyExpenseForm language={language} day={today} title={isAr ? 'زيد مصروف لليوم' : "Ajouter une dépense aujourd'hui"} />}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-500 text-[10px] uppercase">
              <th className="py-2 text-start font-bold">{isAr ? 'النهار' : 'Jour'}</th>
              <th className="py-2 text-end font-bold">{isAr ? 'تكلفة القطع' : 'Pièces'}</th>
              <th className="py-2 text-end font-bold">{isAr ? 'ربح التصليح' : 'Bénéfice'}</th>
              <th className="py-2 text-end font-bold">{isAr ? 'المصروف' : 'Dépenses'}</th>
              <th className="py-2 text-end font-bold">{isAr ? 'الصافي' : 'Net'}</th>
              <th className="py-2 w-28 hidden sm:table-cell" />
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((row) => {
              const d = new Date(`${row.day}T12:00:00`).getDay();
              const width = Math.round((Math.abs(row.net) / maxAbs) * 100);
              return (
                <tr key={row.day} className={`border-t border-slate-800/70 ${row.day === today ? 'bg-blue-500/5' : ''}`}>
                  <td className="py-1.5 text-slate-300">
                    <span className="font-bold">{isAr ? DAY_AR[d] : DAY_FR[d]}</span>{' '}
                    <span className="font-mono text-slate-500">{row.day.slice(5)}</span>
                  </td>
                  <td className="py-1.5 text-end font-mono text-amber-300">{row.parts}</td>
                  <td className="py-1.5 text-end font-mono text-emerald-300">{row.profit}</td>
                  <td className="py-1.5 text-end font-mono text-rose-300">{row.expenses ? `−${row.expenses}` : '0'}</td>
                  <td className={`py-1.5 text-end font-mono font-black ${row.net < 0 ? 'text-rose-300' : 'text-blue-300'}`}>{row.net}</td>
                  <td className="py-1.5 ps-3 hidden sm:table-cell">
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${row.net < 0 ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${width}%` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-700 font-black">
              <td className="py-2 text-slate-200">{isAr ? `المجموع (${range} يوم)` : `Total (${range} j)`}</td>
              <td className="py-2 text-end font-mono text-amber-300">{roundMoney(totals.parts)}</td>
              <td className="py-2 text-end font-mono text-emerald-300">{roundMoney(totals.profit)}</td>
              <td className="py-2 text-end font-mono text-rose-300">−{roundMoney(totals.expenses)}</td>
              <td className={`py-2 text-end font-mono ${totals.net < 0 ? 'text-rose-300' : 'text-blue-300'}`}>{roundMoney(totals.net)}</td>
              <td className="hidden sm:table-cell" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
