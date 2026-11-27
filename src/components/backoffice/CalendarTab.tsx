/**
 * CalendarTab — appointments calendar (Google-Calendar style), the day journal
 * and worker attendance.
 * Appointments: 09:00–17:00, one client per 30/45-minute slot (set in Settings),
 * drag and drop to reschedule, postpone to the next free slot.
 */
import React, { useState } from 'react';
import { Booking, Language, Technician } from '../../types';
import AppointmentsCalendar from './AppointmentsCalendar';
import AttendanceCalendar from './AttendanceCalendar';
import DayJournal from './DayJournal';

type MaybePromise = Promise<void> | void;

interface CalendarTabProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
  onAddBooking: (b: Booking) => MaybePromise;
  onUpdateBooking: (b: Booking) => MaybePromise;
  onDeleteBooking: (id: string) => MaybePromise;
  archive?: Booking[];
}

export default function CalendarTab({ language, bookings, technicians, onAddBooking, onUpdateBooking, onDeleteBooking, archive = [] }: CalendarTabProps) {
  const isAr = language === 'ar';
  const [page, setPage] = useState<'appointments' | 'journal' | 'attendance'>('appointments');
  const tickets = [...bookings, ...archive.filter((item) => !bookings.some((open) => open.id === item.id))];

  const tabs: { id: typeof page; ar: string; fr: string; on: string }[] = [
    { id: 'appointments', ar: 'المواعيد', fr: 'Rendez-vous', on: 'bg-blue-600 border-blue-500' },
    { id: 'journal', ar: 'يوميات التليفونات', fr: 'Journal', on: 'bg-sky-600 border-sky-500' },
    { id: 'attendance', ar: 'حضور العمال', fr: 'Présence', on: 'bg-emerald-600 border-emerald-500' },
  ];

  return (
    <div className="w-full space-y-5">
      <div className="flex gap-2 flex-wrap">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => setPage(tab.id)} aria-pressed={page === tab.id}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${page === tab.id ? `${tab.on} text-white` : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'}`}>
            {isAr ? tab.ar : tab.fr}
          </button>
        ))}
      </div>
      {page === 'appointments' && (
        <AppointmentsCalendar
          language={language}
          tickets={tickets}
          technicians={technicians}
          onAddBooking={onAddBooking}
          onUpdateBooking={onUpdateBooking}
          onDeleteBooking={onDeleteBooking}
        />
      )}
      {page === 'journal' && <DayJournal language={language} tickets={tickets} onAddBooking={onAddBooking} />}
      {page === 'attendance' && <AttendanceCalendar language={language} />}
    </div>
  );
}
