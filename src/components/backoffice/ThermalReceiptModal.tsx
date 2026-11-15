/**
 * ThermalReceiptModal — 80mm Thermal POS Receipt & Print Preview
 * High-contrast black-on-white receipt format sized specifically for 80mm thermal printers.
 * Pulls shop info from localStorage 'cabine_settings' with smart fallbacks.
 * Fully bilingual (Arabic RTL & French LTR) with monospace numbers/codes.
 */
import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Printer, X, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { Booking, Language } from '../../types';
import { TUNISIAN_GOVERNORATES, REPAIR_ISSUES } from '../../data';

interface ThermalReceiptModalProps {
  language: Language;
  booking: Booking;
  onClose: () => void;
}

export default function ThermalReceiptModal({ language, booking, onClose }: ThermalReceiptModalProps) {
  const isAr = language === 'ar';

  // Read shop settings from localStorage
  const shopSettings = useMemo(() => {
    try {
      const stored = localStorage.getItem('cabine_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.settings) return parsed.settings;
      }
    } catch {
      // Fallback
    }
    return {
      shopNameAr: 'Cabine Repair',
      shopNameFr: 'Cabine Repair',
      address: 'شارع الحبيب بورقيبة، قابس المدينة',
      addressFr: 'Avenue Habib Bourguiba, Gabès',
      phone: '+216 55 123 456',
      email: 'contact@cabinerepair.tn',
    };
  }, []);

  const issueData = REPAIR_ISSUES.find(i => i.id === booking.issueType);
  const issueName = isAr
    ? (issueData?.nameAr?.split('(')[0].trim() || booking.issueType)
    : (issueData?.nameFr?.split('(')[0].trim() || booking.issueType);

  const govName = isAr
    ? (TUNISIAN_GOVERNORATES.find(g => g.id === booking.governorate)?.nameAr || booking.governorate)
    : (TUNISIAN_GOVERNORATES.find(g => g.id === booking.governorate)?.nameFr || booking.governorate);

  const totalAmount = booking.actualPrice ?? booking.estimatedPrice;
  const paidAmount = booking.paidAmount ?? (booking.paymentStatus === 'paid' ? totalAmount : 0);
  const remainingAmount = Math.max(0, totalAmount - paidAmount);

  const paymentStatusLabel: Record<string, { ar: string; fr: string }> = {
    paid:    { ar: 'مخلّص بالكامل', fr: 'Payé intégralement' },
    partial: { ar: 'مخلّص جزء',     fr: 'Paiement partiel' },
    unpaid:  { ar: 'ما خلّصش',    fr: 'Non payé' },
  };

  const paymentMethodLabel: Record<string, { ar: string; fr: string }> = {
    cash:     { ar: 'كاش (نقداً)',   fr: 'Espèces' },
    card:     { ar: 'كارط بنكية',   fr: 'Carte bancaire' },
    virement: { ar: 'تحويل بنكي',    fr: 'Virement bancaire' },
    none:     { ar: 'ما تحدّدش',      fr: 'Non spécifié' },
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[95vh]"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Modal Toolbar (hidden during print) */}
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-bold text-white text-sm">
                {isAr ? 'وصل تصليح حراري (80 مم)' : 'Ticket thermique (80mm)'}
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">{booking.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5 shadow-lg shadow-blue-600/30"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'اطبع الوصل' : 'Imprimer ticket'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/60 hover:bg-slate-800 cursor-pointer transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Preview */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-900/50 flex justify-center">
          {/* Printable 80mm Ticket container */}
          <div
            id="thermal-receipt-print"
            className="w-[74mm] bg-white text-black p-4 font-mono text-[11px] leading-tight rounded-xl shadow-lg border border-slate-200 select-all"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            {/* Header / Shop details */}
            <div className="text-center pb-2 border-b-2 border-dashed border-black">
              <h1 className="text-base font-black tracking-wider uppercase">
                {isAr ? (shopSettings.shopNameAr || 'CABINE REPAIR') : (shopSettings.shopNameFr || 'CABINE REPAIR')}
              </h1>
              <p className="text-[10px] mt-0.5">
                {isAr ? shopSettings.address : (shopSettings.addressFr || shopSettings.address)}
              </p>
              <p className="text-[10px] font-bold">
                {isAr ? 'التليفون:' : 'Tél :'} {shopSettings.phone}
              </p>
              <p className="text-[9px] text-slate-600">
                {shopSettings.email}
              </p>
            </div>

            {/* Receipt Title & Tracking Code */}
            <div className="text-center py-2.5 border-b border-dashed border-black">
              <p className="font-bold text-[11px] uppercase tracking-wide">
                {isAr ? '*** وصل تسلّم وتصليح ***' : '*** REÇU DE RÉPARATION ***'}
              </p>
              <p className="text-sm font-black mt-1 tracking-wider">
                {booking.id}
              </p>
              <p className="text-[9px] text-slate-600 mt-0.5">
                {new Date().toLocaleString(isAr ? 'ar-TN' : 'fr-TN', { dateStyle: 'short', timeStyle: 'short' })}
              </p>
            </div>

            {/* Customer Details */}
            <div className="py-2 border-b border-dashed border-black space-y-1">
              <div className="flex justify-between">
                <span className="font-bold">{isAr ? 'الحريف:' : 'Client :'}</span>
                <span className="font-bold">{booking.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span>{isAr ? 'التليفون:' : 'Tél :'}</span>
                <span className="font-bold">{booking.customerPhone}</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span>{isAr ? 'الولاية:' : 'Région :'}</span>
                <span>{govName} - {booking.city}</span>
              </div>
            </div>

            {/* Device & Issue Details */}
            <div className="py-2 border-b border-dashed border-black space-y-1">
              <div className="flex justify-between">
                <span className="font-bold">{isAr ? 'الطراز:' : 'Appareil :'}</span>
                <span className="font-bold">{booking.phoneBrand} {booking.phoneModel}</span>
              </div>
              {booking.imei && (
                <div className="flex justify-between text-[10px]">
                  <span>IMEI:</span>
                  <span className="font-mono">{booking.imei}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{isAr ? 'العطب:' : 'Panne :'}</span>
                <span className="font-bold">{issueName}</span>
              </div>
              {booking.description && (
                <p className="text-[9px] text-slate-700 italic mt-1 leading-snug">
                  "{booking.description}"
                </p>
              )}
            </div>

            {/* Financial Details */}
            <div className="py-2 border-b-2 border-dashed border-black space-y-1.5">
              <div className="flex justify-between text-xs font-black">
                <span>{isAr ? 'السوم الجملي:' : 'Total Réparation :'}</span>
                <span>{totalAmount.toFixed(3)} د.ت</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span>{isAr ? 'اللي خلّصت:' : 'Montant versé :'}</span>
                <span>{paidAmount.toFixed(3)} د.ت</span>
              </div>
              {remainingAmount > 0 && (
                <div className="flex justify-between text-[11px] font-black text-red-600">
                  <span>{isAr ? 'اللي بقى:' : 'Reste à payer :'}</span>
                  <span>{remainingAmount.toFixed(3)} د.ت</span>
                </div>
              )}
              <div className="flex justify-between text-[10px] pt-1 border-t border-dotted border-slate-300">
                <span>{isAr ? 'واش خلّصت:' : 'Statut paiement :'}</span>
                <span className="font-bold">
                  {isAr ? paymentStatusLabel[booking.paymentStatus || 'unpaid'].ar : paymentStatusLabel[booking.paymentStatus || 'unpaid'].fr}
                </span>
              </div>
              {booking.paymentMethod && booking.paymentMethod !== 'none' && (
                <div className="flex justify-between text-[10px]">
                  <span>{isAr ? 'كيفاش خلّصت:' : 'Mode paiement :'}</span>
                  <span>
                    {isAr ? paymentMethodLabel[booking.paymentMethod].ar : paymentMethodLabel[booking.paymentMethod].fr}
                  </span>
                </div>
              )}
            </div>

            {/* Warranty Section */}
            {(booking.warrantyDays || booking.warrantyExpiry) && (
              <div className="py-2 border-b border-dashed border-black text-center bg-slate-50 my-1 rounded">
                <p className="font-bold text-[10px]">
                  🛡️ {isAr ? 'الضمان متاع التصليح:' : 'Garantie de réparation :'}
                </p>
                {booking.warrantyDays && (
                  <p className="font-black text-xs mt-0.5">
                    {booking.warrantyDays} {isAr ? 'يوم' : 'jours'}
                  </p>
                )}
                {booking.warrantyExpiry && (
                  <p className="text-[9px] text-slate-600 mt-0.5">
                    {isAr ? `الضمان يخدم حتى: ${booking.warrantyExpiry}` : `Valable jusqu'au : ${booking.warrantyExpiry}`}
                  </p>
                )}
              </div>
            )}

            {/* Terms & Footer Notice */}
            <div className="pt-2 text-center text-[9px] leading-tight text-slate-700 space-y-1">
              <p className="font-bold">
                {isAr
                  ? 'احتفظ بالوصل هذا وجيبو معاك كي تجي تتسلّم تليفونك.'
                  : 'Veuillez présenter ce ticket lors du retrait.'}
              </p>
              <p>
                {isAr
                  ? 'ما نحناش مسؤولين على التليفونات اللي ما تتسلّمتش بعد 90 يوم.'
                  : 'Appareils non réclamés après 90j non garantis.'}
              </p>
              <p className="font-bold text-black pt-1">
                {isAr ? 'شكراً لثقتكم بـ Cabine Repair 🇹🇳' : 'Merci de votre confiance — Cabine Repair 🇹🇳'}
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
