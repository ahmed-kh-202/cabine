/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import FrontOffice from './components/FrontOffice';
import BackOffice from './components/BackOffice';
import { Language, RepairStatus } from './types';
import { isShopStatus, RepairListFilter } from './store/shopRepairsStore';
import { Building2, Languages, Smartphone } from 'lucide-react';
import { useBookingsStore } from './store/bookingsStore';
import { useShopRepairsStore } from './store/shopRepairsStore';
import { usePricesStore } from './store/pricesStore';
import { useScheduleStore } from './store/scheduleStore';
import { useAuth } from './contexts/AuthContext';
import { useTheme } from './contexts/ThemeContext';

/** /repairs?status=NEW keeps the workshop status exactly, the same way the live list does. */
function adminEntry(): { view: 'front' | 'admin'; status: RepairListFilter } {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const raw = new URLSearchParams(window.location.search).get('status')?.toUpperCase() || '';
  const admin = path === '/repairs' || path === '/admin';
  if (isShopStatus(raw)) return { view: admin ? 'admin' : 'front', status: raw };
  const local: Record<string, RepairStatus> = {
    PENDING: 'pending',
    DIAGNOSING: 'diagnosing',
    REPAIRING: 'repairing',
  };
  return { view: admin ? 'admin' : 'front', status: local[raw] || 'all' };
}

export default function App() {
  const entry = adminEntry();
  const [language, setLanguage] = useState<Language>('ar');
  const [view, setView] = useState<'front' | 'admin'>(entry.view);

  const {
    bookings,
    historyBookings,
    init: initBookings,
    reset: resetBookings,
    initSlots,
    loadHistory,
    addBooking,
    updateBooking,
    deleteBooking,
  } = useBookingsStore();

  const { init: initPrices } = usePricesStore();

  const { isStaff, loading: authLoading } = useAuth();

  const {
    repairs: shopRepairs,
    init: initShopRepairs,
    reset: resetShopRepairs,
    updateRepair: updateShopRepair,
    removeRepair: removeShopRepair,
  } = useShopRepairsStore();

  // Booked slots (date + time only, no personal data) are public: the booking
  // wizard uses them to show availability.
  useEffect(() => {
    const unsubscribe = initSlots();
    return () => unsubscribe();
  }, [initSlots]);

  // Appointment slot length (30 / 45 min) is public: the booking form needs it.
  useEffect(() => useScheduleStore.getState().init(), []);

  // Full bookings (customer names / phones) are only loaded for signed-in,
  // whitelisted staff. Firestore rules deny public reads anyway.
  useEffect(() => {
    if (authLoading) return;
    if (!isStaff) {
      resetBookings();
      return;
    }
    const unsubscribe = initBookings();
    return () => unsubscribe();
  }, [isStaff, authLoading, initBookings, resetBookings]);

  // Live workshop tickets (the /repairs?status=NEW list) live in the default
  // database. Load them for the same signed-in staff session.
  useEffect(() => {
    if (authLoading) return;
    if (!isStaff) {
      resetShopRepairs();
      return;
    }
    return initShopRepairs();
  }, [isStaff, authLoading, initShopRepairs, resetShopRepairs]);

  // Load admin-configured prices from Firestore once
  useEffect(() => {
    initPrices();
  }, [initPrices]);

  // Booking handler wrappers
  const handleAddBooking = (booking: import('./types').Booking) => addBooking(booking);
  const handleUpdateBooking = (booking: import('./types').Booking) => (
    booking.externalId ? updateShopRepair(booking) : updateBooking(booking)
  );
  const handleDeleteBooking = (id: string) => {
    const shop = shopRepairs.find((item) => item.id === id);
    return shop?.externalId ? removeShopRepair(shop.externalId) : deleteBooking(id);
  };

  const shopIds = new Set(shopRepairs.map((item) => item.id));
  const websiteOpen = bookings.filter((item) => !item.externalId && !shopIds.has(item.id));
  const websiteClosed = historyBookings.filter((item) => !item.externalId && !shopIds.has(item.id));
  const shopActive = shopRepairs.filter((item) => item.status !== 'delivered' && item.status !== 'cancelled');
  const shopClosed = shopRepairs.filter((item) => item.status === 'delivered' || item.status === 'cancelled');
  const adminBookings = [...shopActive, ...websiteOpen];
  const adminHistory = [...shopClosed, ...websiteClosed];
  const loadHistoryBookings = (from: Date, to: Date) => loadHistory(from, to);

  const isAr = language === 'ar';
  const { theme } = useTheme();
  const lightShell = theme === 'light' && view === 'front';

  return (
    <div className={`app-shell min-h-screen flex flex-col font-sans ${view === 'admin' ? 'h-dvh overflow-hidden' : ''} ${lightShell ? 'theme-light bg-[#f7fbfd]' : 'bg-slate-950'}`}>

      {/* Global nav: view switcher + language */}
      <div
        className="app-nav z-50 shrink-0 select-none border-b border-white/5 bg-slate-950/80 backdrop-blur-xl"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Subtle brand-tinted top hairline */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent"
        />

        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-2 sm:px-5 sm:py-2.5">

          {/* Brand + segmented view switcher */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            {/* Brand mark */}
            <div className="group flex shrink-0 items-center gap-2 rounded-full border border-white/5 bg-white/[0.03] px-2 py-1 pr-3 transition hover:border-white/10 hover:bg-white/[0.05]">
              <span className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_4px_14px_-4px_rgba(0,130,230,0.6)]">
                <img
                  src="/cabine-icon.png"
                  alt="CABINE"
                  className="h-full w-full object-contain p-0.5"
                  loading="eager"
                  decoding="async"
                />
                <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-blue-500/20" />
              </span>
              <span className="hidden text-[11px] font-extrabold tracking-[0.18em] text-white sm:inline">
                CABINE
              </span>
              <span className="relative flex items-center gap-1 text-[10px] font-semibold text-emerald-300/90">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse" />
                <span className="hidden md:inline">{isAr ? 'مباشر' : 'En direct'}</span>
              </span>
            </div>

            {/* Segmented control */}
            <div className="relative inline-flex items-center rounded-full border border-white/10 bg-slate-900/70 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              {/* Sliding pill */}
              <span
                aria-hidden
                className={`pointer-events-none absolute top-1 bottom-1 rounded-full transition-all duration-300 ease-out ${
                  view === 'front'
                    ? 'start-1 bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-600/40'
                    : 'start-[calc(50%+0.125rem)] bg-gradient-to-br from-slate-700 to-slate-900 shadow-lg shadow-black/40 ring-1 ring-yellow-400/20'
                }`}
                style={{ width: 'calc(50% - 0.25rem)' }}
              />
              <button
                onClick={() => setView('front')}
                aria-pressed={view === 'front'}
                className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer sm:px-3.5 sm:text-xs ${
                  view === 'front' ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isAr ? 'موقع الحجز' : 'Site Client'}</span>
                <span className="sm:hidden">{isAr ? 'حجز' : 'Client'}</span>
              </button>
              <button
                onClick={() => setView('admin')}
                aria-pressed={view === 'admin'}
                className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer sm:px-3.5 sm:text-xs ${
                  view === 'admin' ? 'text-yellow-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isAr ? 'الإدارة' : 'Atelier'}</span>
                {adminBookings.some(b => b.status === 'pending') && (
                  <span className="ms-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-black leading-none text-white shadow-[0_0_10px_rgba(239,68,68,0.6)]">
                    {adminBookings.filter(b => b.status === 'pending').length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Language switcher */}
          <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/5 bg-white/[0.03] p-1">
            <Languages className="ml-1 mr-1 hidden h-3.5 w-3.5 text-slate-500 sm:block" />
            <button
              onClick={() => setLanguage('ar')}
              aria-pressed={isAr}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer sm:text-xs ${
                isAr
                  ? 'bg-gradient-to-br from-red-500/90 to-red-700 text-white shadow-md shadow-red-600/30'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              ع
            </button>
            <span className="text-slate-700">/</span>
            <button
              onClick={() => setLanguage('fr')}
              aria-pressed={!isAr}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide transition cursor-pointer sm:text-xs ${
                !isAr
                  ? 'bg-gradient-to-br from-blue-500/90 to-blue-700 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              FR
            </button>
          </div>
        </div>
      </div>

      {/* Main active view selection */}
      <div className={view === 'admin' ? 'flex min-h-0 w-full min-w-0 flex-1 overflow-hidden' : 'flex-1'}>
        {view === 'front' ? (
          <FrontOffice
            language={language}
            onBookingCreated={handleAddBooking}
            onNavigateToAdmin={() => setView('admin')}
          />
        ) : (
          <BackOffice
            language={language}
            bookings={adminBookings}
            historyBookings={adminHistory}
            loadHistoryBookings={loadHistoryBookings}
            onUpdateBooking={handleUpdateBooking}
            onAddBooking={handleAddBooking}
            onDeleteBooking={handleDeleteBooking}
            onNavigateToFront={() => setView('front')}
            initialTab={entry.view === 'admin' ? 'repairs' : 'dashboard'}
            initialStatusFilter={entry.status}
          />
        )}
      </div>

    </div>
  );
}
