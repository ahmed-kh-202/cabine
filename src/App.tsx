/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import FrontOffice from './components/FrontOffice';
import BackOffice from './components/BackOffice';
import CabineLogo from './components/CabineLogo';
import { Booking, Language } from './types';
import { INITIAL_BOOKINGS } from './data';
import { Settings, Smartphone, Languages } from 'lucide-react';
import { collection, query, orderBy, onSnapshot, setDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from './firebase';

export default function App() {
  const [language, setLanguage] = useState<Language>('ar');
  const [view, setView] = useState<'front' | 'admin'>('front');
  const [bookings, setBookings] = useState<Booking[]>([]);

  // Real-time Firestore sync
  useEffect(() => {
    const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: Booking[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Booking);
      });
      setBookings(list);
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(list));
    }, (error) => {
      console.error("Firestore sync error:", error);
      // Fallback to local storage if offline or permissions issue
      const stored = localStorage.getItem('tounes_repair_bookings');
      if (stored) {
        try {
          setBookings(JSON.parse(stored));
        } catch (e) {
          setBookings([]);
        }
      } else {
        setBookings([]);
      }
    });

    return () => unsubscribe();
  }, []);

  // Add new booking from wizard or back office
  const handleAddBooking = async (newBooking: Booking) => {
    try {
      await setDoc(doc(db, 'bookings', newBooking.id), newBooking);
    } catch (error) {
      console.error("Error adding booking to Firestore:", error);
      // Fallback local state update
      const updated = [newBooking, ...bookings];
      setBookings(updated);
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  };

  // Update an existing booking (e.g. status change, price change, technician note)
  const handleUpdateBooking = async (updatedBooking: Booking) => {
    try {
      await setDoc(doc(db, 'bookings', updatedBooking.id), updatedBooking);
    } catch (error) {
      console.error("Error updating booking in Firestore:", error);
      // Fallback local state update
      const updated = bookings.map(b => b.id === updatedBooking.id ? updatedBooking : b);
      setBookings(updated);
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  };

  // Delete a booking record
  const handleDeleteBooking = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'bookings', id));
    } catch (error) {
      console.error("Error deleting booking from Firestore:", error);
      // Fallback local state update
      const updated = bookings.filter(b => b.id !== id);
      setBookings(updated);
      localStorage.setItem('tounes_repair_bookings', JSON.stringify(updated));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Dynamic Global View Switcher & Language Bar */}
      <div 
        className="bg-slate-950 text-white py-2 px-4 border-b border-slate-800 text-xs flex justify-between items-center z-50 select-none"
        dir={language === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <CabineLogo size="custom" customIconSize={20} variant="icon-only" />
            <span className="font-bold tracking-wider text-white text-[11px] font-sans">CABINE REPAIR</span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex gap-2">
            <button
              onClick={() => setView('front')}
              className={`px-2.5 py-1 rounded font-bold cursor-pointer transition ${
                view === 'front' 
                  ? 'bg-blue-600 text-white shadow' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              {language === 'ar' ? 'موقع الحجز (الواجهة)' : 'Site Client (Front)'}
            </button>
            <button
              onClick={() => setView('admin')}
              className={`px-2.5 py-1 rounded font-bold cursor-pointer transition flex items-center gap-1.5 ${
                view === 'admin' 
                  ? 'bg-slate-800 text-yellow-400 border border-slate-700' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Settings className="w-3 h-3 text-slate-400" />
              <span>{language === 'ar' ? 'المكتب الفني (الإدارة)' : 'Atelier (Back)'}</span>
              {bookings.length > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-sm">
                  {bookings.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Language selector */}
        <div className="flex items-center gap-2">
          <Languages className="w-3.5 h-3.5 text-slate-500" />
          <button
            onClick={() => setLanguage('ar')}
            className={`px-1.5 py-0.5 rounded transition cursor-pointer font-bold ${language === 'ar' ? 'text-white underline decoration-red-500 decoration-2' : 'text-slate-400 hover:text-white'}`}
          >
            العربية
          </button>
          <span className="text-slate-700">/</span>
          <button
            onClick={() => setLanguage('fr')}
            className={`px-1.5 py-0.5 rounded transition cursor-pointer font-bold ${language === 'fr' ? 'text-white underline decoration-red-500 decoration-2' : 'text-slate-400 hover:text-white'}`}
          >
            Français
          </button>
        </div>
      </div>

      {/* Main active view selection */}
      <div className="flex-1">
        {view === 'front' ? (
          <FrontOffice 
            language={language} 
            bookings={bookings} 
            onBookingCreated={handleAddBooking} 
            onNavigateToAdmin={() => setView('admin')}
          />
        ) : (
          <BackOffice 
            language={language} 
            bookings={bookings} 
            onUpdateBooking={handleUpdateBooking}
            onAddBooking={handleAddBooking}
            onDeleteBooking={handleDeleteBooking}
            onNavigateToFront={() => setView('front')}
          />
        )}
      </div>

    </div>
  );
}
