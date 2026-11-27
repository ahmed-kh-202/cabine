/**
 * AppointmentsCalendar — a Google-Calendar-like agenda for workshop appointments.
 *
 * - Day and week views on a 09:00–17:00 time grid, "Today", previous / next,
 *   and a red line at the current time.
 * - One client per slot. Slot length (30 / 45 min) comes from Settings.
 * - Click a free slot to book it; "New appointment" takes the first free slot.
 * - Drag an appointment to another time or day (desktop), or use
 *   "Postpone" (next free slot) / "Edit" (any free slot) — works on phones too.
 * - Drops on a taken slot, a past slot, Sunday or outside 9–17 are refused.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock, Edit3, FastForward,
  MessageCircle, Phone, Plus, Save, Trash2, Undo2, X, XCircle,
} from 'lucide-react';
import { Booking, Language, RepairStatus, Technician } from '../../types';
import { PHONE_BRANDS, REPAIR_ISSUES } from '../../data';
import { localISODate, mondayOf, shiftISODate } from '../../lib/dates';
import {
  PlaceProblem, Slot, WORK_END_MIN, WORK_START_MIN, checkPlacement, daySlots, freeSlots,
  isClosedDay, isPastSlot, minutesNow, nextFreeSlot, occupiedFrom, parseSlot, toHHMM,
} from '../../lib/schedule';
import { generateTrackingId } from '../../store/bookingsStore';
import { useScheduleStore } from '../../store/scheduleStore';

type MaybePromise = Promise<void> | void;

interface Props {
  language: Language;
  /** Open + closed tickets. Only website/staff appointments with a real time are shown. */
  tickets: Booking[];
  technicians: Technician[];
  onAddBooking: (b: Booking) => MaybePromise;
  onUpdateBooking: (b: Booking) => MaybePromise;
  onDeleteBooking: (id: string) => MaybePromise;
}

const PX_PER_MIN = 1.4;
const GRID_HEIGHT = (WORK_END_MIN - WORK_START_MIN) * PX_PER_MIN;
const DAY_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const STATUS_STYLE: Record<RepairStatus, string> = {
  pending: 'bg-blue-600/90 border-blue-300/60 text-white',
  diagnosing: 'bg-indigo-600/90 border-indigo-300/60 text-white',
  repairing: 'bg-purple-600/90 border-purple-300/60 text-white',
  ready: 'bg-emerald-600/90 border-emerald-300/60 text-white',
  delivered: 'bg-slate-700/90 border-slate-500/60 text-slate-200',
  cancelled: 'bg-slate-800 border-slate-700 text-slate-400 line-through',
};

const STATUS_LABEL: Record<RepairStatus, { ar: string; fr: string }> = {
  pending: { ar: 'محجوز', fr: 'Réservé' },
  diagnosing: { ar: 'تشخيص', fr: 'Diagnostic' },
  repairing: { ar: 'تصليح', fr: 'Réparation' },
  ready: { ar: 'حاضر', fr: 'Prêt' },
  delivered: { ar: 'تسلّم', fr: 'Livré' },
  cancelled: { ar: 'ملغي', fr: 'Annulé' },
};

const LOCKED: RepairStatus[] = ['delivered', 'cancelled'];

function dayIndex(iso: string): number {
  return new Date(`${iso}T12:00:00`).getDay();
}

function longDate(iso: string, isAr: boolean): string {
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-TN' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(`${iso}T12:00:00`));
  } catch {
    return iso;
  }
}

function shortDate(iso: string, isAr: boolean): string {
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-TN' : 'fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${iso}T12:00:00`));
  } catch {
    return iso.slice(5);
  }
}

function problemText(p: PlaceProblem, isAr: boolean): string {
  switch (p) {
    case 'closed': return isAr ? 'الأحد راحة، ما فماش مواعيد.' : 'Dimanche fermé.';
    case 'hours': return isAr ? 'المواعيد كان من 9:00 لـ 17:00.' : 'Rendez-vous de 9h00 à 17h00 seulement.';
    case 'past': return isAr ? 'الوقت هذا فات.' : 'Ce créneau est passé.';
    case 'taken': return isAr ? 'الوقت هذا فيه حريف. حريف واحد برك في كل وقت.' : 'Créneau déjà pris : un seul client par créneau.';
  }
}

/** Side-by-side lanes for appointments that overlap (older data allowed 2 per window). */
function layoutDay(items: { b: Booking; start: number; end: number }[]) {
  const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
  const out: { b: Booking; start: number; end: number; lane: number; lanes: number }[] = [];
  let group: typeof out = [];
  let groupEnd = -1;
  const flush = () => {
    const lanes = group.reduce((max, item) => Math.max(max, item.lane + 1), 1);
    group.forEach((item) => { item.lanes = lanes; out.push(item); });
    group = [];
  };
  for (const item of sorted) {
    if (group.length && item.start >= groupEnd) { flush(); groupEnd = -1; }
    const laneEnds: number[] = [];
    group.forEach((g) => { laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? -1, g.end); });
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) lane = laneEnds.length;
    group.push({ ...item, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, item.end);
  }
  if (group.length) flush();
  return out;
}

interface FormState {
  mode: 'new' | 'edit';
  original?: Booking;
  date: string;
  slot: string;
  customerName: string;
  customerPhone: string;
  phoneBrand: string;
  phoneModel: string;
  issueType: string;
  price: string;
  technicianId: string;
  description: string;
}

const EMPTY_FORM: Omit<FormState, 'mode' | 'date' | 'slot'> = {
  customerName: '', customerPhone: '', phoneBrand: 'Apple', phoneModel: '', issueType: 'screen',
  price: '', technicianId: '', description: '',
};

export default function AppointmentsCalendar({
  language, tickets, technicians, onAddBooking, onUpdateBooking, onDeleteBooking,
}: Props) {
  const isAr = language === 'ar';
  const slotMinutes = useScheduleStore((state) => state.slotMinutes);
  const [now, setNow] = useState(() => new Date());
  const today = localISODate(now);
  const [view, setView] = useState<'day' | 'week'>(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'));
  const [anchor, setAnchor] = useState(today);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ key: string; ok: boolean } | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err'; undo?: () => void } | null>(null);

  // Keep the red "now" line and the past slots up to date.
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 8000 : 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const appointments = useMemo(() => {
    const seen = new Set<string>();
    return tickets.filter((t) => {
      if (seen.has(t.id) || t.externalId || t.status === 'cancelled' || !parseSlot(t.preferredTimeSlot)) return false;
      seen.add(t.id);
      return true;
    });
  }, [tickets]);
  const occupied = useMemo(() => occupiedFrom(appointments), [appointments]);
  const byId = useMemo(() => new Map(appointments.map((b) => [b.id, b])), [appointments]);

  // Keep the open detail card in sync with live Firestore data.
  useEffect(() => {
    if (selected && byId.has(selected.id) && byId.get(selected.id) !== selected) setSelected(byId.get(selected.id)!);
  }, [byId, selected]);

  const days = view === 'day' ? [anchor] : Array.from({ length: 7 }, (_, i) => shiftISODate(mondayOf(anchor), i));
  const slots = daySlots(slotMinutes);
  const nextFree = useMemo(() => nextFreeSlot(today, slotMinutes, occupied, { now }), [today, slotMinutes, occupied, now]);
  const todayCount = appointments.filter((b) => b.preferredDate === today).length;
  const todayFree = freeSlots(today, slotMinutes, occupied, { now }).length;

  const title = view === 'day'
    ? longDate(anchor, isAr)
    : `${shortDate(days[0], isAr)} – ${shortDate(days[6], isAr)} ${days[6].slice(0, 4)}`;

  const step = (dir: 1 | -1) => setAnchor((d) => shiftISODate(d, dir * (view === 'day' ? 1 : 7)));
  const slotLabel = (date: string, slotId: string) => `${shortDate(date, isAr)} · ${slotId}`;

  // ── Writes ────────────────────────────────────────────────────────────────
  const reschedule = async (b: Booking, date: string, slot: Slot, how: 'drag' | 'postpone' | 'edit') => {
    const problem = checkPlacement(date, slot.start, slot.end - slot.start, occupied, { excludeId: b.id, now: new Date() });
    if (problem) {
      setToast({ text: problemText(problem, isAr), tone: 'err' });
      return false;
    }
    const before = { date: b.preferredDate, slot: b.preferredTimeSlot };
    const moved: Booking = { ...b, preferredDate: date, preferredTimeSlot: slot.id };
    await Promise.resolve(onUpdateBooking(moved));
    const undo = () => {
      const range = parseSlot(before.slot);
      // Undo only when the old time is still free and not past.
      if (range && !checkPlacement(before.date, range.start, range.end - range.start, occupied, { excludeId: b.id, now: new Date() })) {
        void Promise.resolve(onUpdateBooking({ ...moved, preferredDate: before.date, preferredTimeSlot: before.slot }));
        setToast({ text: isAr ? 'رجع لوقتو القديم.' : 'Remis à l’ancien créneau.', tone: 'ok' });
      } else {
        setToast({ text: isAr ? 'الوقت القديم ما عادش فارغ.' : 'L’ancien créneau n’est plus libre.', tone: 'err' });
      }
    };
    const verb = how === 'postpone' ? (isAr ? 'تأجّل' : 'Reporté') : (isAr ? 'تبدّل' : 'Déplacé');
    setToast({ text: `${verb}: ${b.customerName} → ${slotLabel(date, slot.id)}`, tone: 'ok', undo });
    return true;
  };

  const postpone = async (b: Booking) => {
    const range = parseSlot(b.preferredTimeSlot);
    const next = nextFreeSlot(b.preferredDate, slotMinutes, occupied, {
      excludeId: b.id,
      after: range ? { date: b.preferredDate, start: range.start } : undefined,
    });
    if (!next) {
      setToast({ text: isAr ? 'ما لقيناش وقت فارغ في الـ 90 يوم الجايين.' : 'Aucun créneau libre dans les 90 jours.', tone: 'err' });
      return;
    }
    if (await reschedule(b, next.date, next.slot, 'postpone')) setSelected(null);
  };

  const cancel = async (b: Booking) => {
    if (!confirm(isAr ? `تلغي موعد ${b.customerName}؟ الوقت يولّي فارغ.` : `Annuler le RDV de ${b.customerName} ? Le créneau sera libéré.`)) return;
    const stamp = new Date().toISOString();
    await Promise.resolve(onUpdateBooking({
      ...b,
      status: 'cancelled',
      statusLogs: [...(b.statusLogs || []), { status: 'cancelled', timestamp: stamp, note: isAr ? 'ملغي من الروزنامة' : 'Annulé depuis le calendrier' }],
    }));
    setSelected(null);
    setToast({ text: isAr ? 'الموعد تلغى والوقت ولّى فارغ.' : 'RDV annulé, créneau libéré.', tone: 'ok' });
  };

  const remove = async (b: Booking) => {
    if (!confirm(isAr ? 'حذف هذا الموعد نهائياً؟' : 'Supprimer ce RDV définitivement ?')) return;
    await Promise.resolve(onDeleteBooking(b.id));
    setSelected(null);
  };

  // ── Form ──────────────────────────────────────────────────────────────────
  const openNew = (date?: string, slotId?: string) => {
    let d = date;
    let s = slotId;
    if (!d || !s) {
      const next = nextFreeSlot(date || (anchor > today ? anchor : today), slotMinutes, occupied);
      d = next?.date || today;
      s = next?.slot.id || '';
    }
    setForm({ mode: 'new', date: d, slot: s, ...EMPTY_FORM });
    setFormError('');
  };

  const openEdit = (b: Booking) => {
    setForm({
      mode: 'edit', original: b, date: b.preferredDate, slot: b.preferredTimeSlot,
      customerName: b.customerName, customerPhone: b.customerPhone, phoneBrand: b.phoneBrand,
      phoneModel: b.phoneModel, issueType: b.issueType, price: b.estimatedPrice ? String(b.estimatedPrice) : '',
      technicianId: b.technicianId || '', description: b.description || '',
    });
    setFormError('');
    setSelected(null);
  };

  const formChoices = useMemo(() => {
    if (!form) return [] as Slot[];
    const list = freeSlots(form.date, slotMinutes, occupied, { excludeId: form.original?.id, now });
    const orig = form.original;
    if (orig && orig.preferredDate === form.date && !list.some((s) => s.id === orig.preferredTimeSlot)) {
      const r = parseSlot(orig.preferredTimeSlot);
      if (r) return [{ id: orig.preferredTimeSlot, start: r.start, end: r.end }, ...list];
    }
    return list;
  }, [form, slotMinutes, occupied, now]);

  // When the date changes, auto-pick the first free slot of that day.
  const formSlot = form && formChoices.some((s) => s.id === form.slot) ? form.slot : (formChoices[0]?.id || '');

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || saving) return;
    const name = form.customerName.trim();
    const phoneDigits = form.customerPhone.replace(/\D/g, '');
    if (name.length < 2) { setFormError(isAr ? 'اكتب اسم الحريف.' : 'Nom du client requis.'); return; }
    if (phoneDigits.length < 8) { setFormError(isAr ? 'رقم الهاتف لازم 8 أرقام على الأقل.' : 'Téléphone : 8 chiffres minimum.'); return; }
    if (!formSlot) { setFormError(isAr ? 'ما فماش وقت فارغ في النهار هذا. اختار نهار آخر.' : 'Aucun créneau libre ce jour-là.'); return; }
    const range = parseSlot(formSlot)!;
    const unchanged = form.original && form.original.preferredDate === form.date && form.original.preferredTimeSlot === formSlot;
    if (!unchanged) {
      const problem = checkPlacement(form.date, range.start, range.end - range.start, occupied, { excludeId: form.original?.id, now: new Date() });
      if (problem) { setFormError(problemText(problem, isAr)); return; }
    }
    const phone = form.customerPhone.trim().startsWith('+') ? form.customerPhone.trim() : `+216 ${form.customerPhone.trim()}`;
    const price = Math.max(0, parseFloat(form.price) || 0);
    setSaving(true);
    setFormError('');
    try {
      if (form.mode === 'edit' && form.original) {
        const next: Booking = {
          ...form.original,
          customerName: name, customerPhone: phone, phoneBrand: form.phoneBrand,
          phoneModel: form.phoneModel.trim() || form.original.phoneModel, issueType: form.issueType,
          estimatedPrice: price, description: form.description.trim(),
          preferredDate: form.date, preferredTimeSlot: formSlot,
        };
        if (form.technicianId) next.technicianId = form.technicianId; else delete next.technicianId;
        await Promise.resolve(onUpdateBooking(next));
        setToast({ text: isAr ? 'الموعد تبدّل.' : 'RDV modifié.', tone: 'ok' });
      } else {
        const stamp = new Date().toISOString();
        const booking: Booking = {
          id: generateTrackingId(),
          customerName: name,
          customerPhone: phone,
          governorate: 'gabes',
          city: isAr ? 'قابس' : 'Gabès',
          phoneBrand: form.phoneBrand,
          phoneModel: form.phoneModel.trim() || (isAr ? 'موعد' : 'Rendez-vous'),
          issueType: form.issueType,
          description: form.description.trim() || (isAr ? 'حجز موعد بالورشة' : 'Rendez-vous atelier'),
          preferredDate: form.date,
          preferredTimeSlot: formSlot,
          estimatedPrice: price,
          status: 'pending',
          createdAt: stamp,
          ...(form.technicianId ? { technicianId: form.technicianId } : {}),
          statusLogs: [{ status: 'pending', timestamp: stamp, note: (isAr ? 'موعد: ' : 'RDV ') + `${form.date} ${formSlot}` }],
        };
        await Promise.resolve(onAddBooking(booking));
        setAnchor(form.date);
        setToast({ text: `${isAr ? 'تسجّل' : 'Enregistré'}: ${name} → ${slotLabel(form.date, formSlot)}`, tone: 'ok' });
      }
      setForm(null);
    } catch {
      setFormError(isAr ? 'ما تسجّلش. تثبّت من الإنترنت وعاود.' : "Non enregistré. Vérifiez la connexion et réessayez.");
    } finally {
      setSaving(false);
    }
  };

  // ── Drag and drop (desktop) ──────────────────────────────────────────────
  const onDragStart = (e: React.DragEvent, b: Booking) => {
    e.dataTransfer.setData('text/plain', b.id);
    e.dataTransfer.effectAllowed = 'move';
    // Next tick: changing pointer-events during dragstart can cancel the drag.
    window.setTimeout(() => setDragId(b.id), 0);
  };
  const onDragEnd = () => { setDragId(null); setHover(null); };

  const cellDragOver = (e: React.DragEvent, date: string, slot: Slot) => {
    if (!dragId) return;
    const ok = checkPlacement(date, slot.start, slot.end - slot.start, occupied, { excludeId: dragId, now }) === null;
    const key = `${date}|${slot.id}`;
    if (!hover || hover.key !== key || hover.ok !== ok) setHover({ key, ok });
    if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
  };

  const cellDrop = (e: React.DragEvent, date: string, slot: Slot) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setDragId(null);
    setHover(null);
    const b = id ? byId.get(id) : undefined;
    if (!b) return;
    if (b.preferredDate === date && b.preferredTimeSlot === slot.id) return;
    void reschedule(b, date, slot, 'drag');
  };

  // ── Render ────────────────────────────────────────────────────────────────
  const field = 'w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500';
  const nowMin = minutesNow(now);
  const nowTop = (nowMin - WORK_START_MIN) * PX_PER_MIN;
  const showNow = nowMin >= WORK_START_MIN && nowMin <= WORK_END_MIN;
  const cols = `3.5rem repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'مواعيد اليوم' : 'RDV du jour', value: String(todayCount), tone: 'text-blue-300' },
          { label: isAr ? 'أوقات فارغة اليوم' : 'Créneaux libres', value: String(todayFree), tone: 'text-emerald-300' },
          { label: isAr ? 'أقرب وقت فارغ' : 'Prochain libre', value: nextFree ? slotLabel(nextFree.date, nextFree.slot.id.split(' ')[0]) : '—', tone: 'text-amber-300' },
          { label: isAr ? 'مدة الموعد' : 'Durée créneau', value: `${slotMinutes} ${isAr ? 'دق' : 'min'}`, tone: 'text-slate-200' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
            <p className="text-[10px] font-bold text-slate-400">{card.label}</p>
            <p className={`mt-1 font-mono text-lg font-black ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setAnchor(today)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 hover:border-blue-500/50 cursor-pointer">
          {isAr ? 'اليوم' : "Aujourd'hui"}
        </button>
        <div className="flex">
          <button type="button" onClick={() => step(-1)} aria-label={isAr ? 'السابق' : 'Précédent'}
            className="rounded-s-xl border border-slate-800 bg-slate-950 p-2 text-slate-300 hover:text-white cursor-pointer">
            {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => step(1)} aria-label={isAr ? 'التالي' : 'Suivant'}
            className="rounded-e-xl border border-s-0 border-slate-800 bg-slate-950 p-2 text-slate-300 hover:text-white cursor-pointer">
            {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
        <h2 className="text-sm sm:text-base font-black text-white">{title}</h2>
        <input type="date" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)}
          className="rounded-xl border border-slate-800 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label={isAr ? 'اختار تاريخ' : 'Choisir une date'} />
        <div className="ms-auto flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-0.5">
            {(['day', 'week'] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${view === v ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                {v === 'day' ? (isAr ? 'نهار' : 'Jour') : (isAr ? 'جمعة' : 'Semaine')}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => openNew()}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 cursor-pointer">
            <Plus className="h-4 w-4" />{isAr ? 'موعد جديد' : 'Nouveau RDV'}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        {isAr
          ? `من 9:00 لـ 17:00 · حريف واحد في كل ${slotMinutes} دقيقة · اضغط على وقت فارغ باش تحجز · اسحب الموعد باش تبدّل وقتو أو نهارو.`
          : `9h00–17h00 · un client par ${slotMinutes} min · cliquez un créneau libre pour réserver · glissez un RDV pour le déplacer.`}
      </p>

      {/* Calendar grid */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
        <div className={view === 'week' ? 'min-w-[760px]' : ''}>
          {/* Day headers */}
          <div className="grid border-b border-slate-800" style={{ gridTemplateColumns: cols }}>
            <div />
            {days.map((d) => {
              const isToday = d === today;
              const closed = isClosedDay(d);
              const count = appointments.filter((b) => b.preferredDate === d).length;
              return (
                <button key={d} type="button" onClick={() => { setAnchor(d); setView('day'); }}
                  className="flex flex-col items-center gap-0.5 border-s border-slate-800 py-2 cursor-pointer hover:bg-slate-900/60">
                  <span className={`text-[10px] font-bold uppercase ${isToday ? 'text-blue-300' : 'text-slate-400'}`}>
                    {isAr ? DAY_AR[dayIndex(d)] : DAY_FR[dayIndex(d)]}
                  </span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-black ${isToday ? 'bg-blue-600 text-white' : 'text-slate-200'}`}>
                    {Number(d.slice(8))}
                  </span>
                  <span className="text-[9px] text-slate-500">
                    {closed ? (isAr ? 'راحة' : 'Fermé') : count ? `${count} ${isAr ? 'موعد' : 'RDV'}` : ' '}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Time grid */}
          <div className="grid" style={{ gridTemplateColumns: cols }}>
            {/* Hour gutter */}
            <div className="relative" style={{ height: GRID_HEIGHT }}>
              {Array.from({ length: (WORK_END_MIN - WORK_START_MIN) / 60 + 1 }, (_, i) => WORK_START_MIN + i * 60).map((m) => (
                <span key={m} className="absolute end-1.5 -translate-y-1/2 font-mono text-[10px] text-slate-500"
                  style={{ top: Math.min((m - WORK_START_MIN) * PX_PER_MIN, GRID_HEIGHT - 6) + (m === WORK_START_MIN ? 6 : 0) }}>
                  {toHHMM(m)}
                </span>
              ))}
            </div>

            {days.map((d) => {
              const closed = isClosedDay(d);
              const items = layoutDay(
                appointments
                  .filter((b) => b.preferredDate === d)
                  .map((b) => ({ b, ...parseSlot(b.preferredTimeSlot)! }))
                  .filter((x) => x.end > WORK_START_MIN && x.start < WORK_END_MIN),
              );
              return (
                <div key={d} className={`relative border-s border-slate-800 ${closed ? 'bg-slate-900/50' : ''}`} style={{ height: GRID_HEIGHT }}>
                  {/* Hour lines */}
                  {Array.from({ length: (WORK_END_MIN - WORK_START_MIN) / 60 }, (_, i) => (
                    <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-slate-800" style={{ top: i * 60 * PX_PER_MIN }} />
                  ))}
                  {closed ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,rgba(148,163,184,0.06)_8px,rgba(148,163,184,0.06)_16px)]">
                      <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold text-slate-500">{isAr ? 'الأحد راحة' : 'Dimanche fermé'}</span>
                    </div>
                  ) : slots.map((slot) => {
                    const past = isPastSlot(d, slot.start, now);
                    const key = `${d}|${slot.id}`;
                    const over = hover?.key === key ? hover : null;
                    return (
                      <div
                        key={slot.id}
                        role="button"
                        tabIndex={past ? -1 : 0}
                        aria-label={`${d} ${slot.id}`}
                        onClick={() => {
                          if (past) return;
                          if (checkPlacement(d, slot.start, slotMinutes, occupied, { now }) === null) openNew(d, slot.id);
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !past) openNew(d, slot.id); }}
                        onDragOver={(e) => cellDragOver(e, d, slot)}
                        onDragLeave={() => setHover((h) => (h?.key === key ? null : h))}
                        onDrop={(e) => cellDrop(e, d, slot)}
                        className={`group absolute inset-x-0 border-t border-dashed border-slate-800/60 transition-colors ${
                          over ? (over.ok ? 'bg-emerald-500/25 ring-2 ring-inset ring-emerald-400' : 'bg-rose-500/20 ring-2 ring-inset ring-rose-400')
                            : past ? 'bg-slate-900/40 cursor-default'
                              : 'cursor-pointer hover:bg-blue-500/10'
                        }`}
                        style={{ top: (slot.start - WORK_START_MIN) * PX_PER_MIN, height: (slot.end - slot.start) * PX_PER_MIN }}
                      >
                        {!past && !dragId && (
                          <span className="pointer-events-none hidden items-center gap-1 px-1.5 pt-0.5 font-mono text-[10px] font-bold text-blue-300 group-hover:flex">
                            <Plus className="h-3 w-3" />{toHHMM(slot.start)}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Appointment blocks */}
                  {items.map(({ b, start, end, lane, lanes }) => {
                    const top = (Math.max(start, WORK_START_MIN) - WORK_START_MIN) * PX_PER_MIN;
                    const height = Math.max(18, (Math.min(end, WORK_END_MIN) - Math.max(start, WORK_START_MIN)) * PX_PER_MIN - 2);
                    const movable = !LOCKED.includes(b.status);
                    const tech = technicians.find((t) => t.id === b.technicianId);
                    const width = 100 / lanes;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        draggable={movable}
                        onDragStart={(e) => onDragStart(e, b)}
                        onDragEnd={onDragEnd}
                        onClick={() => setSelected(b)}
                        title={`${b.preferredTimeSlot} · ${b.customerName}`}
                        className={`absolute z-10 overflow-hidden rounded-lg border px-1.5 py-1 text-start shadow-md transition ${STATUS_STYLE[b.status]} ${
                          movable ? 'cursor-grab active:cursor-grabbing hover:brightness-110' : 'cursor-pointer opacity-80'
                        } ${dragId === b.id ? 'opacity-40' : ''} ${dragId && dragId !== b.id ? 'pointer-events-none' : ''}`}
                        style={{
                          top: top + 1,
                          height,
                          insetInlineStart: `calc(${lane * width}% + 2px)`,
                          width: `calc(${width}% - 4px)`,
                          borderInlineStartWidth: tech?.color ? 4 : undefined,
                          borderInlineStartColor: tech?.color || undefined,
                        }}
                      >
                        <p className="truncate font-mono text-[10px] font-bold opacity-90">{b.preferredTimeSlot}</p>
                        <p className="truncate text-[11px] font-black leading-tight">{b.customerName}</p>
                        {height > 44 && <p className="truncate text-[10px] opacity-80">{b.phoneBrand} {b.phoneModel}</p>}
                      </button>
                    );
                  })}

                  {/* Current time */}
                  {d === today && showNow && (
                    <div className="pointer-events-none absolute inset-x-0 z-20" style={{ top: nowTop }}>
                      <div className="relative h-0.5 bg-red-500">
                        <span className="absolute -top-[5px] -start-[5px] h-3 w-3 rounded-full bg-red-500" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            className={`fixed bottom-5 start-1/2 z-[60] flex -translate-x-1/2 rtl:translate-x-1/2 items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl ${
              toast.tone === 'ok' ? 'border-emerald-500/40 bg-slate-900 text-emerald-200' : 'border-rose-500/40 bg-slate-900 text-rose-200'
            }`}
            dir={isAr ? 'rtl' : 'ltr'}
          >
            {toast.tone === 'err' && <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{toast.text}</span>
            {toast.undo && (
              <button type="button" onClick={() => { const u = toast.undo; setToast(null); u?.(); }}
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-blue-300 hover:bg-slate-700 cursor-pointer">
                <Undo2 className="h-3.5 w-3.5" />{isAr ? 'رجّع' : 'Annuler'}
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} className="text-slate-500 hover:text-white cursor-pointer" aria-label="close"><X className="h-4 w-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Appointment details */}
      <AnimatePresence>
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-blue-300"><Clock className="h-3.5 w-3.5" />{selected.preferredTimeSlot}</p>
                  <p className="text-[11px] text-slate-400">{longDate(selected.preferredDate, isAr)}</p>
                  <h3 className="mt-1 text-lg font-black text-white">{selected.customerName}</h3>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-3"><span className="text-slate-500">{isAr ? 'التليفون' : 'Appareil'}</span><span className="text-slate-200">{selected.phoneBrand} {selected.phoneModel}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">{isAr ? 'العطبة' : 'Panne'}</span><span className="text-slate-200">{(isAr ? REPAIR_ISSUES.find((i) => i.id === selected.issueType)?.nameAr : REPAIR_ISSUES.find((i) => i.id === selected.issueType)?.nameFr) || selected.issueType}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">{isAr ? 'الحالة' : 'Statut'}</span><span className="font-bold text-blue-300">{isAr ? STATUS_LABEL[selected.status].ar : STATUS_LABEL[selected.status].fr}</span></div>
                {selected.estimatedPrice > 0 && <div className="flex justify-between gap-3"><span className="text-slate-500">{isAr ? 'السوم' : 'Prix'}</span><span className="font-mono text-emerald-300">{selected.estimatedPrice} {isAr ? 'د.ت' : 'TND'}</span></div>}
                {selected.description && <p className="rounded-xl bg-slate-900 px-3 py-2 text-slate-400">{selected.description}</p>}
                <div className="flex gap-2 pt-1">
                  <a href={`tel:${selected.customerPhone.replace(/\s/g, '')}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 py-2 font-mono text-slate-200 hover:border-blue-500/40">
                    <Phone className="h-3.5 w-3.5" />{selected.customerPhone}
                  </a>
                  <a href={`https://wa.me/${selected.customerPhone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-emerald-300" aria-label="WhatsApp">
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
                <button type="button" onClick={() => openEdit(selected)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-600/20 py-2.5 font-bold text-blue-200 hover:bg-blue-600/30 cursor-pointer">
                  <Edit3 className="h-4 w-4" />{isAr ? 'بدّل' : 'Modifier'}
                </button>
                <button type="button" disabled={LOCKED.includes(selected.status)} onClick={() => { void postpone(selected); }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-600/20 py-2.5 font-bold text-amber-200 hover:bg-amber-600/30 disabled:opacity-40 cursor-pointer">
                  <FastForward className="h-4 w-4" />{isAr ? 'أجّل للوقت الفارغ الجاي' : 'Reporter au prochain libre'}
                </button>
                <button type="button" onClick={() => { void cancel(selected); }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-600/10 py-2.5 font-bold text-orange-200 hover:bg-orange-600/20 cursor-pointer">
                  <XCircle className="h-4 w-4" />{isAr ? 'إلغاء الموعد' : 'Annuler le RDV'}
                </button>
                <button type="button" onClick={() => { void remove(selected); }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-600/10 py-2.5 font-bold text-red-300 hover:bg-red-600/20 cursor-pointer">
                  <Trash2 className="h-4 w-4" />{isAr ? 'حذف' : 'Supprimer'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New / edit form */}
      <AnimatePresence>
        {form && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-800 bg-slate-950 p-6 shadow-2xl"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="flex items-center gap-2 font-extrabold text-white">
                  <CalendarDays className="h-5 w-5 text-blue-400" />
                  {form.mode === 'new' ? (isAr ? 'موعد جديد' : 'Nouveau RDV') : (isAr ? 'بدّل الموعد' : 'Modifier le RDV')}
                </h3>
                <button type="button" onClick={() => setForm(null)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
              </div>

              {formError && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-900 bg-red-950/50 p-3 text-xs text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" /><span>{formError}</span>
                </div>
              )}

              <form onSubmit={submitForm} className="space-y-3 text-xs">
                {/* When */}
                <div className="space-y-2 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="flex-1 space-y-1">
                      <span className="font-bold text-slate-400">{isAr ? 'النهار' : 'Jour'}</span>
                      <input type="date" min={today} value={form.date} onChange={(e) => e.target.value && setForm({ ...form, date: e.target.value })} className={`${field} font-mono`} />
                    </label>
                    <button type="button" onClick={() => {
                      const next = nextFreeSlot(today, slotMinutes, occupied, { excludeId: form.original?.id });
                      if (next) setForm({ ...form, date: next.date, slot: next.slot.id });
                    }} className="rounded-xl border border-blue-500/40 bg-blue-500/10 px-3 py-2 font-bold text-blue-200 cursor-pointer">
                      {isAr ? 'أول وقت فارغ' : '1er créneau libre'}
                    </button>
                  </div>
                  {formChoices.length === 0 ? (
                    <p className="text-amber-300">{isClosedDay(form.date) ? (isAr ? 'الأحد راحة.' : 'Dimanche fermé.') : (isAr ? 'ما فماش وقت فارغ في النهار هذا.' : 'Aucun créneau libre ce jour-là.')}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                      {formChoices.map((slot, i) => (
                        <button key={slot.id} type="button" onClick={() => setForm({ ...form, slot: slot.id })} aria-pressed={formSlot === slot.id}
                          className={`rounded-lg border px-1 py-1.5 font-mono text-[11px] font-bold cursor-pointer ${
                            formSlot === slot.id ? 'border-blue-400 bg-blue-600 text-white' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-blue-500/40'
                          }`}>
                          {slot.id.split(' ')[0]}
                          {i === 0 && formSlot !== slot.id && <span className="block text-[8px] font-sans text-emerald-300">{isAr ? 'الأقرب' : 'le + tôt'}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="col-span-2 space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'اسم الحريف' : 'Nom du client'}</span>
                    <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className={field} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'الهاتف' : 'Téléphone'}</span>
                    <input required inputMode="tel" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} placeholder="12 345 678" className={`${field} font-mono`} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'الماركة' : 'Marque'}</span>
                    <select value={form.phoneBrand} onChange={(e) => setForm({ ...form, phoneBrand: e.target.value })} className={field}>
                      {[...PHONE_BRANDS, 'Other'].map((b) => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'الموديل' : 'Modèle'}</span>
                    <input value={form.phoneModel} onChange={(e) => setForm({ ...form, phoneModel: e.target.value })} className={field} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'العطبة' : 'Panne'}</span>
                    <select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })} className={field}>
                      {REPAIR_ISSUES.map((i) => <option key={i.id} value={i.id}>{isAr ? i.nameAr : i.nameFr}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'السوم (د.ت)' : 'Prix estimé (TND)'}</span>
                    <input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={`${field} font-mono`} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'التقني (اختياري)' : 'Technicien (optionnel)'}</span>
                    <select value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })} className={field}>
                      <option value="">{isAr ? 'بدون' : 'Aucun'}</option>
                      {technicians.map((t) => <option key={t.id} value={t.id}>{isAr ? t.name : (t.nameFr || t.name)}</option>)}
                    </select>
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="font-bold text-slate-400">{isAr ? 'ملاحظة' : 'Note'}</span>
                    <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={field} />
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setForm(null)} className="rounded-xl bg-slate-800 px-4 py-2 font-bold text-slate-300 hover:bg-slate-700 cursor-pointer">{isAr ? 'رجوع' : 'Annuler'}</button>
                  <button type="submit" disabled={saving || !formSlot}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-6 py-2 font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                    <Save className="h-4 w-4" />
                    {saving ? (isAr ? 'جاري التسجيل…' : 'Enregistrement…') : formSlot ? `${isAr ? 'سجّل' : 'Confirmer'} · ${formSlot.split(' ')[0]}` : (isAr ? 'سجّل' : 'Confirmer')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

