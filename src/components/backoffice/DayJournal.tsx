/**
 * One day as a diary: the phones of that day, the wages, the daily costs, and the profit.
 */
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Booking, Language } from '../../types';
import { PHONE_BRANDS } from '../../data';
import { eachDate, isSunday, localISODate, mondayOf, nextWorkDay, shiftISODate } from '../../lib/dates';
import { analyzeMoney, isPayable } from '../../lib/expenses';
import { arrivedDay, jobProfit, jobSale, realizedDay } from '../../lib/revenue';
import { generateTrackingId } from '../../store/bookingsStore';
import { useExpensesStore } from '../../store/expensesStore';
import { useScheduleStore } from '../../store/scheduleStore';
import { checkPlacement, freeSlots, nextFreeSlot, occupiedFrom, parseSlot } from '../../lib/schedule';
import DailyExpenseForm from './DailyExpenseForm';

const DAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

function dayName(iso: string, isAr: boolean): string {
  const index = new Date(`${iso}T12:00:00`).getDay();
  return isAr ? DAY_AR[index] : DAY_FR[index];
}

export default function DayJournal({
  language, tickets, onAddBooking,
}: {
  language: Language;
  tickets: Booking[];
  onAddBooking: (booking: Booking) => Promise<void> | void;
}) {
  const isAr = language === 'ar';
  const book = useExpensesStore((state) => state.book);
  const save = useExpensesStore((state) => state.save);
  const today = localISODate();
  const [day, setDay] = useState(today);
  const [apptDate, setApptDate] = useState(() => nextWorkDay(shiftISODate(localISODate(), 7)));
  const [apptName, setApptName] = useState('');
  const [apptPhone, setApptPhone] = useState('');
  const [apptBrand, setApptBrand] = useState('Apple');
  const [apptModel, setApptModel] = useState('');
  const [apptSlot, setApptSlot] = useState('');
  const slotMinutes = useScheduleStore((state) => state.slotMinutes);
  const [apptError, setApptError] = useState('');
  const [apptSaving, setApptSaving] = useState(false);

  const week = eachDate(mondayOf(day), shiftISODate(mondayOf(day), 6));
  const closed = day > today;
  const off = isSunday(day);
  const money = useMemo(
    () => analyzeMoney(tickets, book, day, day, { rent: false, weekly: false }),
    [tickets, book, day],
  );
  const phones = useMemo(
    () => tickets
      .filter((ticket) => ticket.status !== 'cancelled' && arrivedDay(ticket) === day)
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
    [tickets, day],
  );
  const partLines = useMemo(
    () => tickets
      .filter((ticket) => realizedDay(ticket) === day && (ticket.partCost || 0) > 0)
      .sort((a, b) => (b.partCost || 0) - (a.partCost || 0)),
    [tickets, day],
  );
  const wageOf = (iso: string) => (
    iso > today || isSunday(iso)
      ? 0
      : book.workers.reduce((sum, worker) => sum + (isPayable(book, worker.id, iso) ? worker.dailyWage : 0), 0)
  );
  const weekPay = week.reduce((sum, item) => sum + wageOf(item), 0);

  const occupied = useMemo(() => occupiedFrom(tickets.filter((ticket) => !ticket.externalId)), [tickets]);
  const apptChoices = useMemo(() => freeSlots(apptDate, slotMinutes, occupied), [apptDate, slotMinutes, occupied]);
  // Keep a valid slot selected: the first free one of the chosen day.
  const chosenSlot = apptChoices.some((slot) => slot.id === apptSlot) ? apptSlot : (apptChoices[0]?.id || '');
  const jumpToNextFree = () => {
    const next = nextFreeSlot(apptDate, slotMinutes, occupied);
    if (next) { setApptDate(next.date); setApptSlot(next.slot.id); }
  };

  const bookAppointment = async () => {
    if (apptSaving) return;
    const name = apptName.trim();
    const phone = apptPhone.trim();
    if (name.length < 2 || !phone) {
      setApptError(isAr ? 'الاسم والهاتف لازمهم.' : 'Le nom et le téléphone sont requis.');
      return;
    }
    if (!apptDate || apptDate < today) {
      setApptError(isAr ? 'الموعد يكون اليوم أو من بعد.' : 'Le rendez-vous est aujourd\'hui ou plus tard.');
      return;
    }
    if (isSunday(apptDate)) {
      setApptError(isAr ? 'الأحد راحة. اختار يوم آخر.' : 'Dimanche chômé. Choisissez un autre jour.');
      return;
    }
    const range = parseSlot(chosenSlot);
    if (!range || checkPlacement(apptDate, range.start, range.end - range.start, occupied)) {
      setApptError(isAr ? 'ما فماش وقت فارغ في النهار هذا. اختار نهار آخر.' : 'Aucun créneau libre ce jour.');
      return;
    }
    const now = new Date().toISOString();
    const booking: Booking = {
      id: generateTrackingId(),
      customerName: name,
      customerPhone: phone.startsWith('+') ? phone : `+216 ${phone}`,
      governorate: 'gabes',
      city: isAr ? 'قابس' : 'Gabès',
      phoneBrand: apptBrand,
      phoneModel: apptModel.trim() || (isAr ? 'موعد' : 'Rendez-vous'),
      issueType: 'other',
      description: isAr ? 'موعد محجوز' : 'Rendez-vous réservé',
      preferredDate: apptDate,
      preferredTimeSlot: chosenSlot,
      estimatedPrice: 0,
      actualPrice: 0,
      status: 'pending',
      createdAt: now,
      statusLogs: [{ status: 'pending', timestamp: now, note: isAr ? `موعد ${apptDate} ${chosenSlot}` : `RDV ${apptDate} ${chosenSlot}` }],
    };
    setApptSaving(true);
    setApptError('');
    try {
      await onAddBooking(booking);
      setApptName('');
      setApptPhone('');
      setApptModel('');
      setDay(apptDate);
    } catch {
      setApptError(isAr ? 'ما تسجّلش الموعد. عاود.' : 'Le rendez-vous n\'a pas été enregistré.');
    } finally {
      setApptSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setDay((value) => shiftISODate(value, -1))} className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 cursor-pointer" aria-label={isAr ? 'اليوم السابق' : 'Jour précédent'}>
          {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button type="button" onClick={() => setDay(today)} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-slate-200 cursor-pointer">
          {isAr ? 'اليوم' : "Aujourd'hui"}
        </button>
        <button type="button" onClick={() => setDay((value) => shiftISODate(value, 1))} className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 cursor-pointer" aria-label={isAr ? 'اليوم التالي' : 'Jour suivant'}>
          {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        <p className="font-black text-white">{dayName(day, isAr)} <span className="font-mono text-slate-400">{day}</span></p>
      </div>

      <div className="grid grid-cols-7 gap-1" dir="ltr">
        {week.map((item) => {
          const profit = analyzeMoney(tickets, book, item, item, { rent: false, weekly: false }).net;
          const count = tickets.filter((ticket) => ticket.status !== 'cancelled' && arrivedDay(ticket) === item).length;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setDay(item)}
              className={`rounded-xl border px-1 py-2 text-center cursor-pointer ${item === day ? 'border-sky-500 bg-sky-500/10' : 'border-slate-800 bg-slate-950'} ${isSunday(item) ? 'opacity-70' : ''}`}
            >
              <p className="text-[10px] text-slate-400">{isAr ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'][new Date(`${item}T12:00:00`).getDay()] : item.slice(8)}</p>
              <p className="font-mono text-sm font-black text-white">{Number(item.slice(8))}</p>
              <p className="text-[10px] text-slate-500">{count}</p>
              <p className={`text-[10px] font-mono font-bold ${profit < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{profit}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-[10px] text-slate-500">{isAr ? 'مداخيل اليوم' : 'Encaissé'}</p>
          <p className="font-mono text-xl font-black text-emerald-300">{money.revenue}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-[10px] text-slate-500">{isAr ? 'ثمن القطع المشتراة' : 'Pièces achetées'}</p>
          <p className="font-mono text-xl font-black text-amber-300">{money.parts}</p>
          <p className="text-[10px] text-slate-500">{isAr ? `${partLines.length} قطع، الأكبر أولاً` : `${partLines.length} pièces, les plus chères d'abord`}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-[10px] text-slate-500">{isAr ? 'أجرة هذا اليوم' : 'Paie de ce jour'}</p>
          <p className="font-mono text-xl font-black text-blue-300">{off ? 0 : money.wagesTotal}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-[10px] text-slate-500">{isAr ? 'مصروف اليوم' : 'Frais du jour'}</p>
          <p className="font-mono text-xl font-black text-rose-300">{money.daily}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 lg:col-span-4">
          <p className="text-[10px] text-emerald-200">{isAr ? 'ربح اليوم' : 'Bénéfice du jour'}</p>
          <p className={`font-mono text-3xl font-black ${money.net < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{money.net} <span className="text-base">د.ت</span></p>
          <p className="text-[10px] text-slate-400">
            {isAr
              ? `${money.revenue} − قطع ${money.parts} − أجرة اليوم ${off ? 0 : money.wagesTotal} − مصروف ${money.daily}. الأجر كامل يتجمع على أيام الأسبوع.`
              : `${money.revenue} − pièces ${money.parts} − jour ${off ? 0 : money.wagesTotal} − frais ${money.daily}. La paie se cumule sur les jours de la semaine.`}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-500/30 bg-slate-950 p-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-sm text-white">{isAr ? 'القطع، الأكبر أولاً' : 'Pièces, les plus chères d’abord'}</h3>
          <p className="font-mono font-black text-amber-300">{money.parts} د.ت</p>
        </div>
        {partLines.length === 0 && (
          <p className="text-xs text-slate-500">{isAr ? 'ما فماش ثمن قطعة مكتوب في اليوم هذا.' : 'Aucun prix de pièce ce jour.'}</p>
        )}
        {partLines.map((ticket, index) => (
          <div key={ticket.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-mono text-amber-300">{index + 1}</p>
              <p className="text-sm font-bold text-white truncate">{ticket.customerName}</p>
              <p className="text-xs text-slate-400">{ticket.phoneBrand} {ticket.phoneModel}</p>
              {ticket.description && <p className="text-[11px] text-slate-500">{ticket.description}</p>}
            </div>
            <p className="font-mono font-black text-amber-300 shrink-0">{ticket.partCost} د.ت</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-sm text-white">{isAr ? 'أجرة أيام الأسبوع' : 'Paie des jours de la semaine'}</h3>
          <p className="font-mono font-black text-blue-300">{Math.round(weekPay * 10) / 10} د.ت</p>
        </div>
        <div className="grid grid-cols-7 gap-1" dir="ltr">
          {week.map((item) => (
            <div key={item} className={`rounded-xl px-1 py-2 text-center ${isSunday(item) ? 'bg-slate-900 text-slate-500' : 'bg-slate-900 text-slate-200'}`}>
              <p className="text-[10px]">{isAr ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'][new Date(`${item}T12:00:00`).getDay()] : item.slice(8)}</p>
              <p className="font-mono text-xs font-bold">{isSunday(item) ? (isAr ? 'راحة' : '0') : wageOf(item)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_0.8fr] gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <h3 className="font-bold text-sm text-white">{isAr ? `تليفونات ${dayName(day, isAr)}` : `Téléphones du ${dayName(day, false)}`}</h3>
          {phones.length === 0 && <p className="text-xs text-slate-500 py-6 text-center">{isAr ? 'ما فماش تليفون في الموعد هذا.' : 'Aucun téléphone ce jour.'}</p>}
          {phones.map((phone, index) => (
            <article key={phone.id} className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono text-amber-300">{index + 1} · {phone.repairNumber || phone.id}</p>
                  <p className="font-bold text-white">{phone.customerName}</p>
                  <p className="text-xs text-slate-400">{phone.phoneBrand} {phone.phoneModel}</p>
                  {phone.preferredTimeSlot && <p className="text-[11px] font-mono text-sky-300">{phone.preferredTimeSlot}</p>}
                  {phone.description && <p className="text-[11px] text-slate-500 mt-1">{phone.description}</p>}
                </div>
                <div className="text-end">
                  <p className="font-mono font-bold text-emerald-300">{jobSale(phone)} د.ت</p>
                  <p className="text-[11px] font-mono font-bold text-amber-300">{isAr ? 'قطعة' : 'Pièce'} {phone.partCost || 0}</p>
                  <p className={`text-[11px] font-mono font-bold ${jobProfit(phone) < 0 ? 'text-rose-300' : 'text-blue-300'}`}>{isAr ? 'ربح' : 'Gain'} {jobProfit(phone)}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-sky-500/30 bg-slate-950 p-4 space-y-2">
            <h3 className="font-bold text-sm text-white">{isAr ? 'حجز موعد' : 'Prendre un rendez-vous'}</h3>
            <input value={apptName} onChange={(e) => setApptName(e.target.value)} placeholder={isAr ? 'اسم الحريف' : 'Nom du client'} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500" />
            <input value={apptPhone} onChange={(e) => setApptPhone(e.target.value)} placeholder={isAr ? 'الهاتف' : 'Téléphone'} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500" />
            <div className="grid grid-cols-2 gap-2">
              <select value={apptBrand} onChange={(e) => setApptBrand(e.target.value)} className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500">
                {PHONE_BRANDS.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
              </select>
              <input value={apptModel} onChange={(e) => setApptModel(e.target.value)} placeholder={isAr ? 'الموديل' : 'Modèle'} className="bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500" />
            </div>
            <div className="flex gap-2">
              <input type="date" min={today} value={apptDate} onChange={(e) => setApptDate(e.target.value)} className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500" />
              <button type="button" onClick={() => setApptDate(nextWorkDay(shiftISODate(today, 7)))} className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-2 text-[11px] font-bold text-sky-200 cursor-pointer">
                {isAr ? 'بعد أسبوع' : 'Dans une semaine'}
              </button>
            </div>
            <button type="button" onClick={() => { if (day >= today && !isSunday(day)) setApptDate(day); }} className="text-[11px] font-bold text-slate-400 cursor-pointer text-start">
              {isAr ? 'أو اليوم المفتوح في اليوميات' : 'Ou le jour ouvert dans le journal'}
            </button>
            <div className="flex gap-2">
              <select value={chosenSlot} onChange={(e) => setApptSlot(e.target.value)} disabled={apptChoices.length === 0} className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-50">
                {apptChoices.length === 0 && <option value="">{isAr ? 'ما فماش وقت فارغ' : 'Complet'}</option>}
                {apptChoices.map((slot, index) => (
                  <option key={slot.id} value={slot.id}>{slot.id}{index === 0 ? (isAr ? ' · الأقرب' : ' · le plus tôt') : ''}</option>
                ))}
              </select>
              <button type="button" onClick={jumpToNextFree} className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-2 text-[11px] font-bold text-sky-200 cursor-pointer">
                {isAr ? 'أول وقت فارغ' : '1er libre'}
              </button>
            </div>
            {apptError && <p className="text-[11px] text-rose-300">{apptError}</p>}
            <button type="button" onClick={() => { void bookAppointment(); }} disabled={apptSaving} className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold py-2 cursor-pointer">
              {apptSaving ? (isAr ? 'جارٍ التسجيل…' : 'Enregistrement…') : (isAr ? 'سجّل الموعد' : 'Enregistrer le rendez-vous')}
            </button>
            <p className="text-[10px] text-slate-500">{isAr ? `حريف واحد في كل ${slotMinutes} دقيقة، من 9 لـ 5. الأحد راحة.` : `Un client par ${slotMinutes} min, 9h–17h. Dimanche fermé.`}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2">
            <h3 className="font-bold text-sm text-white">{isAr ? 'الخداما' : 'Employés'}</h3>
            {off ? (
              <p className="text-xs text-slate-400">{isAr ? 'الأحد راحة. ما يخدموش وما يخلّصوش.' : 'Dimanche chômé. Pas de travail, pas de paie.'}</p>
            ) : book.workers.map((worker) => {
              const present = !closed && isPayable(book, worker.id, day);
              return (
                <p key={worker.id} className="flex justify-between text-xs">
                  <span className="text-slate-200 font-bold">{worker.name}</span>
                  <span className={present ? 'text-emerald-300' : 'text-rose-300'}>
                    {closed ? '—' : present ? `${worker.dailyWage} د.ت` : (isAr ? 'غائب' : 'Absent')}
                  </span>
                </p>
              );
            })}
            <p className="text-[10px] text-slate-500 border-t border-slate-800 pt-2">
              {isAr ? `خلاص هذا الأسبوع ${Math.round(weekPay * 10) / 10} د.ت` : `Paie de cette semaine ${Math.round(weekPay * 10) / 10} TND`}
            </p>
          </div>

          <DailyExpenseForm language={language} day={day} />
        </div>
      </div>
    </div>
  );
}
