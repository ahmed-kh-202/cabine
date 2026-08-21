/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Phone, 
  Settings, 
  ShieldCheck, 
  Clock, 
  MapPin, 
  CheckCircle, 
  Search, 
  ChevronRight, 
  ChevronLeft, 
  Smartphone, 
  Wrench, 
  HelpCircle, 
  Star, 
  AlertTriangle,
  Calendar,
  DollarSign,
  User,
  ExternalLink
} from 'lucide-react';
import CabineLogo from './CabineLogo';
import { Booking, Language, RepairStatus } from '../types';
import { TUNISIAN_GOVERNORATES, PHONE_BRANDS, BRAND_MODELS, REPAIR_ISSUES, FAQ_ITEMS, TESTIMONIALS } from '../data';

interface FrontOfficeProps {
  language: Language;
  onBookingCreated: (booking: Booking) => void;
  bookings: Booking[];
  onNavigateToAdmin: () => void;
}

const TIME_SLOTS = [
  { id: '09:00 - 11:00', labelAr: 'صباحاً', labelFr: 'Matin' },
  { id: '11:00 - 13:00', labelAr: 'الظهر', labelFr: 'Midi' },
  { id: '14:00 - 16:00', labelAr: 'بعد الظهر', labelFr: 'Après-midi' },
  { id: '16:00 - 18:00', labelAr: 'المساء', labelFr: 'Soir' },
];

const getSmartDefaultDate = () => {
  const now = new Date();
  // If it's already past 18:00, default to tomorrow's date
  if (now.getHours() >= 18) {
    now.setDate(now.getDate() + 1);
  }
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function FrontOffice({ language, onBookingCreated, bookings, onNavigateToAdmin }: FrontOfficeProps) {
  // Wizard booking state
  const [step, setStep] = useState<number>(() => {
    const saved = localStorage.getItem('cabine_step');
    return saved ? parseInt(saved, 10) : 1;
  });
  const [selectedBrand, setSelectedBrand] = useState<string>(() => localStorage.getItem('cabine_selectedBrand') || '');
  const [selectedModel, setSelectedModel] = useState<string>(() => localStorage.getItem('cabine_selectedModel') || '');
  const [customModel, setCustomModel] = useState<string>(() => localStorage.getItem('cabine_customModel') || '');
  const [selectedIssue, setSelectedIssue] = useState<string>(() => localStorage.getItem('cabine_selectedIssue') || '');
  const [customDescription, setCustomDescription] = useState<string>(() => localStorage.getItem('cabine_customDescription') || '');
  const [customerName, setCustomerName] = useState<string>(() => localStorage.getItem('cabine_customerName') || '');
  const [customerPhone, setCustomerPhone] = useState<string>(() => localStorage.getItem('cabine_customerPhone') || '');
  const [selectedGov, setSelectedGov] = useState<string>(() => localStorage.getItem('cabine_selectedGov') || 'gabes');
  const [customerCity, setCustomerCity] = useState<string>(() => localStorage.getItem('cabine_customerCity') || '');
  const [preferredDate, setPreferredDate] = useState<string>(() => {
    return localStorage.getItem('cabine_preferredDate') || getSmartDefaultDate();
  });
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<string>(() => localStorage.getItem('cabine_preferredTimeSlot') || '09:00 - 11:00');

  // React state sync to localStorage
  React.useEffect(() => {
    localStorage.setItem('cabine_selectedBrand', selectedBrand);
    localStorage.setItem('cabine_selectedModel', selectedModel);
    localStorage.setItem('cabine_customModel', customModel);
    localStorage.setItem('cabine_selectedIssue', selectedIssue);
    localStorage.setItem('cabine_customDescription', customDescription);
    localStorage.setItem('cabine_customerName', customerName);
    localStorage.setItem('cabine_customerPhone', customerPhone);
    localStorage.setItem('cabine_selectedGov', selectedGov);
    localStorage.setItem('cabine_customerCity', customerCity);
    localStorage.setItem('cabine_preferredDate', preferredDate);
    localStorage.setItem('cabine_preferredTimeSlot', preferredTimeSlot);
    localStorage.setItem('cabine_step', String(step));
  }, [selectedBrand, selectedModel, customModel, selectedIssue, customDescription, customerName, customerPhone, selectedGov, customerCity, preferredDate, preferredTimeSlot, step]);

  const [hasSavedData, setHasSavedData] = useState<boolean>(false);
  React.useEffect(() => {
    const savedBrand = localStorage.getItem('cabine_selectedBrand');
    const savedName = localStorage.getItem('cabine_customerName');
    if (savedBrand || savedName) {
      setHasSavedData(true);
    }
  }, []);

  const handleSelectSlotFromHero = (slotId: string) => {
    const targetDate = getSmartDefaultDate();
    setPreferredDate(targetDate);
    setPreferredTimeSlot(slotId);
    
    // Smooth scroll to booking form
    const elem = document.getElementById('booking-section');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Tracking state
  const [trackCode, setTrackCode] = useState<string>('');
  const [trackedBooking, setTrackedBooking] = useState<Booking | null>(null);
  const [trackError, setTrackError] = useState<string>('');

  // Created booking receipt state
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  // Check how many bookings are scheduled for a specific date and slot
  const getSlotAvailability = (dateStr: string, slotId: string) => {
    const maxCapacity = 2; // Number of technicians/workers
    const count = bookings.filter(
      b => b.preferredDate === dateStr && b.preferredTimeSlot === slotId && b.status !== 'cancelled'
    ).length;
    
    return {
      count,
      maxCapacity,
      isFull: count >= maxCapacity,
      remaining: Math.max(0, maxCapacity - count)
    };
  };

  // Form validation helper
  const isStepValid = () => {
    if (step === 1) return selectedBrand !== '' && (selectedModel !== '' || selectedBrand === 'Other');
    if (step === 2) return selectedIssue !== '';
    if (step === 3) {
      const cleanPhone = customerPhone.replace(/\s+/g, '');
      const isTunisianPhone = /^[2459]\d{7}$/.test(cleanPhone) || /^\+216[2459]\d{7}$/.test(cleanPhone);
      
      let isSlotAvailable = true;
      if (preferredDate && preferredTimeSlot) {
        const avail = getSlotAvailability(preferredDate, preferredTimeSlot);
        if (avail.isFull) {
          isSlotAvailable = false;
        }
      }
      
      return customerName.trim().length >= 3 && isTunisianPhone && customerCity.trim() !== '' && preferredDate !== '' && isSlotAvailable;
    }
    return true;
  };

  // Handle booking submission
  const handleSubmitBooking = () => {
    if (!isStepValid()) return;

    const brandName = selectedBrand;
    const modelName = selectedBrand === 'Other' ? 'Custom Device' : (selectedModel === 'Other' ? customModel : selectedModel);
    const issueObj = REPAIR_ISSUES.find(issue => issue.id === selectedIssue);
    const baseEstPrice = issueObj ? issueObj.basePrice : 40;

    // Adjust price slightly based on phone class
    let premiumFactor = 1.0;
    if (brandName === 'Apple') {
      if (modelName.includes('15') || modelName.includes('14')) premiumFactor = 1.8;
      else premiumFactor = 1.4;
    } else if (brandName === 'Samsung') {
      if (modelName.includes('S24') || modelName.includes('S23')) premiumFactor = 1.6;
      else premiumFactor = 1.1;
    }
    const finalEstPrice = Math.round(baseEstPrice * premiumFactor);

    // Generate Tunisian tracking ID
    const randomDigits = Math.floor(10000 + Math.random() * 90000);
    const trackingId = `FIX-TN-${randomDigits}`;

    const newBooking: Booking = {
      id: trackingId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.startsWith('+216') ? customerPhone : `+216 ${customerPhone}`,
      governorate: selectedGov,
      city: customerCity.trim(),
      phoneBrand: brandName,
      phoneModel: modelName,
      issueType: selectedIssue,
      description: customDescription.trim(),
      preferredDate: preferredDate,
      preferredTimeSlot: preferredTimeSlot,
      estimatedPrice: finalEstPrice,
      status: 'pending',
      createdAt: new Date().toISOString(),
      statusLogs: [
        {
          status: 'pending',
          timestamp: new Date().toISOString(),
          note: language === 'ar' ? 'تم تسجيل حجز صيانة الهاتف بنجاح.' : 'Réservation de réparation enregistrée avec succès.'
        }
      ]
    };

    onBookingCreated(newBooking);
    setCreatedBooking(newBooking);
    setStep(4);
  };

  // Handle Tracking Search
  const handleTrackSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackCode.trim()) return;

    const found = bookings.find(b => b.id.toUpperCase() === trackCode.trim().toUpperCase());
    if (found) {
      setTrackedBooking(found);
      setTrackError('');
      // Scroll to tracking details
      setTimeout(() => {
        const elem = document.getElementById('tracking-result');
        elem?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      setTrackedBooking(null);
      setTrackError(
        language === 'ar' 
          ? 'عذراً، لم نجد أي طلب بهذا الرمز. يرجى التثبت من الرمز وإعادة المحاولة (مثال: FIX-TN-38910).'
          : 'Désolé, aucun dossier trouvé avec ce code. Veuillez vérifier (ex: FIX-TN-38910).'
      );
    }
  };

  const getStatusDetails = (status: RepairStatus) => {
    const statusMap = {
      pending: {
        labelAr: 'تم التلقي',
        labelFr: 'Reçu',
        color: 'bg-amber-100 text-amber-800 border-amber-300',
        descAr: 'طلبك قيد المراجعة لتأكيد الموعد.',
        descFr: 'Votre demande est en cours de validation.',
        percent: 20
      },
      diagnosing: {
        labelAr: 'قيد التشخيص',
        labelFr: 'Diagnostic',
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        descAr: 'الفني يفحص الهاتف لتحديد الخلل بدقة.',
        descFr: 'Le technicien inspecte votre téléphone.',
        percent: 45
      },
      repairing: {
        labelAr: 'جاري الإصلاح',
        labelFr: 'En Réparation',
        color: 'bg-purple-100 text-purple-800 border-purple-300',
        descAr: 'نقوم حالياً باستبدال القطع التالفة وصيانة الهاتف.',
        descFr: 'Nous remplaçons actuellement les pièces défectueuses.',
        percent: 70
      },
      ready: {
        labelAr: 'جاهز للاستلام',
        labelFr: 'Prêt',
        color: 'bg-green-100 text-green-800 border-green-300',
        descAr: 'هاتفك جاهز ومصلح! يمكنك القدوم لتسلمه.',
        descFr: 'Votre appareil est réparé ! Vous pouvez venir le récupérer.',
        percent: 90
      },
      delivered: {
        labelAr: 'تم التسليم',
        labelFr: 'Livré',
        color: 'bg-gray-100 text-gray-800 border-gray-300',
        descAr: 'تم تسليم الهاتف بنجاح مع تقديم الضمان.',
        descFr: 'Appareil récupéré par le client avec garantie.',
        percent: 100
      },
      cancelled: {
        labelAr: 'ملغى',
        labelFr: 'Annulé',
        color: 'bg-red-100 text-red-800 border-red-300',
        descAr: 'تم إلغاء الطلب بناءً على رغبة الحريف أو لعدم توفر قطع الغيار.',
        descFr: 'La commande a été annulée.',
        percent: 0
      }
    };
    return statusMap[status] || statusMap.pending;
  };

  const resetForm = () => {
    setStep(1);
    setSelectedBrand('');
    setSelectedModel('');
    setCustomModel('');
    setSelectedIssue('');
    setCustomDescription('');
    setCustomerName('');
    setCustomerPhone('');
    setSelectedGov('tunis');
    setCustomerCity('');
    setPreferredDate('');
    setPreferredTimeSlot('10:00 - 12:00');
    setCreatedBooking(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Promo Banner / Tunisian Flag Theme Accent */}
      <div className="bg-red-600 text-white py-2 px-4 text-center text-xs font-bold tracking-wider flex items-center justify-center gap-2">
        <span className="inline-block w-2.5 h-2.5 rounded-full bg-white animate-pulse"></span>
        <span>
          {language === 'ar' 
            ? '🇹🇳 الانطلاق الرسمي والحصري بولاية قابس - وبضمان 6 أشهر كاملة على الشاشات!'
            : '🇹🇳 Lancement officiel à Gabès - Garantie exclusive de 6 mois sur les Écrans !'}
        </span>
      </div>

      {/* Hero Header */}
      <header className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 text-white pb-32 pt-6">
        {/* Transparent Brand Navbar */}
        <div className="border-b border-slate-800/60 backdrop-blur-md bg-slate-950/20 mb-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CabineLogo variant="horizontal" size="md" textColor="text-white" />
            </div>
            
            <div className="flex items-center gap-4">
              <a 
                href="tel:+21655123456" 
                className="hidden sm:flex items-center gap-2 bg-slate-800/40 hover:bg-slate-800/80 transition px-4 py-2 rounded-xl text-xs font-bold border border-slate-800"
              >
                <Phone className="w-4 h-4 text-blue-400" />
                <span>{language === 'ar' ? 'كلم كابين ريبير: 55 123 456' : 'Tél Cabine: +216 55 123 456'}</span>
              </a>
              
              <a 
                href="#booking-section" 
                className="bg-blue-600 hover:bg-blue-700 transition px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-blue-500/20"
              >
                {language === 'ar' ? 'قص موعد توا' : 'Prendre Rendez-vous'}
              </a>
            </div>
          </div>
        </div>

        {/* Background design elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-red-600/5 rounded-full blur-2xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Hero text */}
            <div className="lg:col-span-7 space-y-6">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 rounded-full border border-blue-500/20 text-blue-400 text-xs font-semibold"
              >
                <Wrench className="w-3.5 h-3.5 text-blue-400" />
                <span>
                  {language === 'ar' ? 'صلّح تليفونك في ساعة مع ضمان كابين' : 'Réparation rapide certifiée en 60 minutes'}
                </span>
              </motion.div>

              <motion.h1 
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight text-white"
              >
                {language === 'ar' ? (
                  <>
                    تليفونك يرجع جديد <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500">في أمان</span> وبضمان 6 أشهر!
                  </>
                ) : (
                  <>
                    Votre mobile réparé en toute <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-500">sécurité</span> & Garanti 6 mois !
                  </>
                )}
              </motion.h1>

              <motion.p 
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed"
              >
                {language === 'ar' 
                  ? 'منصة Cabine Repair توفرلك أحسن تجربة تصليح تليفونات في تونس. أحجز موعدك توا بالدقيقة والساعة، وأعرف السوم التقريبي مسبقاً، وتبع تليفونك خطوة بخطوة في الورشة بوضوح وشفافية تامة.'
                  : 'Cabine Repair révolutionne la réparation de smartphones en Tunisie. Réservez votre créneau en ligne, découvrez votre devis estimatif instantanément, et suivez l\'état d\'avancement en temps réel.'}
              </motion.p>

              {/* Badges */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4"
              >
                <div className="flex items-center gap-3 bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800">
                  <ShieldCheck className="w-8 h-8 text-emerald-400 shrink-0" />
                  <div>
                    <h3 className="font-bold text-xs text-white">{language === 'ar' ? 'ضمان شاشة 6 أشهر' : 'Garantie Écran 6 Mois'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'ضمان رسمي حقيقي' : 'Garantie exclusive'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800">
                  <Clock className="w-8 h-8 text-blue-400 shrink-0" />
                  <div>
                    <h3 className="font-bold text-xs text-white">{language === 'ar' ? 'سرعة تصليح قصوى' : 'Service Express'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'في أقل من ساعة' : 'Généralement sous 1h'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800 col-span-2 sm:col-span-1">
                  <MapPin className="w-8 h-8 text-red-500 shrink-0" />
                  <div>
                    <h3 className="font-bold text-xs text-white">{language === 'ar' ? 'حالياً في قابس فقط' : 'Uniquement à Gabès'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'انطلاقة جهوية متميزة' : 'Lancement régional'}</p>
                  </div>
                </div>
              </motion.div>

              {/* Live counter & Admin Link */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{language === 'ar' ? `${bookings.length + 84} تليفون مصلّح بولاية قابس هذا الشهر` : `${bookings.length + 84} smartphones réparés à Gabès ce mois`}</span>
                </div>
                <button
                  onClick={onNavigateToAdmin}
                  className="text-blue-400 hover:text-blue-300 font-medium underline inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'دخول الورشة الفنية (الإدارة)' : 'Espace Technique'}</span>
                </button>
              </div>

              {/* Real-Time Live Slots Availability Preview */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="bg-slate-900/50 p-5 rounded-2xl border border-slate-800/80 space-y-3 mt-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <Calendar className="w-4 h-4 text-blue-400 animate-pulse" />
                    <span>
                      {language === 'ar' 
                        ? 'الفرص المتاحة اليوم وغداً في ورشتنا بقابس:' 
                        : 'Créneaux de réparation disponibles (Aujourd\'hui/Demain) :'}
                    </span>
                  </div>
                  <span className="text-[10px] bg-red-950/40 border border-red-900/50 text-red-400 px-2.5 py-0.5 rounded-full font-bold animate-pulse">
                    {language === 'ar' ? 'بقات كعبات !' : 'Places limitées'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const avail = getSlotAvailability(getSmartDefaultDate(), slot.id);
                    return (
                      <button
                        key={slot.id}
                        onClick={() => handleSelectSlotFromHero(slot.id)}
                        className={`p-2.5 rounded-xl text-center border transition-all cursor-pointer flex flex-col justify-between h-[68px] ${
                          avail.isFull
                            ? 'bg-red-950/10 border-red-900/30 text-slate-500 cursor-not-allowed opacity-50'
                            : avail.remaining === 1
                              ? 'bg-amber-950/35 border-amber-800/60 hover:border-amber-600 hover:bg-amber-950/60 text-slate-200 ring-1 ring-amber-500/20'
                              : 'bg-slate-950/50 border-slate-800 hover:border-blue-500 hover:bg-slate-900/80 text-slate-200'
                        }`}
                        disabled={avail.isFull}
                      >
                        <span className="font-mono text-xs font-bold block text-white">{slot.id.split(' ')[0]}</span>
                        <span className="text-[10px] text-slate-400 font-medium leading-none mt-1">
                          {language === 'ar' ? slot.labelAr : slot.labelFr}
                        </span>
                        
                        <span className="text-[9px] font-bold block mt-1">
                          {avail.isFull ? (
                            <span className="text-red-500">{language === 'ar' ? 'مغلق' : 'Complet'}</span>
                          ) : avail.remaining === 1 ? (
                            <span className="text-amber-400 flex items-center justify-center gap-1">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                              {language === 'ar' ? 'مكان أخير!' : 'Dernier!'}
                            </span>
                          ) : (
                            <span className="text-emerald-400">{language === 'ar' ? 'شاغر 🟢' : '2 dispo 🟢'}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 text-center pt-1">
                  {language === 'ar' 
                    ? '💡 اضغط على أي توقيت أعلاه لحجزه مباشرة واختصار نصف الخطوات!' 
                    : '💡 Cliquez sur un créneau pour le réserver directement !'}
                </p>
              </motion.div>
            </div>

            {/* Quick Track & CTA Cards */}
            <div className="lg:col-span-5 relative">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800"
              >
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-white border-b pb-3 border-slate-800">
                  <Search className="w-5 h-5 text-blue-500" />
                  <span>{language === 'ar' ? 'تبع تليفونك المصلّح توا' : 'Suivi de réparation en ligne'}</span>
                </h3>
                
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  {language === 'ar' 
                    ? 'اكتب كود التتبع الخاص بيك باش تشوف تليفونك وين وصل في التصليح (جرب مثلاً الرموز هاذي: FIX-TN-38910 أو FIX-TN-11293)'
                    : 'Entrez votre code de suivi pour localiser votre réparation (Exemples : FIX-TN-38910 ou FIX-TN-11293)'}
                </p>

                <form onSubmit={handleTrackSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      placeholder="FIX-TN-XXXXX"
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      className="w-full pl-4 pr-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center font-bold tracking-wider"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 rounded-xl font-bold cursor-pointer transition shadow-lg shadow-blue-600/20 flex items-center justify-center text-sm"
                  >
                    {language === 'ar' ? 'بحث' : 'Suivre'}
                  </button>
                </form>

                {trackError && (
                  <div className="mt-3 text-xs text-red-400 bg-red-950/40 p-2.5 rounded-lg flex items-start gap-2 border border-red-900/50">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{trackError}</span>
                  </div>
                )}

                <div className="mt-6 pt-5 border-t border-slate-800 text-center">
                  <a 
                    href="#booking-section" 
                    className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white font-bold px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/20 cursor-pointer w-full justify-center transition-all transform hover:-translate-y-0.5 text-sm"
                  >
                    <span>{language === 'ar' ? 'احجز موعد تصليح توا' : 'Réserver une réparation'}</span>
                    <ChevronRight className={`w-4 h-4 ${language === 'ar' ? 'rotate-180' : ''}`} />
                  </a>
                  <p className="text-[10px] text-slate-500 mt-2">
                    {language === 'ar' ? 'الموقع مفتوح 24/24 ساعة لتلقي الحجوزات بولاية قابس' : 'Réservations ouvertes 24h/24'}
                  </p>
                </div>
              </motion.div>
            </div>

          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 relative z-10 pb-20">
        
        {/* Step-by-Step Booking Form Wizard */}
        <section id="booking-section" className="bg-slate-900 rounded-3xl shadow-xl border border-slate-800 overflow-hidden mb-16">
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-6 sm:p-8 border-b border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold flex items-center gap-2">
                  <Smartphone className="w-6 h-6 text-blue-400" />
                  <span>{language === 'ar' ? 'احجز موعد الصيانة بصفة فورية' : 'Formulaire de réservation de réparation'}</span>
                </h2>
                <p className="text-slate-400 text-xs mt-1">
                  {language === 'ar' 
                    ? 'عمّر البيانات في دقيقة، اعرف السوم التقديري مسبقاً، واختار وقت وتاريخ حضورك للورشة.'
                    : 'Remplissez les détails en une minute, découvrez l\'estimation et choisissez votre horaire.'}
                </p>
              </div>
              
              {/* Progress Steps Indicators */}
              <div className="flex items-center gap-2 text-xs font-bold bg-slate-950/40 py-2 px-4 rounded-xl border border-slate-800 shrink-0 self-start sm:self-center">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>1</span>
                <span className="w-4 h-0.5 bg-slate-800"></span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>2</span>
                <span className="w-4 h-0.5 bg-slate-800"></span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>3</span>
                <span className="w-4 h-0.5 bg-slate-800"></span>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center ${step >= 4 ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}>🎉</span>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10 bg-slate-900/40">
            {hasSavedData && (selectedBrand || customerName) && (
              <div className="mb-6 text-xs bg-blue-950/40 border border-blue-900/50 text-blue-300 p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
                <span className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                  </span>
                  <span>
                    {language === 'ar' 
                      ? '💾 تم استرجاع معطيات حجزك السابق تلقائياً لتوفير وقتك - يمكنك المتابعة أو البدء من جديد.' 
                      : '💾 Vos données de saisie précédente ont été restaurées automatiquement pour vous faire gagner du temps.'}
                  </span>
                </span>
                <button 
                  type="button"
                  onClick={() => {
                    resetForm();
                    setHasSavedData(false);
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 underline font-bold cursor-pointer"
                >
                  {language === 'ar' ? 'إعادة ضبط والبدء من جديد 🔄' : 'Recommencer à zéro 🔄'}
                </button>
              </div>
            )}
            <AnimatePresence mode="wait">
              
              {/* STEP 1: Phone Brand and Model */}
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: language === 'ar' ? 50 : -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: language === 'ar' ? -50 : 50 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <div>
                    <label className="block text-lg font-bold text-slate-200 mb-3">
                      {language === 'ar' ? '1. اختر ماركة الهاتف الذكي:' : '1. Sélectionnez la marque de votre smartphone :'}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {PHONE_BRANDS.map((brand) => (
                        <button
                           key={brand}
                           type="button"
                           onClick={() => {
                             setSelectedBrand(brand);
                             setSelectedModel('');
                             setCustomModel('');
                           }}
                           className={`p-4 rounded-2xl border text-center font-bold text-base cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                             selectedBrand === brand
                               ? 'border-blue-500 bg-blue-950/40 text-blue-400 ring-2 ring-blue-500/20'
                               : 'border-slate-800 hover:border-slate-700 bg-slate-950/20 text-slate-300'
                           }`}
                        >
                          <Smartphone className={`w-8 h-8 ${selectedBrand === brand ? 'text-blue-400' : 'text-slate-600'}`} />
                          <span>{brand}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrand('Other');
                          setSelectedModel('Other');
                        }}
                        className={`p-4 rounded-2xl border text-center font-bold text-base cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                          selectedBrand === 'Other'
                            ? 'border-blue-500 bg-blue-950/40 text-blue-400 ring-2 ring-blue-500/20'
                            : 'border-slate-800 hover:border-slate-700 bg-slate-950/20 text-slate-300'
                        }`}
                      >
                        <Wrench className={`w-8 h-8 ${selectedBrand === 'Other' ? 'text-blue-400' : 'text-slate-600'}`} />
                        <span>{language === 'ar' ? 'ماركة أخرى' : 'Autre Marque'}</span>
                      </button>
                    </div>
                  </div>

                  {selectedBrand && selectedBrand !== 'Other' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-3"
                    >
                      <label className="block text-lg font-bold text-slate-200">
                        {language === 'ar' ? '2. اختر الموديل (الطراز):' : '2. Sélectionnez le modèle de l\'appareil :'}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {BRAND_MODELS[selectedBrand]?.map((model) => (
                          <button
                            key={model}
                            type="button"
                            onClick={() => setSelectedModel(model)}
                            className={`p-3 rounded-xl border text-center text-xs font-bold cursor-pointer transition ${
                              selectedModel === model
                                ? 'border-blue-500 bg-blue-950/40 text-blue-400 font-extrabold'
                                : 'border-slate-800 hover:border-slate-700 bg-slate-950/10 text-slate-300'
                            }`}
                          >
                            {model}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSelectedModel('Other')}
                          className={`p-3 rounded-xl border text-center text-xs font-bold cursor-pointer transition ${
                            selectedModel === 'Other'
                              ? 'border-blue-500 bg-blue-950/40 text-blue-400 font-extrabold'
                              : 'border-slate-800 hover:border-slate-700 bg-slate-950/10 text-slate-300'
                          }`}
                        >
                          {language === 'ar' ? 'موديل آخر...' : 'Autre modèle...'}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {selectedModel === 'Other' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-2 max-w-md"
                    >
                      <label className="block text-xs font-bold text-slate-300">
                        {language === 'ar' ? 'اكتب طراز الهاتف يدوياً (مثال: Galaxy S20 Ultra):' : 'Saisissez le modèle manuellement (ex: S20 Ultra) :'}
                      </label>
                      <input
                        type="text"
                        placeholder={language === 'ar' ? 'طراز الهاتف...' : 'Modèle de l\'appareil...'}
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </motion.div>
                  )}

                  {/* Nav button */}
                  <div className="flex justify-end pt-4 border-t border-slate-800">
                    <button
                      type="button"
                      disabled={!isStepValid()}
                      onClick={() => setStep(2)}
                      className={`px-8 py-3 rounded-xl font-bold cursor-pointer transition flex items-center gap-2 shadow-md ${
                        isStepValid()
                          ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/10'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span>{language === 'ar' ? 'التالي' : 'Suivant'}</span>
                      <ChevronRight className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: Issue Type */}
              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: language === 'ar' ? 50 : -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: language === 'ar' ? -50 : 50 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-8"
                >
                  <div>
                    <label className="block text-lg font-bold text-slate-200 mb-4">
                      {language === 'ar' ? '3. حدد نوع المشكل أو العطل:' : '3. Quel est le problème avec l\'appareil ?'}
                    </label>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {REPAIR_ISSUES.map((issue) => (
                        <div
                          key={issue.id}
                          onClick={() => setSelectedIssue(issue.id)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-4 ${
                            selectedIssue === issue.id
                              ? 'border-blue-500 bg-blue-950/40 ring-2 ring-blue-500/10'
                              : 'border-slate-800 hover:border-slate-700 bg-slate-950/20'
                          }`}
                        >
                          <div className={`p-3 rounded-xl shrink-0 ${selectedIssue === issue.id ? 'bg-blue-950 text-blue-400 border border-blue-500/20' : 'bg-slate-900 text-slate-500 border border-slate-800'}`}>
                            {issue.id === 'screen' && <Smartphone className="w-6 h-6 text-blue-400" />}
                            {issue.id === 'battery' && <Smartphone className="w-6 h-6 rotate-90 text-amber-500" />}
                            {issue.id === 'charging' && <Wrench className="w-6 h-6 text-emerald-500" />}
                            {issue.id === 'water_damage' && <Wrench className="w-6 h-6 text-cyan-500" />}
                            {issue.id === 'camera' && <Wrench className="w-6 h-6 text-red-400" />}
                            {issue.id === 'sound' && <Wrench className="w-6 h-6 text-purple-400" />}
                            {issue.id === 'software' && <Settings className="w-6 h-6 text-pink-400" />}
                            {issue.id === 'other' && <HelpCircle className="w-6 h-6 text-slate-400" />}
                          </div>

                          <div className="flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-slate-200 text-base">
                                {language === 'ar' ? issue.nameAr : issue.nameFr}
                              </h4>
                              {issue.id === 'screen' && (
                                <span className="bg-emerald-900/80 border border-emerald-500 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full animate-pulse">
                                  {language === 'ar' ? 'ضمان ممتاز 6 أشهر!' : 'Garantie Premium 6 Mois !'}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-500" />
                                <span>{language === 'ar' ? issue.estimatedTimeAr : issue.estimatedTimeFr}</span>
                              </span>
                              <span className="font-bold text-blue-400">
                                {language === 'ar' ? `السعر يبدأ من: ~ ${issue.basePrice} د.ت` : `Prix estimé dès: ~ ${issue.basePrice} TND`}
                              </span>
                            </div>
                          </div>

                          <div className={`w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center ${
                            selectedIssue === issue.id ? 'border-blue-500 bg-blue-500' : 'border-slate-700'
                          }`}>
                            {selectedIssue === issue.id && <CheckCircle className="w-4 h-4 text-white" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-300">
                      {language === 'ar' ? 'تفاصيل إضافية عن العطل (اختياري):' : 'Détails supplémentaires ou symptômes (optionnel) :'}
                    </label>
                    <textarea
                      placeholder={language === 'ar' ? 'مثال: الشاشة مكسورة لكن اللمس ما زال يعمل...' : 'Ex: L\'écran est cassé mais le tactile fonctionne...'}
                      value={customDescription}
                      onChange={(e) => setCustomDescription(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>

                  {/* Navigation buttons */}
                  <div className="flex justify-between pt-4 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-6 py-3 rounded-xl border border-slate-800 hover:bg-slate-800/50 text-slate-300 font-bold cursor-pointer transition flex items-center gap-2"
                    >
                      <ChevronLeft className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                      <span>{language === 'ar' ? 'السابق' : 'Retour'}</span>
                    </button>
                    
                    <button
                      type="button"
                      disabled={!isStepValid()}
                      onClick={() => setStep(3)}
                      className={`px-8 py-3 rounded-xl font-bold cursor-pointer transition flex items-center gap-2 shadow-md ${
                        isStepValid()
                          ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/10'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <span>{language === 'ar' ? 'التالي' : 'Suivant'}</span>
                      <ChevronRight className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: Customer Information and Location */}
              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: language === 'ar' ? 50 : -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: language === 'ar' ? -50 : 50 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <label className="block text-lg font-bold text-slate-200 mb-2 border-b pb-2 border-slate-800">
                    {language === 'ar' ? '4. معلومات الحريف وتفاصيل الاتصال بالجنوب:' : '4. Informations de contact et rendez-vous :'}
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Customer Name */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'الاسم واللقب بالكامل:' : 'Nom & Prénom complet :'}</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={language === 'ar' ? 'مثال: محمد علي الفرشيشي' : 'Ex: Mohamed Ali Ferchichi'}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </div>

                    {/* Customer Phone (Tunisia format) */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'رقم الهاتف (8 أرقام تونسي):' : 'Numéro de téléphone tunisien (8 chiffres) :'}</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          required
                          pattern="[2459]\d{7}"
                          placeholder={language === 'ar' ? 'مثال: 98123456' : 'Ex: 98123456'}
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          className="w-full pl-24 pr-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono tracking-wider"
                          dir="ltr"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1 text-slate-400 font-bold border-r pr-2 border-slate-800 text-xs">
                          <span>🇹🇳</span>
                          <span>+216</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {language === 'ar' ? 'نقبل أرقام اتصالات تونس، أوريدو، وأورنج (تبدأ بـ 9، 5، 2، 4)' : 'Opérateurs acceptés : Tunisie Télécom, Ooredoo, Orange.'}
                      </p>
                    </div>

                    {/* Governorate Selection */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'الولاية:' : 'Gouvernorat :'}</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={selectedGov}
                        onChange={(e) => setSelectedGov(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-semibold"
                      >
                        {TUNISIAN_GOVERNORATES.map((gov) => {
                          const isGabes = gov.id === 'gabes';
                          return (
                            <option key={gov.id} value={gov.id} disabled={!isGabes} className="bg-slate-950 text-white">
                              {language === 'ar' ? gov.nameAr : gov.nameFr} {!isGabes ? (language === 'ar' ? '(قريباً)' : '(Bientôt)') : ''}
                            </option>
                          );
                        })}
                      </select>
                      
                      {/* Gabès exclusivity badge */}
                      <div className="mt-2 text-xs bg-amber-950/40 border border-amber-900/40 text-amber-300 rounded-xl p-3 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold">
                            {language === 'ar' 
                              ? '📍 متوفر حالياً وبشكل حصري في ولاية قابس فقط!' 
                              : '📍 Uniquement disponible à Gabès actuellement !'}
                          </p>
                          <p className="opacity-90 mt-0.5 leading-relaxed text-[11px]">
                            {language === 'ar'
                              ? 'انطلقنا في قابس لضمان الخدمة السريعة الفائقة لشركائنا، وسنتوسع لباقي ولايات تونس قريباً جداً.'
                              : 'Nous démarrons à Gabès pour assurer un service d\'excellence ultra-rapide. Extension nationale imminente.'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* City/District */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'المدينة / المعتمدية في ولاية قابس بالتحديد:' : 'Ville / Délégation à Gabès :'}</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={language === 'ar' ? 'مثال: قابس المدينة، شنني، بوشمة، المطوية...' : 'Ex: Gabès Ville, Chenini, Bouchemma, Métouia...'}
                        value={customerCity}
                        onChange={(e) => setCustomerCity(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </div>

                    {/* Preferred Date */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'تاريخ الموعد المفضل:' : 'Date préférée du rendez-vous :'}</span>
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().split('T')[0]}
                        value={preferredDate}
                        onChange={(e) => {
                          setPreferredDate(e.target.value);
                          // Clear selected slot if full on the new date
                          if (e.target.value) {
                            const avail = getSlotAvailability(e.target.value, preferredTimeSlot);
                            if (avail.isFull) {
                              // Auto-select first slot that has room
                              const availableSlot = TIME_SLOTS.find(ts => !getSlotAvailability(e.target.value, ts.id).isFull);
                              if (availableSlot) {
                                setPreferredTimeSlot(availableSlot.id);
                              }
                            }
                          }
                        }}
                        className="w-full px-4 py-3 rounded-xl border border-slate-800 bg-slate-950 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </div>

                    {/* Time Slot Selection (Interactive technician capacity occupancy grid) */}
                    <div className="space-y-2 col-span-1 md:col-span-2">
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-slate-500" />
                          <span>{language === 'ar' ? 'أوقات حجز المواعيد المتاحة بالورشة اليومية:' : 'Créneaux horaires disponibles à l\'atelier :'}</span>
                        </label>
                        <span className="text-[10px] font-bold bg-blue-950 border border-blue-900/50 text-blue-400 px-2.5 py-0.5 rounded-full">
                          {language === 'ar' ? 'سعة الطاقم: فنيَّين (2) لكل فترة' : 'Capacité : 2 techniciens simultanés'}
                        </span>
                      </div>
                      
                      {preferredDate ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {TIME_SLOTS.map((slot) => {
                            const availability = getSlotAvailability(preferredDate, slot.id);
                            const isSelected = preferredTimeSlot === slot.id;
                            
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={availability.isFull}
                                onClick={() => setPreferredTimeSlot(slot.id)}
                                className={`p-4 rounded-2xl border text-left rtl:text-right transition-all flex flex-col justify-between h-24 cursor-pointer relative overflow-hidden ${
                                  availability.isFull
                                    ? 'bg-red-950/20 border-red-900/40 text-slate-500 cursor-not-allowed opacity-60'
                                    : isSelected
                                      ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/25 ring-2 ring-blue-500/20'
                                      : 'bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-300 hover:bg-slate-900/40'
                                }`}
                              >
                                <div>
                                  <div className="font-mono font-bold text-sm tracking-wider">
                                    {slot.id}
                                  </div>
                                  <div className={`text-xs mt-0.5 font-medium ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                                    {language === 'ar' ? slot.labelAr : slot.labelFr}
                                  </div>
                                </div>
                                
                                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold">
                                  {availability.isFull ? (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                      <span className="text-red-400 font-extrabold">
                                        {language === 'ar' ? 'ممتلئ (0 متاح)' : 'Complet (0 dispo)'}
                                      </span>
                                    </>
                                  ) : availability.count === 1 ? (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                      <span className={isSelected ? 'text-white' : 'text-amber-400 font-extrabold'}>
                                        {language === 'ar' ? 'فني واحد متاح' : '1 tech libre'}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                      <span className={isSelected ? 'text-blue-50' : 'text-emerald-400 font-extrabold'}>
                                        {language === 'ar' ? 'شاغر (2 متاح)' : '2 tech libres'}
                                      </span>
                                    </>
                                  )}
                                </div>
                                
                                {availability.isFull && (
                                  <div className="absolute top-2 right-2 rtl:left-2 rtl:right-auto">
                                    <AlertTriangle className="w-4 h-4 text-red-500" />
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-5 bg-slate-950/40 border border-dashed border-slate-800 rounded-2xl text-center text-xs text-slate-400">
                          {language === 'ar' ? '⚠️ يرجى اختيار تاريخ أولاً من الحقل أعلاه لعرض توافر الفنيين حسب فترات الحجز.' : '⚠️ Veuillez choisir une date ci-dessus pour afficher la disponibilité de nos techniciens.'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Cost Summary Notice */}
                  <div className="bg-blue-950/40 border border-blue-900/50 rounded-2xl p-4 flex items-start gap-3 mt-6">
                    <DollarSign className="w-6 h-6 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-blue-300 text-sm">
                        {language === 'ar' ? 'السوم التقديري التقريبي لعملية التصليح:' : 'Estimation indicative du prix :'}
                      </h4>
                      <p className="text-xs text-blue-400 mt-0.5 leading-relaxed">
                        {language === 'ar' 
                          ? 'السعر المعروض هو سوم تقريبي أولي باش تاخذ فكرة. السعر النهائي يتحدد بالظبط مع الفني متاعنا بعد تشخيص الهاتف بالكامل في الورشة.'
                          : 'Selon la marque et le problème, l\'estimation est indicative et sera confirmée après diagnostic physique.'}
                      </p>
                    </div>
                  </div>

                  {/* Reassurance Badges near CTA */}
                  <div className="flex flex-wrap items-center justify-center gap-4 py-3 border-t border-slate-800/80 text-[11px] text-slate-400 mt-6">
                    <span className="flex items-center gap-1 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{language === 'ar' ? 'ضمان 6 أشهر رسمي' : 'Garantie officielle 6 mois'}</span>
                    </span>
                    <span className="text-slate-700">•</span>
                    <span className="flex items-center gap-1 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      <span>{language === 'ar' ? 'تصليح فوري في ساعة' : 'Réparation sous 1h'}</span>
                    </span>
                    <span className="text-slate-700">•</span>
                    <span className="flex items-center gap-1 font-semibold">
                      <CheckCircle className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{language === 'ar' ? 'تشخيص أولي مجاني 100%' : 'Diagnostic initial 100% gratuit'}</span>
                    </span>
                  </div>

                  {/* Navigation buttons */}
                  <div className="flex justify-between pt-4 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-6 py-3 rounded-xl border border-slate-800 hover:bg-slate-800/50 text-slate-300 font-bold cursor-pointer transition flex items-center gap-2"
                    >
                      <ChevronLeft className={`w-5 h-5 ${language === 'ar' ? 'rotate-180' : ''}`} />
                      <span>{language === 'ar' ? 'السابق' : 'Retour'}</span>
                    </button>
                    
                    <button
                      type="button"
                      disabled={!isStepValid()}
                      onClick={handleSubmitBooking}
                      className={`px-8 py-3.5 rounded-xl font-bold cursor-pointer transition flex items-center gap-2 shadow-lg ${
                        isStepValid()
                          ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/10'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <CheckCircle className="w-5 h-5" />
                      <span>{language === 'ar' ? 'تأكيد الحجز وبعث الموعد' : 'Confirmer la réservation'}</span>
                    </button>
                  </div>
                </motion.div>
              )}

              {/* STEP 4: SUCCESS RECEIPT */}
              {step === 4 && createdBooking && (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-6 space-y-6"
                >
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-950 text-emerald-400 rounded-full mb-2 border border-emerald-900/50">
                    <CheckCircle className="w-10 h-10" />
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                      {language === 'ar' ? '🎉 تم تسجيل موعدك بنجاح في قابس!' : '🎉 Réservation confirmée !'}
                    </h3>
                    <p className="text-slate-300 max-w-lg mx-auto text-sm sm:text-base leading-relaxed">
                      {language === 'ar' 
                        ? 'يرحم والديك على ثقتك! قمنا بتسجيل حجزك بنجاح. هذا كود التتبع الخاص بيك باش تنجم تتبع حالة تليفونك وتصليحو من الدار في أي وقت.'
                        : 'Merci pour votre confiance. Voici votre code unique pour suivre l\'état de la réparation.'}
                    </p>
                  </div>

                  {/* Tracking Code Visualizer */}
                  <div className="bg-slate-900 text-white rounded-2xl p-6 max-w-md mx-auto space-y-4 border border-slate-800 shadow-xl">
                    <span className="text-xs text-slate-400 tracking-wider block uppercase">
                      {language === 'ar' ? 'رمز تتبع الهاتف الفريد' : 'CODE DE SUIVI DE RÉPARATION'}
                    </span>
                    <span className="text-3xl font-mono font-extrabold text-yellow-400 block tracking-widest bg-slate-950 py-3 rounded-xl border border-slate-800">
                      {createdBooking.id}
                    </span>
                    <div className="text-left text-xs space-y-2 border-t border-slate-800 pt-3 text-slate-300 font-sans">
                      <div className="flex justify-between">
                        <span>{language === 'ar' ? 'الحريف:' : 'Client :'}</span>
                        <span className="font-bold text-white">{createdBooking.customerName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{language === 'ar' ? 'الهاتف:' : 'Téléphone :'}</span>
                        <span className="font-mono text-white">{createdBooking.customerPhone}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{language === 'ar' ? 'الجهاز:' : 'Appareil :'}</span>
                        <span className="font-bold text-white">{createdBooking.phoneBrand} {createdBooking.phoneModel}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{language === 'ar' ? 'التكلفة التقريبية:' : 'Prix Indicatif :'}</span>
                        <span className="font-bold text-emerald-400">{createdBooking.estimatedPrice} د.ت</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{language === 'ar' ? 'الموعد المفضل:' : 'Rendez-vous :'}</span>
                        <span className="font-bold text-white">{createdBooking.preferredDate} ({createdBooking.preferredTimeSlot})</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    {language === 'ar' 
                      ? '💡 نصيحة: انسخ هذا الرمز لتبحث به لاحقاً في خانة التتبع. تنجم زادة تدخل للـ Back-Office باش تشوف كيفاش الفنيين يبدلو الحالة وتشوف التغيير المباشر.'
                      : 'Astuce : Copiez ce code de suivi. Allez dans le Back-Office pour tester l\'évolution de l\'état de réparation.'}
                  </p>

                  <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTrackCode(createdBooking.id);
                        const found = bookings.find(b => b.id === createdBooking.id);
                        if (found) setTrackedBooking(found);
                        else setTrackedBooking(createdBooking);
                        
                        // Scroll to tracking result
                        setTimeout(() => {
                          const elem = document.getElementById('tracking-result');
                          elem?.scrollIntoView({ behavior: 'smooth' });
                        }, 100);
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-xl cursor-pointer transition shadow-md shadow-blue-600/10 text-sm"
                    >
                      {language === 'ar' ? 'تتبع حالة هذا الطلب توا 🔍' : 'Suivre l\'état de ma demande 🔍'}
                    </button>
                    
                    <button
                      type="button"
                      onClick={resetForm}
                      className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3 rounded-xl cursor-pointer transition text-sm"
                    >
                      {language === 'ar' ? 'حجز موعد جديد' : 'Nouveau rendez-vous'}
                    </button>
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </div>
        </section>

        {/* Live Track Result Section (Anchor) */}
        <AnimatePresence>
          {trackedBooking && (
            <motion.div
              id="tracking-result"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 mb-16 scroll-mt-24"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
                <div>
                  <span className="text-xs text-slate-400 tracking-wider uppercase block">
                    {language === 'ar' ? 'تتبع حالة الصيانة المباشر' : 'SUIVI EN DIRECT'}
                  </span>
                  <h3 className="text-2xl font-mono font-extrabold text-blue-400">
                    {trackedBooking.id}
                  </h3>
                </div>
                <button
                  onClick={() => setTrackedBooking(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕ {language === 'ar' ? 'إغلاق التتبع' : 'Fermer'}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Visual horizontal/vertical timeline */}
                <div className="lg:col-span-8 space-y-6">
                  <h4 className="font-bold text-lg text-white mb-2">
                    {language === 'ar' ? 'مراحل تقدم الإصلاح:' : 'Étapes d\'avancement de la réparation :'}
                  </h4>

                  {/* Horizontal visual progress bar */}
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-8 relative">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-emerald-500 h-full transition-all duration-500"
                      style={{ width: `${getStatusDetails(trackedBooking.status).percent}%` }}
                    ></div>
                  </div>

                  {/* Detailed vertical list */}
                  <div className="space-y-6 relative border-l-2 border-slate-800 mr-4 ml-4 pl-6 pr-6">
                    {/* Status 1: Received */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        trackedBooking.status !== 'cancelled' ? 'bg-emerald-500 ring-4 ring-emerald-500/20' : 'bg-slate-600'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '1. تسجيل وتلقي الطلب في النظام' : '1. Commande reçue et enregistrée'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'تمت جدولة موعد مبدئي واستلام الرمز.' : 'Demande enregistrée sur la plateforme.'}
                      </p>
                    </div>

                    {/* Status 2: Diagnosing */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        ['diagnosing', 'repairing', 'ready', 'delivered'].includes(trackedBooking.status) 
                          ? 'bg-emerald-500 ring-4 ring-emerald-500/20' 
                          : 'bg-slate-700'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '2. التشخيص الفني وتحديد القطع' : '2. Diagnostic technique de la panne'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'يقوم الفني بفتح الهاتف وفحص المكونات التالفة بدقة.' : 'Le technicien examine minutieusement les composants.'}
                      </p>
                    </div>

                    {/* Status 3: Repairing */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        ['repairing', 'ready', 'delivered'].includes(trackedBooking.status) 
                          ? 'bg-emerald-500 ring-4 ring-emerald-500/20' 
                          : 'bg-slate-700'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '3. المباشرة في الصيانة وتغيير قطع الغيار' : '3. Travaux de صيانة en cours'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'تفكيك القطع واستبدالها بشاشات أو بطاريات أصلية معتمدة.' : 'Soudure ou changement d\'écran/batterie.'}
                      </p>
                    </div>

                    {/* Status 4: Ready for Pickup */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        ['ready', 'delivered'].includes(trackedBooking.status) 
                          ? 'bg-emerald-500 ring-4 ring-emerald-500/20' 
                          : 'bg-slate-700'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '4. فحص الجودة والهاتف جاهز للتسليم' : '4. Contrôle qualité et appareil prêt'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'تم إصلاح العطل واجتياز اختبار اللمس، الشحن والبطارية بنجاح.' : 'Tests effectués avec succès. Appareil prêt.'}
                      </p>
                    </div>

                    {/* Status 5: Delivered */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        trackedBooking.status === 'delivered' ? 'bg-emerald-500 ring-4 ring-emerald-500/20' : 'bg-slate-700'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '5. استلام الهاتف من طرف الحريف والضمان' : '5. Remise de l\'appareil & Garantie'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'تم التسليم وتفعيل كود الضمان الموثق صلب خوادمنا.' : 'Remise en main propre et activation de la garantie.'}
                      </p>
                    </div>
                  </div>

                  {trackedBooking.status === 'cancelled' && (
                    <div className="bg-red-950/40 border border-red-900/50 rounded-2xl p-4 mt-6 flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <h5 className="font-bold text-red-400 text-sm">{language === 'ar' ? 'حالة مخصصة: ملغى' : 'Commande Annulée'}</h5>
                        <p className="text-xs text-red-300 mt-1">
                          {language === 'ar' ? 'تم إلغاء طلب الصيانة هذا بالاتفاق مع العميل أو لتعذر الإصلاح.' : 'La réparation a été interrompue.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Info Card on tracking side panel */}
                <div className="lg:col-span-4 bg-slate-800/50 p-6 rounded-2xl border border-slate-800 space-y-4">
                  <h4 className="font-bold text-base text-white border-b border-slate-800 pb-2 flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-blue-400" />
                    <span>{language === 'ar' ? 'بطاقة ملخص الصيانة:' : 'Fiche Récapitulative :'}</span>
                  </h4>

                  <div className="space-y-3 text-xs text-slate-300">
                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'الاسم واللقب:' : 'Nom du client :'}</span>
                      <span className="font-bold text-sm text-white">{trackedBooking.customerName}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'نوع الهاتف:' : 'Appareil :'}</span>
                      <span className="font-bold text-sm text-white">{trackedBooking.phoneBrand} {trackedBooking.phoneModel}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'العطل المسجل:' : 'Panne déclarée :'}</span>
                      <span className="font-bold text-sm text-white">
                        {language === 'ar' 
                          ? REPAIR_ISSUES.find(i => i.id === trackedBooking.issueType)?.nameAr || trackedBooking.issueType
                          : REPAIR_ISSUES.find(i => i.id === trackedBooking.issueType)?.nameFr || trackedBooking.issueType}
                      </span>
                    </div>

                    {trackedBooking.description && (
                      <div>
                        <span className="text-slate-400 block">{language === 'ar' ? 'ملاحظة الحريف:' : 'Détails client :'}</span>
                        <p className="italic text-slate-300 bg-slate-900/50 p-2.5 rounded border border-slate-800 mt-1">
                          "{trackedBooking.description}"
                        </p>
                      </div>
                    )}

                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'الموقع الجغرافي:' : 'Localisation :'}</span>
                      <span className="font-bold text-sm text-white">
                        {TUNISIAN_GOVERNORATES.find(g => g.id === trackedBooking.governorate)?.nameAr || trackedBooking.governorate} - {trackedBooking.city}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-slate-400 block">{language === 'ar' ? 'السعر النهائي:' : 'Tarif Final :'}</span>
                      <span className="text-xl font-bold text-emerald-400">
                        {trackedBooking.actualPrice || trackedBooking.estimatedPrice} د.ت
                      </span>
                    </div>

                    {trackedBooking.notes && (
                      <div className="pt-2 border-t border-slate-800">
                        <span className="text-yellow-400 block font-bold mb-1">
                          {language === 'ar' ? '✍️ ملاحظات الفني:' : '✍️ Note du technicien :'}
                        </span>
                        <p className="text-slate-300 bg-yellow-500/5 p-2 rounded border border-yellow-500/10 text-[11px] leading-relaxed">
                          {trackedBooking.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Core Services catalog */}
        <section className="mb-16">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-white">
              {language === 'ar' ? 'خدماتنا الاحترافية المعتمدة' : 'Nos services de صيانة certifiés'}
            </h2>
            <p className="text-slate-400 mt-2">
              {language === 'ar'
                ? 'نوفر لك حلول صيانة لجميع أنواع الهواتف الذكية مع قطع غيار ممتازة تحت إشراف طاقم هندسي تونسي كفء.'
                : 'Des solutions de réparation complètes sous la supervision de techniciens tunisiens qualifiés.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 hover:border-slate-700 hover:bg-slate-900 transition-all duration-300">
              <div className="w-12 h-12 rounded-xl bg-blue-950/55 text-blue-400 border border-blue-900/50 flex items-center justify-center mb-4">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'استبدال الشاشات' : 'Écrans Tactiles'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'شاشات أوليد وشاشات أصلية متوفرة لجميع الموديلات مع ميزة نقل البصمة ومستشعر الضوء.'
                  : 'Écrans OLED, LCD certifiés d\'origine avec transfert de technologie d\'affichage True Tone.'}
              </p>
            </div>

            <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 hover:border-slate-700 hover:bg-slate-900 transition-all duration-300">
              <div className="w-12 h-12 rounded-xl bg-amber-950/55 text-amber-400 border border-amber-900/50 flex items-center justify-center mb-4">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'تجديد البطاريات' : 'Batteries d\'Origine'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'نستخدم بطاريات أصلية ذات كفاءة 100% لتستعيد عمر تشغيل هاتفك الحقيقي مع حماية من الحرارة.'
                  : 'Batteries hautes performances garantissant une autonomie conforme aux normes du fabricant.'}
              </p>
            </div>

            <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 hover:border-slate-700 hover:bg-slate-900 transition-all duration-300">
              <div className="w-12 h-12 rounded-xl bg-red-950/55 text-red-400 border border-red-900/50 flex items-center justify-center mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'لحام الميكروسكوب واللوحة الأم' : 'Micro-Soudure Carte Mère'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'إصلاح أعطال الشحن والشبكة المعقدة على اللوحة الأم (Carte Mère) مجهرياً بضمان صيانة ممتاز.'
                  : 'Soudure de puces de gestion de charge, circuit réseau et pannes d\'allumage complexes.'}
              </p>
            </div>

            <div className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 hover:border-slate-700 hover:bg-slate-900 transition-all duration-300">
              <div className="w-12 h-12 rounded-xl bg-purple-950/55 text-purple-400 border border-purple-900/50 flex items-center justify-center mb-4">
                <Settings className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'سوفتوير وفك حظر الشبكات' : 'Flashage & Déblocage'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'تحديث برمجيات الهاتف، وتجاوز حظر الشبكات وحسابات آيكلاود وجوجل، واستعادة البيانات التالفة.'
                  : 'Flashage, mise à jour système, contournement de comptes et récupération de données.'}
              </p>
            </div>
          </div>

          {/* Core Services Section Repeat CTA */}
          <div className="text-center mt-12">
            <a 
              href="#booking-section" 
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-8 py-4 rounded-xl text-sm sm:text-base shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30 transform hover:-translate-y-0.5 transition-all duration-300"
            >
              <span>{language === 'ar' ? 'احجز موعد صيانة تليفونك توا 📅' : 'Réserver mon créneau de réparation maintenant 📅'}</span>
            </a>
          </div>
        </section>

        {/* Pricing Table Reference Slider / Showcase */}
        <section className="mb-16 bg-gradient-to-tr from-slate-900 to-blue-900 text-white rounded-3xl p-8 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-2xl sm:text-3xl font-extrabold">
                {language === 'ar' ? 'أسعار صيانة مدروسة ومكشوفة!' : 'Tarifs transparents et clairs'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {language === 'ar'
                  ? 'نحن نؤمن بالشفافية الكاملة. لا توجد رسوم مخفية. يتم إعلامك بالسعر النهائي قبل لمس الهاتف وتوافق عليه مسبقاً.'
                  : 'Aucun frais caché ! Vous validez le devis final avant le début de l\'intervention de notre technicien.'}
              </p>
              <div className="pt-2">
                <a 
                  href="#booking-section"
                  className="inline-block bg-white text-slate-900 font-bold px-6 py-2.5 rounded-xl text-sm shadow hover:bg-slate-100 transition cursor-pointer"
                >
                  {language === 'ar' ? 'احجز واعرف سعرك التقديري' : 'Calculer mon devis'}
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {REPAIR_ISSUES.slice(0, 4).map((issue) => (
                <div key={issue.id} className="bg-white/10 p-4 rounded-2xl border border-white/10">
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-sm text-white">
                      {language === 'ar' ? issue.nameAr : issue.nameFr}
                    </span>
                    <span className="text-yellow-400 font-mono font-bold text-sm">
                      {issue.basePrice} د.ت
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-2 flex justify-between">
                    <span>{language === 'ar' ? 'الوقت المقدر:' : 'Temps :'}</span>
                    <span>{language === 'ar' ? issue.estimatedTimeAr : issue.estimatedTimeFr}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions (FAQ) Accordion */}
        <section className="mb-16 max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center justify-center gap-2">
              <HelpCircle className="w-6 h-6 text-blue-400" />
              <span>{language === 'ar' ? 'الأسئلة الأكثر شيوعاً' : 'Questions Fréquentes (FAQ)'}</span>
            </h2>
            <p className="text-slate-400 text-sm mt-2">
              {language === 'ar' ? 'كل ما تحتاج لمعرفته حول خدمات الصيانة والضمان والتوصيل في تونس.' : 'Tout savoir sur nos services de صيانة de téléphones.'}
            </p>
          </div>

          <div className="space-y-4">
            {FAQ_ITEMS.map((item, index) => (
              <details 
                key={index} 
                className="group bg-slate-900/60 rounded-2xl border border-slate-800 p-5 hover:border-slate-700 hover:bg-slate-900 transition-all duration-300 [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex items-center justify-between cursor-pointer focus:outline-none list-none">
                  <h3 className="font-bold text-white text-sm sm:text-base pr-4">
                    {language === 'ar' ? item.qAr : item.qFr}
                  </h3>
                  <span className="shrink-0 transition duration-300 group-open:-rotate-180 bg-slate-950 p-1.5 rounded-full text-slate-400 border border-slate-800 group-open:bg-blue-600 group-open:text-white group-open:border-blue-500">
                    <ChevronLeft className={`w-4 h-4 ${language === 'ar' ? '' : 'rotate-180'}`} />
                  </span>
                </summary>
                <p className="mt-4 text-slate-300 text-xs sm:text-sm leading-relaxed border-t pt-4 border-slate-800/80">
                  {language === 'ar' ? item.aAr : item.aFr}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Customer Reviews Testimonials */}
        <section className="mb-16">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              {language === 'ar' ? 'ماذا يقول حرفاؤنا في تونس؟' : 'Témoignages de nos clients'}
            </h2>
            <p className="text-slate-400 text-sm mt-1">
              {language === 'ar' ? 'آراء حقيقية لحرفاء جربوا خدمة صيانة الهواتف المعتمدة.' : 'Avis réels de clients ayant testé notre service.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, idx) => (
              <div key={idx} className="bg-slate-900/60 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between hover:border-slate-700 hover:bg-slate-900 transition-all duration-300">
                <div>
                  <div className="flex gap-1 mb-3">
                    {[...Array(t.stars)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <p className="text-slate-300 text-xs sm:text-sm italic leading-relaxed mb-4">
                    "{language === 'ar' ? t.commentAr : t.commentFr}"
                  </p>
                </div>

                <div className="border-t pt-4 border-slate-800/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-950 flex items-center justify-center font-bold text-slate-400 shrink-0 border border-slate-800">
                    {t.name.split(' ')[0][0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">{t.name}</h4>
                    <span className="text-[10px] text-slate-500 block">{language === 'ar' ? t.roleAr : t.roleFr}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Home Collection Steps Block */}
        <section className="bg-blue-600 text-white rounded-3xl p-8 sm:p-12 text-center space-y-6 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-24 h-24 bg-white/5 rounded-full blur-xl"></div>
          <div className="absolute bottom-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-xl"></div>

          <h3 className="text-2xl sm:text-3xl font-extrabold max-w-xl mx-auto">
            {language === 'ar' ? 'لا تملك الوقت للتنقل؟ نحن نأتي إليك!' : 'Pas le temps de vous déplacer ?'}
          </h3>
          <p className="text-blue-100 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            {language === 'ar'
              ? 'نقوم بإرسال مندوب تجميع مرخص إلى باب بيتك أو عملك في تونس، يستلم الهاتف ويرجعه إليك مصلحاً ومغلفاً مع شهادة الضمان.'
              : 'Notre coursier partenaire se déplace à votre domicile ou bureau pour récupérer votre mobile et vous le ramener réparé.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 text-left" dir="ltr">
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">01</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'حجز الموعد أونلاين' : 'Réservation en ligne'}
              </p>
            </div>
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">02</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'مندوبنا يستلم الهاتف' : 'Le coursier récupère l\'appareil'}
              </p>
            </div>
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">03</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'استلام الهاتف مصلحاً ومضموناً' : 'Retour de l\'appareil réparé'}
              </p>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12 border-t border-slate-800 text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div className="space-y-4">
              <h3 className="font-extrabold text-white text-lg tracking-wider">
                {language === 'ar' ? '🇹🇳 تصليح الهواتف تونس' : '🇹🇳 Tunisie Phone Repair'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'المنصة التونسية الرائدة في تقييم وحجز مواعيد صيانة الهواتف الذكية مع الفحص والتأمين المباشر وضمانات ممتدة.'
                  : 'Leader tunisien de la réservation de صيانة mobile en ligne avec devis transparents et pièces d\'origine.'}
              </p>
            </div>

            <div>
              <h4 className="font-bold text-white mb-4">{language === 'ar' ? 'الولايات المغطاة' : 'Zones de Services'}</h4>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                <li>• {language === 'ar' ? 'تونس الكبرى' : 'Grand Tunis'}</li>
                <li>• {language === 'ar' ? 'سوسة والمنستير' : 'Sousse & Monastir'}</li>
                <li>• {language === 'ar' ? 'صفاقس' : 'Sfax'}</li>
                <li>• {language === 'ar' ? 'بنزرت' : 'Bizerte'}</li>
                <li>• {language === 'ar' ? 'نابل والحمامات' : 'Nabeul & Hammamet'}</li>
                <li>• {language === 'ar' ? 'القيروان' : 'Kairouan'}</li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-white mb-4">{language === 'ar' ? 'اتصل بنا' : 'Contact Support'}</h4>
              <ul className="space-y-2 text-xs">
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-mono">+216 71 888 999 / +216 98 123 456</span>
                </li>
                <li>📍 {language === 'ar' ? 'نهج الهادي نويرة، المنار 2، تونس العاصمة' : 'Rue Hédi Nouira, El Manar 2, Tunis'}</li>
                <li>✉️ support@tounesrepair.tn</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <p>© {new Date().getFullYear()} Tounes Repair. {language === 'ar' ? 'جميع الحقوق محفوظة.' : 'Tous droits réservés.'}</p>
            <div className="flex gap-4">
              <button onClick={onNavigateToAdmin} className="text-slate-400 hover:text-white cursor-pointer transition">
                {language === 'ar' ? 'لوحة التحكم (الإدارة)' : 'Administration'}
              </button>
              <span>•</span>
              <a href="#booking-section" className="text-slate-400 hover:text-white transition">
                {language === 'ar' ? 'شروط الصيانة والضمان' : 'CGU de réparation'}
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
