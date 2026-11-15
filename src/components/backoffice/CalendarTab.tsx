/**
 * CalendarTab — Admin appointment scheduler.
 * Day view of 30-minute slots from 09:00 to 17:00. The admin books a client's
 * visit to fix their phone. A slot accepts at most MAX_PER_SLOT (2) bookings;
 * full slots are disabled so the admin cannot double-book.
 */
import React, { useMemo, useState } from 'react';
import { generateTrackingId } from '../../store/bookingsStore';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar, Plus, ChevronLeft, ChevronRight, X, Clock,
  Save, Phone, AlertTriangle, XCircle, Trash2,
} from 'lucide-react';
import { Booking, Language, Technician } from '../../types';
import { PHONE_BRANDS, REPAIR_ISSUES, TUNISIAN_GOVERNORATES } from '../../data';

interface CalendarTabProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
  onAddBooking: (b: Booking) => void;
  onUpdateBooking: (b: Booking) => void;
  onDeleteBooking: (id: string) => void;
}

const MAX_PER_SLOT = 2;

/** Build 30-minute slots: 09:00-09:30 ... 16:30-17:00 (16 slots). */
function buildSlots(): { id: string; start: string; end: string }[] {
  const slots: { id: string; start: string; end: string }[] = [];
  const pad = (n: number) => String(n).padStart(2, '0');
  for (let h = 9; h < 17; h++) {
    for (const m of [0, 30]) {
      const start = `${pad(h)}:${pad(m)}`;
      const total = h * 60 + m + 30;
      const end = `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
      slots.push({ id: `${start} - ${end}`, start, end });
    }
  }
  return slots;
}

const SLOTS = buildSlots();

const todayISO = () => new Date().toISOString().split('T')[0];

function shiftDate(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const EMPTY_FORM = {
  customerName: '', customerPhone: '', governorate: 'tunis', city: '',
  phoneBrand: 'Apple', phoneModel: '', issueType: 'screen', description: '',
  price: 0, technicianId: '', slot: '',
};

export default function CalendarTab({ language, bookings, technicians, onAddBooking, onUpdateBooking, onDeleteBooking }: CalendarTabProps) {
  const isAr = language === 'ar';
  const [viewDate, setViewDate] = useState<string>(todayISO());
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const issueName = (id: string) => {
    const it = REPAIR_ISSUES.find(i => i.id === id);
    return isAr ? (it?.nameAr || id) : (it?.nameFr || id);
  };

  const dayBookings = useMemo(
    () => bookings.filter(b => b.preferredDate === viewDate && b.status !== 'cancelled'),
    [bookings, viewDate]
  );

  const slotBookings = (slotId: string) => dayBookings.filter(b => b.preferredTimeSlot === slotId);

  const openForm = (slotId: string) => {
    setForm({ ...EMPTY_FORM, slot: slotId });
    setError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.customerPhone.trim()) {
      setError(isAr ? 'الاسم والهاتف لازمهم.' : 'Le nom et le téléphone sont requis.');
      return;
    }
    if (slotBookings(form.slot).length >= MAX_PER_SLOT) {
      setError(isAr ? 'هذا الموعد مليان (قصب 2).' : 'Ce créneau est complet (max 2).');
      return;
    }
    const now = new Date().toISOString();
    const id = generateTrackingId();
    const booking: Booking = {
      id,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.startsWith('+') ? form.customerPhone.trim() : `+216 ${form.customerPhone.trim()}`,
      governorate: form.governorate,
      city: form.city.trim(),
      phoneBrand: form.phoneBrand,
      phoneModel: form.phoneModel.trim() || 'Modèle standard',
      issueType: form.issueType,
      description: form.description.trim() || (isAr ? 'حجز موعد بالورشة' : 'Rendez-vous atelier'),
      preferredDate: viewDate,
      preferredTimeSlot: form.slot,
      estimatedPrice: form.price,
      actualPrice: form.price,
      status: 'pending',
      createdAt: now,
      ...(form.technicianId ? { technicianId: form.technicianId } : {}),
      statusLogs: [{ status: 'pending', timestamp: now, note: (isAr ? 'موعد: ' : 'RDV ') + form.slot }],
    };
    onAddBooking(booking);
    setShowForm(false);
  };

  const inputCls = 'w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200';
  const labelCls = 'text-slate-400 font-bold';
  const freeSlots  = SLOTS.filter(s => slotBookings(s.id).length === 0).length;
  const busySlots  = SLOTS.filter(s => { const n = slotBookings(s.id).length; return n > 0 && n < MAX_PER_SLOT; }).length;
  const fullSlots  = SLOTS.filter(s => slotBookings(s.id).length >= MAX_PER_SLOT).length;

  return (
    <div className="space-y-6">
      {/* Summary cards – same style as InventoryTab / TechniciansTab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: isAr ? 'مواعيد اليوم' : 'RDV du jour',     value: dayBookings.length, color: 'text-blue-400',    bg: 'bg-blue-500/10 border-blue-500/20' },
          { label: isAr ? 'خانات حرة' : 'Créneaux libres',    value: freeSlots,           color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
          { label: isAr ? 'خانات جزئية' : 'Créneaux partiels', value: busySlots,           color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20' },
          { label: isAr ? 'خانات ممتلئة' : 'Créneaux pleins',  value: fullSlots,           color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20' },
        ].map((s, i) => (
          <div key={i} className={`rounded-2xl p-4 border ${s.bg} bg-slate-950`}>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-black mt-1 font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Date toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setViewDate(d => shiftDate(d, -1))}
          className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 cursor-pointer">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <input type="date" value={viewDate} onChange={e => setViewDate(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300 font-mono" />
        <button onClick={() => setViewDate(d => shiftDate(d, 1))}
          className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 cursor-pointer">
          <ChevronRight className="w-4 h-4" />
        </button>
        <button onClick={() => setViewDate(todayISO())}
          className="bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition flex items-center gap-1.5">
          <Calendar className="w-4 h-4" />{isAr ? 'اليوم' : "Aujourd'hui"}
        </button>
      </div>

      {/* Slots grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {SLOTS.map(slot => {
          const booked = slotBookings(slot.id);
          const full   = booked.length >= MAX_PER_SLOT;
          return (
            <div key={slot.id}
              className={`bg-slate-950 rounded-2xl p-4 border ${full ? 'border-red-500/20' : booked.length ? 'border-amber-500/20' : 'border-slate-800 hover:border-slate-700'} transition-all`}>
              <div className="flex items-center justify-between mb-3">
                <span className="flex items-center gap-2 text-sm font-black text-white font-mono">
                  <Clock className="w-4 h-4 text-blue-400" />{slot.id}
                </span>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                  full ? 'bg-red-500/20 text-red-400' : booked.length ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {full ? (isAr ? 'ممتلئ' : 'Complet') : booked.length ? `${booked.length}/${MAX_PER_SLOT}` : (isAr ? 'حر' : 'Libre')}
                </span>
              </div>
              {booked.map(b => (
                <div key={b.id} onClick={() => setSelectedBooking(b)}
                  className="bg-slate-900 rounded-xl px-3 py-2 border border-slate-800 mb-1.5 last:mb-0 cursor-pointer hover:border-blue-500/40 transition">
                  <p className="text-[11px] font-bold text-slate-100">{b.customerName}</p>
                  <p className="text-[10px] text-slate-500">{b.phoneBrand} {b.phoneModel} · {issueName(b.issueType)}</p>
                </div>
              ))}
              <button onClick={() => openForm(slot.id)} disabled={full}
                className={`mt-3 w-full text-[11px] font-bold py-2 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 ${
                  full ? 'bg-slate-900 text-slate-600 cursor-not-allowed border border-slate-800' : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}>
                {full
                  ? (isAr ? 'ممتلئ' : 'Complet')
                  : <><Plus className="w-3.5 h-3.5" />{isAr ? 'حجز موعد' : 'Réserver'}</>}
              </button>
            </div>
          );
        })}
      </div>

      {/* Add visit modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 rounded-3xl p-6 max-w-lg w-full border border-slate-800 shadow-2xl overflow-y-auto max-h-[90vh]"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
                <h3 className="font-extrabold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-blue-400" />
                  {isAr ? 'حجز موعد' : 'Nouveau RDV'}
                  <span className="text-slate-500 font-mono text-xs">{viewDate} · {form.slot}</span>
                </h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              {error && (
                <div className="bg-red-950/50 text-red-400 p-3 rounded-xl border border-red-900 flex items-center gap-2 text-xs mb-4">
                  <AlertTriangle className="w-4 h-4 shrink-0" /><span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 col-span-2">
                    <label className={labelCls}>{isAr ? 'اسم الحريف:' : 'Nom du client :'}</label>
                    <input required value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'الهاتف:' : 'Téléphone :'}</label>
                    <div className="relative">
                      <Phone className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
                      <input required value={form.customerPhone} onChange={e => setForm(f => ({ ...f, customerPhone: e.target.value }))} placeholder="12 345 678" className={`${inputCls} pl-8 font-mono`} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'الماركة:' : 'Marque :'}</label>
                    <select value={form.phoneBrand} onChange={e => setForm(f => ({ ...f, phoneBrand: e.target.value }))} className={inputCls}>
                      {[...PHONE_BRANDS, 'Other'].map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'الموديل:' : 'Modèle :'}</label>
                    <input value={form.phoneModel} onChange={e => setForm(f => ({ ...f, phoneModel: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'العطبة:' : 'Panne :'}</label>
                    <select value={form.issueType} onChange={e => setForm(f => ({ ...f, issueType: e.target.value }))} className={inputCls}>
                      {REPAIR_ISSUES.map(i => <option key={i.id} value={i.id}>{isAr ? i.nameAr : i.nameFr}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'الثمن (د.ت):' : 'Prix estimé (TND) :'}</label>
                    <input type="number" min="0" value={form.price} onChange={e => setForm(f => ({ ...f, price: parseFloat(e.target.value) || 0 }))} className={`${inputCls} font-mono`} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'التقني (اختياري):' : 'Technicien (optionnel) :'}</label>
                    <select value={form.technicianId} onChange={e => setForm(f => ({ ...f, technicianId: e.target.value }))} className={inputCls}>
                      <option value="">{isAr ? 'بدون' : 'Aucun'}</option>
                      {technicians.map(t => <option key={t.id} value={t.id}>{isAr ? t.name : (t.nameFr || t.name)}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'الولاية:' : 'Gouvernorat :'}</label>
                    <select value={form.governorate} onChange={e => setForm(f => ({ ...f, governorate: e.target.value }))} className={inputCls}>
                      {TUNISIAN_GOVERNORATES.map(g => <option key={g.id} value={g.id}>{isAr ? g.nameAr : g.nameFr}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>{isAr ? 'المدينة:' : 'Ville :'}</label>
                    <input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className={labelCls}>{isAr ? 'ملاحظة:' : 'Note :'}</label>
                    <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className={inputCls} />
                  </div>
                </div>

                <div className="flex gap-2 pt-2 justify-end">
                  <button type="button" onClick={() => setShowForm(false)} className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition">{isAr ? 'إلغاء' : 'Annuler'}</button>
                  <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition flex items-center gap-1.5 shadow-lg shadow-blue-600/20">
                    <Save className="w-4 h-4" />{isAr ? 'تأكيد الموعد' : 'Confirmer le RDV'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Booking detail modal */}
      <AnimatePresence>
        {selectedBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setSelectedBooking(null)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-slate-950 rounded-3xl p-6 max-w-sm w-full border border-slate-800 shadow-2xl"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-extrabold text-white text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-400" />
                  {selectedBooking.preferredTimeSlot}
                </h3>
                <button onClick={() => setSelectedBooking(null)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-slate-500">{isAr ? 'الحريف' : 'Client'}</span><span className="font-bold text-white">{selectedBooking.customerName}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{isAr ? 'الهاتف' : 'Téléphone'}</span><span className="text-slate-200 font-mono">{selectedBooking.customerPhone}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{isAr ? 'الهاتف' : 'Appareil'}</span><span className="text-slate-200">{selectedBooking.phoneBrand} {selectedBooking.phoneModel}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{isAr ? 'المشكلة' : 'Problème'}</span><span className="text-slate-200">{issueName(selectedBooking.issueType)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{isAr ? 'الحالة' : 'Statut'}</span><span className="font-bold text-blue-300 capitalize">{selectedBooking.status}</span></div>
              </div>
              <div className="flex gap-2 mt-5">
                <button
                  onClick={() => {
                    onUpdateBooking({ ...selectedBooking, status: 'cancelled' as any, statusLogs: [...(selectedBooking.statusLogs || []), { status: 'cancelled' as any, timestamp: new Date().toISOString(), note: isAr ? 'ملغي من الروزنامة' : 'Annulé depuis calendrier' }] });
                    setSelectedBooking(null);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-amber-600/20 border border-amber-500/30 text-amber-300 font-bold py-2.5 rounded-xl cursor-pointer hover:bg-amber-600/30 transition text-xs">
                  <XCircle className="w-4 h-4" />{isAr ? 'إلغاء الموعد' : 'Annuler'}
                </button>
                <button
                  onClick={() => { if (confirm(isAr ? 'حذف هذا الموعد نهائياً؟' : 'Supprimer ce RDV ?')) { onDeleteBooking(selectedBooking.id); setSelectedBooking(null); } }}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-red-600/20 border border-red-500/30 text-red-300 font-bold py-2.5 rounded-xl cursor-pointer hover:bg-red-600/30 transition text-xs">
                  <Trash2 className="w-4 h-4" />{isAr ? 'حذف' : 'Supprimer'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
