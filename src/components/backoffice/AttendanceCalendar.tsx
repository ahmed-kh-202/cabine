/**
 * Month calendar of who came to work. A day stays paid until it is marked absent.
 */
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Language } from '../../types';
import { daysInMonth, eachDate, isSunday, localISODate, mondayOf, shiftISODate } from '../../lib/dates';
import { absenceKey, isAbsent, isPayable } from '../../lib/expenses';
import { useExpensesStore } from '../../store/expensesStore';

const HEADS_AR = ['إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت', 'أحد'];
const HEADS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1, 12);
  return localISODate(d).slice(0, 7);
}

export default function AttendanceCalendar({ language }: { language: Language }) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const save = useExpensesStore((state) => state.save);
  const today = localISODate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const cells = useMemo(() => {
    const first = `${month}-01`;
    const last = `${month}-${String(daysInMonth(first)).padStart(2, '0')}`;
    return eachDate(mondayOf(first), shiftISODate(mondayOf(last), 6));
  }, [month]);

  const monthDays = cells.filter((day) => day.startsWith(month) && day <= today);
  const counts = book.workers.map((worker) => ({
    id: worker.id,
    name: worker.name,
    present: monthDays.filter((day) => isPayable(book, worker.id, day)).length,
    absent: monthDays.filter((day) => !isSunday(day) && isAbsent(book, worker.id, day)).length,
  }));

  const toggle = (workerId: string, day: string) => {
    if (day > today || isSunday(day)) return;
    const key = absenceKey(workerId, day);
    const absent = isAbsent(book, workerId, day)
      ? book.absent.filter((item) => item !== key)
      : [...book.absent, key];
    void save({ ...book, absent });
  };

  const pickMonth = (next: string) => {
    setMonth(next);
    const day = today.startsWith(next) ? today : `${next}-01`;
    setSelected(day);
  };

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-white">{isAr ? 'روزنامة الحضور' : 'Calendrier de présence'}</h3>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => pickMonth(shiftMonth(month, -1))} className="p-2 rounded-xl bg-slate-900 text-slate-300 cursor-pointer" aria-label={isAr ? 'الشهر السابق' : 'Mois précédent'}>
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button type="button" onClick={() => pickMonth(today.slice(0, 7))} className="px-3 py-1.5 rounded-xl bg-slate-900 text-slate-200 text-xs font-bold font-mono cursor-pointer">
            {month}
          </button>
          <button type="button" onClick={() => pickMonth(shiftMonth(month, 1))} className="p-2 rounded-xl bg-slate-900 text-slate-300 cursor-pointer" aria-label={isAr ? 'الشهر التالي' : 'Mois suivant'}>
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-[11px]">
        {counts.map((line) => (
          <p key={line.id} className="text-slate-300">
            <span className="font-bold text-white">{line.name}</span>
            {' '}
            {isAr ? `حضر ${line.present} · غاب ${line.absent}` : `${line.present} présent · ${line.absent} absent`}
          </p>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1" dir="ltr">
        {(isAr ? HEADS_AR : HEADS_FR).map((label) => (
          <p key={label} className="text-center text-[10px] font-bold text-slate-500 py-1">{label}</p>
        ))}
        {cells.map((day) => {
          const inMonth = day.startsWith(month);
          const future = day > today;
          const isToday = day === today;
          const isSelected = day === selected;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelected(day)}
              className={`min-h-16 rounded-xl border px-1 py-1 text-left cursor-pointer ${
                !inMonth ? 'opacity-30' : ''
              } ${isSelected ? 'border-blue-500 bg-blue-500/10' : 'border-slate-800 bg-slate-900'} ${
                isToday ? 'ring-1 ring-amber-400' : ''
              }`}
            >
              <span className={`block text-[11px] font-mono font-bold ${isToday ? 'text-amber-300' : 'text-slate-300'}`}>
                {Number(day.slice(8))}
              </span>
              {inMonth && !future && isSunday(day) && (
                <span className="mt-0.5 block truncate rounded bg-slate-800 px-1 text-[9px] font-bold text-slate-400">
                  {isAr ? 'راحة' : 'Repos'}
                </span>
              )}
              {inMonth && !future && !isSunday(day) && book.workers.map((worker) => {
                const absent = isAbsent(book, worker.id, day);
                return (
                  <span
                    key={worker.id}
                    className={`mt-0.5 block truncate rounded px-1 text-[9px] font-bold ${
                      absent ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {worker.name}
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2">
        <p className="text-xs font-mono text-slate-400">{selected}</p>
        {selected > today ? (
          <p className="text-xs text-slate-500">{isAr ? 'هذا اليوم لم يأتِ بعد.' : 'Ce jour n’est pas encore arrivé.'}</p>
        ) : isSunday(selected) ? (
          <p className="text-xs text-slate-300">{isAr ? 'الأحد راحة. الخداما يخدمو من الإثنين للسبت، والخلاص بالأسبوع.' : 'Dimanche chômé. Le travail va de lundi à samedi, payé à la semaine.'}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {book.workers.map((worker) => {
              const absent = isAbsent(book, worker.id, selected);
              return (
                <button
                  key={worker.id}
                  type="button"
                  onClick={() => toggle(worker.id, selected)}
                  className={`rounded-xl px-3 py-3 text-sm font-bold cursor-pointer ${
                    absent ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {worker.name} · {absent ? (isAr ? 'غائب' : 'Absent') : (isAr ? 'حاضر' : 'Présent')}
                </button>
              );
            })}
          </div>
        )}
        <p className="text-[10px] text-slate-500">
          {isAr
            ? 'الإثنين للسبت يوم عمل. الأحد راحة وما يُخلَّص. الغياب ينقص أجرة ذلك اليوم، والخلاص يجتمع على الأسبوع.'
            : 'Lundi à samedi. Dimanche n’est pas payé. Une absence retire ce jour, et la paie se fait à la semaine.'}
        </p>
      </div>
    </div>
  );
}
