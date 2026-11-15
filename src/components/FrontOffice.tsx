/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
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
  ExternalLink,
  Menu,
  X,
  ArrowUp,
  Zap,
  Battery,
  Droplets,
  Camera,
  Volume2,
  Cpu,
  Sun,
  Moon
} from 'lucide-react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { Booking, Language, RepairStatus } from '../types';
import { TUNISIAN_GOVERNORATES, PHONE_BRANDS, BRAND_MODELS, REPAIR_ISSUES, FAQ_ITEMS, TESTIMONIALS } from '../data';
import { useTheme } from '../contexts/ThemeContext';
import { usePricesStore } from '../store/pricesStore';

interface FrontOfficeProps {
  language: Language;
  onBookingCreated: (booking: Booking) => void;
  bookings: Booking[];
  onNavigateToAdmin: () => void;
}

const TIME_SLOTS = [
  { id: '09:00 - 11:00', labelAr: 'الضحوة', labelFr: 'Matin' },
  { id: '11:00 - 13:00', labelAr: 'الظهر', labelFr: 'Midi' },
  { id: '14:00 - 16:00', labelAr: 'بعد الضهر', labelFr: 'Après-midi' },
  { id: '16:00 - 18:00', labelAr: 'العشية', labelFr: 'Soir' },
];

const WIZARD_STEPS = [
  { num: 1, ar: 'تليفونك', fr: 'Appareil' },
  { num: 2, ar: 'العطبة', fr: 'Panne' },
  { num: 3, ar: 'الميعاد', fr: 'Rendez-vous' },
  { num: 4, ar: 'خلاص!', fr: 'OK!' },
];

const getIssueIcon = (issueId: string, selected: boolean) => {
  const cls = `w-6 h-6 ${selected ? '' : 'opacity-80'}`;
  switch (issueId) {
    case 'screen': return <Smartphone className={`${cls} text-blue-400`} />;
    case 'battery': return <Battery className={`${cls} text-amber-500`} />;
    case 'charging': return <Zap className={`${cls} text-emerald-500`} />;
    case 'water_damage': return <Droplets className={`${cls} text-cyan-500`} />;
    case 'camera': return <Camera className={`${cls} text-red-400`} />;
    case 'sound': return <Volume2 className={`${cls} text-purple-400`} />;
    case 'software': return <Cpu className={`${cls} text-pink-400`} />;
    default: return <HelpCircle className={`${cls} text-slate-400`} />;
  }
};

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
  const { theme, toggleTheme } = useTheme();
  const { getPriceForIssue } = usePricesStore();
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

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showStickyCta, setShowStickyCta] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setShowScrollTop(y > 400);
      setShowStickyCta(y > 600 && step < 4);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [step]);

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
    // Use admin-configured price from Firestore (falls back to default if unavailable)
    const baseEstPrice = getPriceForIssue(selectedIssue) || 40;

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
          note: language === 'ar' ? 'الحجز تحجّز. ميعادك مسجّل.' : 'Réservation de réparation enregistrée avec succès.'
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
          ? 'نسامح، ما لقيناش طلب بهالكود. تثبّت من الكود وعوّدها (مثال: FIX-TN-38910).'
          : 'Désolé, aucun dossier trouvé avec ce code. Veuillez vérifier (ex: FIX-TN-38910).'
      );
    }
  };

  const getStatusDetails = (status: RepairStatus) => {
    const statusMap = {
      pending: {
        labelAr: 'طلبك وصل',
        labelFr: 'Reçu',
        color: 'bg-amber-100 text-amber-800 border-amber-300',
        descAr: 'سجّلنا ميعادك. نتثبّتو في البلاصة ونكلموك.',
        descFr: 'Votre demande est en cours de validation.',
        percent: 20
      },
      diagnosing: {
        labelAr: 'في التشخيص',
        labelFr: 'Diagnostic',
        color: 'bg-blue-100 text-blue-800 border-blue-300',
        descAr: 'الفني فتح تليفونك وينقّر على العطب وين بالضبط.',
        descFr: 'Le technicien inspecte votre téléphone.',
        percent: 45
      },
      repairing: {
        labelAr: 'في التصليح',
        labelFr: 'En Réparation',
        color: 'bg-purple-100 text-purple-800 border-purple-300',
        descAr: 'الفني شادي على تليفونك، يبدّل القطع العاطبة.',
        descFr: 'Nous remplaçons actuellement les pièces défectueuses.',
        percent: 70
      },
      ready: {
        labelAr: 'جاهز',
        labelFr: 'Prêt',
        color: 'bg-green-100 text-green-800 border-green-300',
        descAr: 'تليفونك تصلّح وجاهز. أجي خذو.',
        descFr: 'Votre appareil est réparé ! Vous pouvez venir le récupérer.',
        percent: 90
      },
      delivered: {
        labelAr: 'تسلّمو',
        labelFr: 'Livré',
        color: 'bg-gray-100 text-gray-800 border-gray-300',
        descAr: 'الحريف تسلّم تليفونو مع الضمان المكتوب.',
        descFr: 'Appareil récupéré par le client avec garantie.',
        percent: 100
      },
      cancelled: {
        labelAr: 'ملغّى',
        labelFr: 'Annulé',
        color: 'bg-red-100 text-red-800 border-red-300',
        descAr: 'الطلب تلغّى — إمّا حسب رغبة الحريف أو ما لقيناش القطعة.',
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
    <div className={`min-h-screen front-office ${theme === 'light' ? 'theme-light bg-slate-50 text-slate-900' : 'theme-dark bg-slate-950 text-slate-100'}`} data-theme={theme} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Promo Banner / Tunisian Flag Theme Accent */}
      <div className="relative overflow-hidden bg-gradient-to-r from-red-700 via-red-600 to-red-700 text-white py-2.5 px-4 text-center text-xs font-bold tracking-wide flex items-center justify-center gap-2">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.15),transparent_60%)]" />
        <span className="relative inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
        <Sparkles className="relative h-3.5 w-3.5 shrink-0 text-yellow-200" />
        <span className="relative">
          {language === 'ar'
            ? 'شاشة مكسّرة؟ نصّلحها في 60 دقيقة — وإلاّ ما تدفعش مليم. بقاو 2 بلايص بس اليوم.'
            : 'Écran cassé ? Réparé en 60 minutes — ou c\'est gratuit. Plus que 2 créneaux aujourd\'hui.'}
        </span>
      </div>

      {/* Hero Header */}
      <header className="relative overflow-hidden mesh-bg bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 text-white pb-32 pt-6">
        {/* Ambient grid */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid-overlay opacity-60" />

        {/* Transparent Brand Navbar */}
        <div className="relative border-b border-white/5 backdrop-blur-xl bg-slate-950/40 mb-8 sticky top-0 z-40">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent" />
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
            <a href="#" className="group flex items-center gap-2.5">
              <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white shadow-[0_4px_18px_-6px_rgba(0,130,230,0.7)] ring-1 ring-blue-500/20 transition group-hover:scale-105">
                <img src="/cabine-logo.png" alt="CABINE" className="h-full w-full object-cover" style={{ objectPosition: 'center 22%' }} />
              </div>
              <div className="hidden flex-col sm:flex">
                <span className="text-sm font-black tracking-[0.2em] text-white">CABINE</span>
                <span className="text-[9px] font-semibold uppercase tracking-widest text-blue-300/80">
                  {language === 'ar' ? 'تصليح التليفونات · قابس' : 'Réparation · Gabès'}
                </span>
              </div>
            </a>

            <div className="hidden items-center gap-2 sm:flex">
              <a
                href="tel:+21655123456"
                className="flex items-center gap-2 rounded-full border border-white/5 bg-white/[0.03] px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:border-blue-400/30 hover:bg-blue-500/10 hover:text-white"
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
                  <Phone className="relative h-4 w-4 text-blue-400" />
                </span>
                <span>{language === 'ar' ? 'كلم كابين: 55 123 456' : 'Tél Cabine: +216 55 123 456'}</span>
              </a>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={language === 'ar' ? (theme === 'dark' ? 'نقّل على النهاري' : 'نقّل على الليلي') : (theme === 'dark' ? 'Mode clair' : 'Mode sombre')}
                title={language === 'ar' ? (theme === 'dark' ? 'النهاري' : 'الليلي') : (theme === 'dark' ? 'Mode clair' : 'Mode sombre')}
                className="rounded-full border border-white/5 bg-white/[0.03] p-2 text-slate-300 transition hover:border-white/10 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-400" />}
              </button>

              <a
                href="#booking-section"
                className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                {language === 'ar' ? 'احجز حالا' : 'Prendre RDV'}
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="sm:hidden p-2 rounded-xl border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white cursor-pointer transition"
              aria-label={language === 'ar' ? 'القائمة' : 'Menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="sm:hidden border-t border-slate-800/60 overflow-hidden"
              >
                <div className="px-4 py-4 space-y-3">
                  <a
                    href="tel:+21655123456"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-sm font-bold"
                  >
                    <Phone className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>+216 55 123 456</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => { toggleTheme(); setMobileMenuOpen(false); }}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-900/60 text-sm font-bold text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-400" />}
                      <span>{language === 'ar' ? (theme === 'dark' ? 'نقّل على النهاري' : 'نقّل على الليلي') : (theme === 'dark' ? 'Mode clair' : 'Mode sombre')}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase font-mono">{theme}</span>
                  </button>

                  <a
                    href="#booking-section"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-center btn-primary py-3 text-sm"
                  >
                    {language === 'ar' ? 'احجز توا' : 'Réserver maintenant'}
                  </a>
                  <button
                    type="button"
                    onClick={() => { setMobileMenuOpen(false); onNavigateToAdmin(); }}
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-slate-800 text-slate-400 text-sm font-bold cursor-pointer hover:text-white transition"
                  >
                    <Settings className="w-4 h-4" />
                    {language === 'ar' ? 'دخول الورشة' : 'Espace Atelier'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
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
                  {language === 'ar' ? '85% من التليفونات تمشي في نفس الزيارة' : '85% des téléphones repartent en 60 minutes'}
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
                    تليفونك يرجع كي طالع من الكاتالوج. <span className="text-brand-gradient">في 60 دقيقة.</span> مضمون 6 شهور. وإلاّ ننرجعلك مصاريك.
                  </>
                ) : (
                  <>
                    Votre téléphone revient comme neuf. <span className="text-brand-gradient">En 60 minutes.</span> Garanti 6 mois. Ou remboursé.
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
                  ? 'احجز في 60 ثانية. تعرف السوم قبل ما تخرج من دارك. تتبّع كل دقيقة. بلا ما تعيّط لحد. بلا لفاف.'
                  : 'Réservez en 60 secondes. Connaissez le prix avant de sortir de chez vous. Suivez chaque minute. Zéro appel. Zéro surprise.'}
              </motion.p>

              {/* Badges */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4"
              >
                <div className="glass-card card-hover flex items-center gap-3 rounded-2xl p-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-inset ring-emerald-400/20">
                    <ShieldCheck className="h-6 w-6 text-emerald-400" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-white">{language === 'ar' ? 'مضمون 6 شهور. مكتوب.' : 'Garantie 6 mois. Écrite.'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'على كل شاشة. بلا إلاّ ولا لكن.' : 'Sur chaque écran. Sans exception.'}</p>
                  </div>
                </div>

                <div className="glass-card card-hover flex items-center gap-3 rounded-2xl p-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 ring-1 ring-inset ring-blue-400/20">
                    <Clock className="h-6 w-6 text-blue-400" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-white">{language === 'ar' ? '60 دقيقة. وبس.' : '60 minutes. Point.'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'أغلب التليفونات تمشي في نفس النهار.' : 'La plupart repartent le jour même.'}</p>
                  </div>
                </div>

                <div className="glass-card card-hover col-span-2 flex items-center gap-3 rounded-2xl p-3.5 sm:col-span-1">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/15 ring-1 ring-inset ring-red-400/20">
                    <MapPin className="h-6 w-6 text-red-400" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-white">{language === 'ar' ? 'قابس وبس. حالا.' : 'Gabès seulement. Pour l\'instant.'}</h3>
                    <p className="text-[10px] text-slate-400">{language === 'ar' ? 'قبل ما نوسّعو ونعلو الأسعار.' : 'Avant qu\'on s\'agrandisse et qu\'on augmente.'}</p>
                  </div>
                </div>
              </motion.div>

              {/* Live counter & Admin Link */}
              <div className="flex flex-wrap items-center gap-2 pt-4 text-xs">
                <div className="chip chip-emerald">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="normal-case tracking-normal">
                    {language === 'ar' ? `${bookings.length + 84} تليفون تصلّح في قابس هذا الشهر` : `${bookings.length + 84} smartphones réparés à Gabès ce mois`}
                  </span>
                </div>
                <button
                  onClick={onNavigateToAdmin}
                  className="chip chip-neutral normal-case tracking-normal transition hover:border-blue-400/40 hover:bg-blue-500/10 hover:text-blue-300 cursor-pointer"
                >
                  <Settings className="h-3 w-3" />
                  <span>{language === 'ar' ? 'دخول الورشة' : 'Espace Technique'}</span>
                </button>
              </div>

              {/* Real-Time Live Slots Availability Preview */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="glass-card mt-4 space-y-3 rounded-2xl p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <span className="section-title-icon h-7 w-7">
                      <Calendar className="h-3.5 w-3.5" />
                    </span>
                    <span>
                      {language === 'ar'
                        ? 'الفنيين متاعنا 2 وبس. بقاو شوية بلايص اليوم:'
                        : 'On a 2 techniciens. Voici ce qui reste aujourd\'hui :'}
                    </span>
                  </div>
                  <span className="chip chip-red">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.9)]" />
                    {language === 'ar' ? 'الطلب عالي. ربّح وقتك.' : 'Forte demande. Réservez vite.'}
                  </span>
                </div>
              
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TIME_SLOTS.map((slot) => {
                    const avail = getSlotAvailability(getSmartDefaultDate(), slot.id);
                    return (
                      <button
                        key={slot.id}
                        onClick={() => handleSelectSlotFromHero(slot.id)}
                        className={`group relative flex h-[72px] flex-col justify-between overflow-hidden rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                          avail.isFull
                            ? 'cursor-not-allowed border-red-900/30 bg-red-950/10 opacity-50'
                            : avail.remaining === 1
                              ? 'border-amber-500/40 bg-amber-500/10 text-slate-100 ring-1 ring-amber-500/20 hover:border-amber-400 hover:bg-amber-500/15'
                              : 'border-white/10 bg-slate-950/50 text-slate-200 hover:border-blue-400/40 hover:bg-blue-500/10'
                        }`}
                        disabled={avail.isFull}
                      >
                        <span className="font-mono text-xs font-black tracking-wider text-white">{slot.id.split(' ')[0]}</span>
                        <span className="text-[10px] font-medium leading-none text-slate-400">
                          {language === 'ar' ? slot.labelAr : slot.labelFr}
                        </span>
              
                        <span className="text-[9px] font-bold">
                          {avail.isFull ? (
                            <span className="text-red-400">{language === 'ar' ? 'عبد' : 'Complet'}</span>
                          ) : avail.remaining === 1 ? (
                            <span className="inline-flex items-center justify-center gap-1 text-amber-300">
                              <span className="inline-block h-1.5 w-1.5 animate-ping rounded-full bg-amber-400" />
                              {language === 'ar' ? 'بلاصة أخيرة!' : 'Dernier!'}
                            </span>
                          ) : (
                            <span className="text-emerald-400">{language === 'ar' ? 'فايض 🟢' : '2 dispo 🟢'}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="pt-1 text-center text-[10px] text-slate-500">
                  {language === 'ar'
                    ? '💡 إضغط على أي وقت — وتحجّز في ثواني.'
                    : '💡 Cliquez sur un créneau — réservé en quelques secondes.'}
                </p>
              </motion.div>
            </div>

            {/* Quick Track & CTA Cards */}
            <div className="lg:col-span-5 relative">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="glass-card ring-glow relative overflow-hidden rounded-3xl p-6 text-white sm:p-8"
              >
                {/* Ambient glow */}
                <div aria-hidden className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-red-500/10 blur-3xl" />

                <div className="relative">
                  <h3 className="section-title mb-2 border-b border-white/5 pb-4">
                    <span className="section-title-icon">
                      <Search className="h-4 w-4" />
                    </span>
                    <span>{language === 'ar' ? 'وين وصل تليفونك؟ تعرف في 5 ثواني.' : 'Où en est votre téléphone ? Réponse en 5 sec.'}</span>
                  </h3>

                  <p className="section-subtitle mb-5 leading-relaxed">
                    {language === 'ar'
                      ? 'عندك كود التتبع؟ حطّو هنا. تشوف كل حاجة: شكون لمّو، واش دارو فيه، ومتى يجهّز.'
                      : 'Vous avez votre code ? Collez-le ici. Vous verrez chaque étape : qui l\'a touché, ce qu\'on a fait, quand il sera prêt.'}
                  </p>

                  <form onSubmit={handleTrackSearch} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      placeholder="FIX-TN-XXXXX"
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      className="input-field flex-1 text-center font-mono font-bold tracking-widest uppercase"
                      dir="ltr"
                    />
                    <button
                      type="submit"
                      className="btn-primary inline-flex items-center justify-center gap-1.5 px-5 py-3 text-sm"
                    >
                      <Search className="h-4 w-4" />
                      {language === 'ar' ? 'تبّع' : 'Suivre'}
                    </button>
                  </form>

                  <p className="mt-2 text-[10px] text-slate-500">
                    {language === 'ar'
                      ? 'جرّب مثلاً: FIX-TN-38910 أو FIX-TN-11293'
                      : 'Exemples : FIX-TN-38910 ou FIX-TN-11293'}
                  </p>

                  {trackError && (
                    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                      className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{trackError}</span>
                    </motion.div>
                  )}

                  <div className="mt-6 border-t border-white/5 pt-5 text-center">
                    <a
                      href="#booking-section"
                      className="btn-primary inline-flex w-full items-center justify-center gap-2 py-3.5 text-sm"
                    >
                      <span>{language === 'ar' ? 'احجز ميعادك توا' : 'Réserver une réparation'}</span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </a>
                    <p className="mt-2 text-[10px] text-slate-500">
                      {language === 'ar' ? 'الموقع مفتوح 24 ساعة على 24 للتحجيز في قابس' : 'Réservations ouvertes 24h/24'}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 relative z-10 pb-20">
        
        {/* Step-by-Step Booking Form Wizard */}
        <section id="booking-section" className="glass-card rounded-3xl shadow-xl overflow-hidden mb-16">
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-6 sm:p-8 border-b border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold flex items-center gap-2">
                  <Smartphone className="w-6 h-6 text-blue-400" />
                  <span>{language === 'ar' ? 'احجز ميعادك في دقيقة. بلا مكالمات. بلا انتظار.' : 'Réservez en 1 minute. Sans appel. Sans attente.'}</span>
                </h2>
                <p className="text-slate-400 text-xs mt-1">
                  {language === 'ar'
                    ? 'تجاوب على 3 أسئلة. تعرف السوم. تختار الوقت. وخلاص.'
                    : '3 questions. Vous connaissez le prix. Vous choisissez l\'heure. C\'est réglé.'}
                </p>
              </div>
              
              {/* Progress Steps Indicators */}
              <div className="w-full shrink-0 sm:w-auto sm:self-center">
                <div className="flex items-center justify-between gap-1 sm:gap-2">
                  {WIZARD_STEPS.map((s, idx) => {
                    const isDone = step > s.num || (step === 4 && s.num === 4);
                    const isActive = step === s.num;
                    const circleCls = isDone
                      ? 'wizard-step-circle wizard-step-circle-done'
                      : isActive
                        ? 'wizard-step-circle wizard-step-circle-active'
                        : 'wizard-step-circle wizard-step-circle-todo';
                    const labelCls = isDone
                      ? 'wizard-step-label-done'
                      : isActive
                        ? 'wizard-step-label-active'
                        : 'wizard-step-label-todo';
                    return (
                      <div key={s.num} className="flex flex-1 items-center gap-1 sm:gap-2">
                        <div className="flex flex-col items-center gap-1">
                          <span className={circleCls}>
                            {isDone && s.num !== 4 ? <CheckCircle className="h-4 w-4" /> : s.num}
                          </span>
                          <span className={`text-[9px] sm:text-[10px] font-bold whitespace-nowrap ${labelCls}`}>
                            {language === 'ar' ? s.ar : s.fr}
                          </span>
                        </div>
                        {idx < WIZARD_STEPS.length - 1 && (
                          <div className="relative mt-[-14px] h-[2px] flex-1 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`absolute inset-y-0 start-0 rounded-full bg-gradient-to-r from-emerald-500 to-blue-500 transition-all duration-500 ease-out ${step > s.num ? 'w-full' : 'w-0'}`}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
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
                      ? '💾 معطيات حجزك القديم مازال محفوظ عندنا — تتقدّم أو تبدا من جديد.' 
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
                  {language === 'ar' ? 'نفضّ الكل ونبدى من جديد 🔄' : 'Recommencer à zéro 🔄'}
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
                      {language === 'ar' ? '1. اختر ماركة تليفونك:' : '1. Sélectionnez la marque de votre smartphone :'}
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
                        {language === 'ar' ? '2. اختر الطراز:' : '2. Sélectionnez le modèle de l\'appareil :'}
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
                          {language === 'ar' ? 'طراز آخر...' : 'Autre modèle...'}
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
                        {language === 'ar' ? 'اكتب الطراز بيدك (مثال: Galaxy S20 Ultra):' : 'Saisissez le modèle manuellement (ex: S20 Ultra) :'}
                      </label>
                      <input
                        type="text"
                        placeholder={language === 'ar' ? 'الطراز...' : 'Modèle de l\'appareil...'}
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
                      {language === 'ar' ? '3. واش عاطب في تليفونك؟' : '3. Quel est le problème avec l\'appareil ?'}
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
                            {getIssueIcon(issue.id, selectedIssue === issue.id)}
                          </div>

                          <div className="flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-slate-200 text-base">
                                {language === 'ar' ? issue.nameAr : issue.nameFr}
                              </h4>
                              {issue.id === 'screen' && (
                                <span className="bg-emerald-900/80 border border-emerald-500 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full animate-pulse">
                                  {language === 'ar' ? 'مضمون 6 شهور!' : 'Garantie Premium 6 Mois !'}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-500" />
                                <span>{language === 'ar' ? issue.estimatedTimeAr : issue.estimatedTimeFr}</span>
                              </span>
                              <span className="font-bold text-blue-400">
                                {language === 'ar' ? `السوم يبدأ من: ~ ${getPriceForIssue(issue.id)} د.ت` : `Prix estimé dès: ~ ${getPriceForIssue(issue.id)} TND`}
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
                      {language === 'ar' ? 'زيد تفاصيل على العطب (اختياري):' : 'Détails supplémentaires ou symptômes (optionnel) :'}
                    </label>
                    <textarea
                      placeholder={language === 'ar' ? 'مثال: الشاشة مكسّرة لكن اللمسة خدّامة...' : 'Ex: L\'écran est cassé mais le tactile fonctionne...'}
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
                    {language === 'ar' ? '4. معلومتك باش نتصّيلو عليك:' : '4. Informations de contact et rendez-vous :'}
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Customer Name */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'الإسم واللّقب:' : 'Nom & Prénom complet :'}</span>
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
                        <span>{language === 'ar' ? 'رقم التليفون (8 أرقام):' : 'Numéro de téléphone tunisien (8 chiffres) :'}</span>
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
                        {language === 'ar' ? 'نقبلو أرقام اتصالات تونس، أوريدو وأورنج (تبدا بـ 9، 5، 2، 4)' : 'Opérateurs acceptés : Tunisie Télécom, Ooredoo, Orange.'}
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
                              ? '📍 حالا في قابس وبس!' 
                              : '📍 Uniquement disponible à Gabès actuellement !'}
                          </p>
                          <p className="opacity-90 mt-0.5 leading-relaxed text-[11px]">
                            {language === 'ar'
                              ? 'بداينا في قابس باش نضمنو خدمة سريعة ومتقّنة، ونوسّعو لبقية الولايات على قريب.'
                              : 'Nous démarrons à Gabès pour assurer un service d\'excellence ultra-rapide. Extension nationale imminente.'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* City/District */}
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-300 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-500" />
                        <span>{language === 'ar' ? 'المدينة / المعتمدية في قابس بالضبط:' : 'Ville / Délégation à Gabès :'}</span>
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
                        <span>{language === 'ar' ? 'تاريخ الميعاد اللي يعجبك:' : 'Date préférée du rendez-vous :'}</span>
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
                          <span>{language === 'ar' ? 'البلايص الفايضين في الورشة:' : 'Créneaux horaires disponibles à l\'atelier :'}</span>
                        </label>
                        <span className="text-[10px] font-bold bg-blue-950 border border-blue-900/50 text-blue-400 px-2.5 py-0.5 rounded-full">
                          {language === 'ar' ? 'الطاقم: 2 فنيين في كل فترة' : 'Capacité : 2 techniciens simultanés'}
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
                                        {language === 'ar' ? 'عبد (0 بلايص)' : 'Complet (0 dispo)'}
                                      </span>
                                    </>
                                  ) : availability.count === 1 ? (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                                      <span className={isSelected ? 'text-white' : 'text-amber-400 font-extrabold'}>
                                        {language === 'ar' ? 'فني واحد فياض' : '1 tech libre'}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                      <span className={isSelected ? 'text-blue-50' : 'text-emerald-400 font-extrabold'}>
                                        {language === 'ar' ? 'فايض (2 بلايص)' : '2 tech libres'}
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
                          {language === 'ar' ? '⚠️ اختر تاريخ أولاً باش نوريوك البلايص الفايضين.' : '⚠️ Veuillez choisir une date ci-dessus pour afficher la disponibilité de nos techniciens.'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Cost Summary Notice */}
                  <div className="bg-blue-950/40 border border-blue-900/50 rounded-2xl p-4 flex items-start gap-3 mt-6">
                    <DollarSign className="w-6 h-6 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-blue-300 text-sm">
                        {language === 'ar' ? 'السوم اللي تشوفو هو نفسو اللي تدفعو.' : 'Le prix affiché est le prix que vous payez.'}
                      </h4>
                      <p className="text-xs text-blue-400 mt-0.5 leading-relaxed">
                        {language === 'ar'
                          ? 'ما نلمسوش تليفونك قبل ما توافق على السوم. وإذا طلع أعلى، إنت اللي تختار: نكمّلو أو نوقفو. بلا ضغط.'
                          : 'On ne touche pas à votre téléphone avant votre accord. Si le prix dépasse l\'estimation, vous choisissez : on continue ou on arrête. Zéro pression.'}
                      </p>
                    </div>
                  </div>

                  {/* Reassurance Badges near CTA */}
                  <div className="flex flex-wrap items-center justify-center gap-4 py-3 border-t border-slate-800/80 text-[11px] text-slate-400 mt-6">
                    <span className="flex items-center gap-1 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{language === 'ar' ? 'مضمون 6 شهور. مكتوب.' : 'Garantie 6 mois. Écrite.'}</span>
                    </span>
                    <span className="text-slate-700">•</span>
                    <span className="flex items-center gap-1 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      <span>{language === 'ar' ? '60 دقيقة. أو أقل.' : '60 minutes. Ou moins.'}</span>
                    </span>
                    <span className="text-slate-700">•</span>
                    <span className="flex items-center gap-1 font-semibold">
                      <CheckCircle className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{language === 'ar' ? 'التشخيص ببلاش. 100%.' : 'Diagnostic gratuit. 100%.'}</span>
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
                      <span>{language === 'ar' ? 'ثبّت الحجز وابعث الميعاد' : 'Confirmer la réservation'}</span>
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
                  className="space-y-6 py-6 text-center"
                >
                  <div className="relative inline-flex items-center justify-center">
                    <div aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-emerald-500/30 blur-xl" />
                    <div className="relative inline-flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-2xl shadow-emerald-500/40 ring-4 ring-emerald-500/20">
                      <CheckCircle className="h-10 w-10" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-2xl font-extrabold text-white sm:text-3xl">
                      {language === 'ar' ? 'تمام! ميعادك تحجّز. تليفونك في متاعنا.' : 'C\'est réservé ! Votre téléphone est entre de bonnes mains.'}
                    </h3>
                    <p className="mx-auto max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
                      {language === 'ar'
                        ? 'ربي يخليك على الثقة. هذا كود التتبع. حطّو عندك. وكل ما تحب تعرف وين وصل تليفونك، ادخل بيه.'
                        : 'Merci pour votre confiance. Voici votre code unique. Gardez-le. Chaque fois que vous voulez savoir où en est votre téléphone, entrez-le.'}
                    </p>
                  </div>

                  {/* Tracking Code Visualizer */}
                  <div className="glass-card ring-glow mx-auto max-w-md space-y-4 overflow-hidden rounded-2xl p-6 text-white">
                    <span className="chip chip-amber mx-auto">
                      {language === 'ar' ? 'كود تتبع التليفون' : 'Code de suivi unique'}
                    </span>
                    <div className="relative overflow-hidden rounded-xl border border-yellow-500/30 bg-gradient-to-br from-yellow-500/10 via-slate-950 to-yellow-500/5 p-4">
                      <div aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_8px,rgba(250,204,21,0.04)_8px,rgba(250,204,21,0.04)_16px)]" />
                      <span className="relative block text-center font-mono text-2xl font-black tracking-[0.2em] text-yellow-300 sm:text-3xl">
                        {createdBooking.id}
                      </span>
                    </div>
                    <div className="space-y-2 border-t border-white/5 pt-3 text-start text-xs text-slate-300">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{language === 'ar' ? 'الحريف:' : 'Client :'}</span>
                        <span className="font-bold text-white">{createdBooking.customerName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{language === 'ar' ? 'التليفون:' : 'Téléphone :'}</span>
                        <span className="font-mono text-white" dir="ltr">{createdBooking.customerPhone}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{language === 'ar' ? 'الطراز:' : 'Appareil :'}</span>
                        <span className="font-bold text-white">{createdBooking.phoneBrand} {createdBooking.phoneModel}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{language === 'ar' ? 'السوم التقريبي:' : 'Prix indicatif :'}</span>
                        <span className="chip chip-emerald !text-sm">{createdBooking.estimatedPrice} د.ت</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">{language === 'ar' ? 'الميعاد:' : 'Rendez-vous :'}</span>
                        <span className="font-bold text-white">{createdBooking.preferredDate} <span className="chip chip-blue">{createdBooking.preferredTimeSlot}</span></span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    {language === 'ar'
                      ? '💡 حطّ الكود عندك. كل ما تحب تعرف وين وصل تليفونك، ادخل بيه في خانة التتبع.'
                      : 'Astuce : gardez ce code. Il vous donne accès au suivi en temps réel à tout moment.'}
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
                      {language === 'ar' ? 'تبّع الطلب هذا توا 🔍' : 'Suivre l\'état de ma demande 🔍'}
                    </button>
                    
                    <button
                      type="button"
                      onClick={resetForm}
                      className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3 rounded-xl cursor-pointer transition text-sm"
                    >
                      {language === 'ar' ? 'احجز ميعاد جديد' : 'Nouveau rendez-vous'}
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
                    {language === 'ar' ? 'التتبع المباشر للتصليح' : 'SUIVI EN DIRECT'}
                  </span>
                  <h3 className="text-2xl font-mono font-extrabold text-blue-400">
                    {trackedBooking.id}
                  </h3>
                </div>
                <button
                  onClick={() => setTrackedBooking(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕ {language === 'ar' ? 'نقفل' : 'Fermer'}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Visual horizontal/vertical timeline */}
                <div className="lg:col-span-8 space-y-6">
                  <h4 className="font-bold text-lg text-white mb-2">
                    {language === 'ar' ? 'مراحل التصليح:' : 'Étapes d\'avancement de la réparation :'}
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
                        {language === 'ar' ? '1. الطلب دخل في النظام' : '1. Commande reçue et enregistrée'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'حددنا ميعاد أولي وتسلّمت الكود.' : 'Demande enregistrée sur la plateforme.'}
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
                        {language === 'ar' ? '2. التشخيص وتحديد القطع' : '2. Diagnostic technique de la panne'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'الفني يفتح التليفون وينقّر على القطع العاطبة.' : 'Le technicien examine minutieusement les composants.'}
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
                        {language === 'ar' ? '3. التصليح وتبديل قطع الغيار' : '3. Travaux de صيانة en cours'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'نفضّو القطع العاطبة ونبدّلها بشاشات أو بطاريات أصلية.' : 'Soudure ou changement d\'écran/batterie.'}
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
                        {language === 'ar' ? '4. فحص الجودة والتليفون يجهّز' : '4. Contrôle qualité et appareil prêt'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'العطب تصلّح، واللمسة والشحن والبطارية كله عدّى الاختبار.' : 'Tests effectués avec succès. Appareil prêt.'}
                      </p>
                    </div>

                    {/* Status 5: Delivered */}
                    <div className="relative">
                      <div className={`absolute top-0 w-5 h-5 rounded-full border-4 border-slate-900 -left-8.5 -right-8.5 ${
                        trackedBooking.status === 'delivered' ? 'bg-emerald-500 ring-4 ring-emerald-500/20' : 'bg-slate-700'
                      }`}></div>
                      <div className="font-bold text-sm text-white">
                        {language === 'ar' ? '5. تسلّم التليفون مع الضمان' : '5. Remise de l\'appareil & Garantie'}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {language === 'ar' ? 'الحريف تسلّم تليفونو وكود الضمان فعّل في خوادمنا.' : 'Remise en main propre et activation de la garantie.'}
                      </p>
                    </div>
                  </div>

                  {trackedBooking.status === 'cancelled' && (
                    <div className="bg-red-950/40 border border-red-900/50 rounded-2xl p-4 mt-6 flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <h5 className="font-bold text-red-400 text-sm">{language === 'ar' ? 'الطلب ملغّى' : 'Commande Annulée'}</h5>
                        <p className="text-xs text-red-300 mt-1">
                          {language === 'ar' ? 'الطلب هذا تلغّى — إمّا ما عجبكش أو ما لقيناش القطعة.' : 'La réparation a été interrompue.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Info Card on tracking side panel */}
                <div className="lg:col-span-4 bg-slate-800/50 p-6 rounded-2xl border border-slate-800 space-y-4">
                  <h4 className="font-bold text-base text-white border-b border-slate-800 pb-2 flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-blue-400" />
                    <span>{language === 'ar' ? 'ملخّص التصليح:' : 'Fiche Récapitulative :'}</span>
                  </h4>

                  <div className="space-y-3 text-xs text-slate-300">
                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'الإسم واللّقب:' : 'Nom du client :'}</span>
                      <span className="font-bold text-sm text-white">{trackedBooking.customerName}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'نوع التليفون:' : 'Appareil :'}</span>
                      <span className="font-bold text-sm text-white">{trackedBooking.phoneBrand} {trackedBooking.phoneModel}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 block">{language === 'ar' ? 'العطب اللي سجّلته:' : 'Panne déclarée :'}</span>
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
                      <span className="text-slate-400 block">{language === 'ar' ? 'وين ساكن:' : 'Localisation :'}</span>
                      <span className="font-bold text-sm text-white">
                        {TUNISIAN_GOVERNORATES.find(g => g.id === trackedBooking.governorate)?.nameAr || trackedBooking.governorate} - {trackedBooking.city}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-slate-400 block">{language === 'ar' ? 'السوم النهائي:' : 'Tarif Final :'}</span>
                      <span className="text-xl font-bold text-emerald-400">
                        {trackedBooking.actualPrice || trackedBooking.estimatedPrice} د.ت
                      </span>
                    </div>

                    {trackedBooking.notes && (
                      <div className="pt-2 border-t border-slate-800">
                        <span className="text-yellow-400 block font-bold mb-1">
                          {language === 'ar' ? '✍️ ملاحظة الفني:' : '✍️ Note du technicien :'}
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
              {language === 'ar' ? 'شنوة نعملو في الورشة' : 'Nos services de réparation certifiés'}
            </h2>
            <p className="text-slate-400 mt-2">
              {language === 'ar'
                ? 'نصلّحو كل أنواع التليفونات بقطع غيار ممتازة، تحت إشراف طاقم تونسي كفء.'
                : 'Des solutions de réparation complètes sous la supervision de techniciens tunisiens qualifiés.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="glass-card p-6 rounded-2xl card-hover">
              <div className="w-12 h-12 rounded-xl bg-blue-950/55 text-blue-400 border border-blue-900/50 flex items-center justify-center mb-4">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'تبديل الشاشات' : 'Écrans Tactiles'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'شاشات OLED وأصلية لكل الطرازات، مع نقل البصمة ومستشعر الضوء.'
                  : 'Écrans OLED, LCD certifiés d\'origine avec transfert de technologie d\'affichage True Tone.'}
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl card-hover">
              <div className="w-12 h-12 rounded-xl bg-amber-950/55 text-amber-400 border border-amber-900/50 flex items-center justify-center mb-4">
                <Battery className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'تبديل البطاريات' : 'Batteries d\'Origine'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'بطاريات أصلية بكفاءة 100% — تليفونك يرجع يخدم نهار كامل بلا ما يسخّن.'
                  : 'Batteries hautes performances garantissant une autonomie conforme aux normes du fabricant.'}
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl card-hover">
              <div className="w-12 h-12 rounded-xl bg-red-950/55 text-red-400 border border-red-900/50 flex items-center justify-center mb-4">
                <Cpu className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'لحام الميكروسكوب واللوحة الأم' : 'Micro-Soudure Carte Mère'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'نصلّحو عطب الشحن والشبكة في اللوحة الأم تحت الميكروسكوب، وبضمان.'
                  : 'Soudure de puces de gestion de charge, circuit réseau et pannes d\'allumage complexes.'}
              </p>
            </div>

            <div className="glass-card p-6 rounded-2xl card-hover">
              <div className="w-12 h-12 rounded-xl bg-purple-950/55 text-purple-400 border border-purple-900/50 flex items-center justify-center mb-4">
                <Settings className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                {language === 'ar' ? 'سوفتوير وفك حظر الشبكات' : 'Flashage & Déblocage'}
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'تحديث السوفتوير، فك حظر الشبكات وحسابات آيكلاود وجوجل، واسترجاع البيانات.'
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
              <span>{language === 'ar' ? 'احجز ميعاد تليفونك توا 📅' : 'Réserver mon créneau de réparation maintenant 📅'}</span>
            </a>
          </div>
        </section>

        {/* Pricing Table Reference Slider / Showcase */}
        <section className="mb-16 bg-gradient-to-tr from-slate-900 to-blue-900 text-white rounded-3xl p-8 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-2xl sm:text-3xl font-extrabold">
                {language === 'ar' ? 'أسعار مكشوفة ومضبوطة!' : 'Tarifs transparents et clairs'}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {language === 'ar'
                  ? 'نؤمن بالشفافية. ما فيش سوم خفيّ. تعرف السوم النهائي قبل ما نلمسو تليفونك، وتوافق عليه.'
                  : 'Aucun frais caché ! Vous validez le devis final avant le début de l\'intervention de notre technicien.'}
              </p>
              <div className="pt-2">
                <a 
                  href="#booking-section"
                  className="inline-block bg-white text-slate-900 font-bold px-6 py-2.5 rounded-xl text-sm shadow hover:bg-slate-100 transition cursor-pointer"
                >
                  {language === 'ar' ? 'احجز واعرف سومك' : 'Calculer mon devis'}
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
                      {getPriceForIssue(issue.id)} د.ت
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-2 flex justify-between">
                    <span>{language === 'ar' ? 'الوقت اللي ياخد:' : 'Temps :'}</span>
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
              <span>{language === 'ar' ? 'أسئلة يسألوها الحرفاء البرشا' : 'Questions Fréquentes (FAQ)'}</span>
            </h2>
            <p className="text-slate-400 text-sm mt-2">
              {language === 'ar' ? 'كل ما تحتاج تعرفو على التصليح، الضمان والتوصيل في تونس.' : 'Tout savoir sur nos services de réparation mobile.'}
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
              {language === 'ar' ? 'واش يقولو حرفائنا في تونس؟' : 'Témoignages de nos clients'}
            </h2>
            <p className="text-slate-400 text-sm mt-1">
              {language === 'ar' ? 'آراء حقيقية لحرفاء جرّبوا خدمة التصليح.' : 'Avis réels de clients ayant testé notre service.'}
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
            {language === 'ar' ? 'ما عندكش وقت تتنقّل؟ نحنا اللي نجائوك!' : 'Pas le temps de vous déplacer ?'}
          </h3>
          <p className="text-blue-100 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            {language === 'ar'
              ? 'نبعثولك مندوب على باب دارك أو خدمتك، يجمع التليفون ويرجّعو ليك مصّلح مع شهادة الضمان.'
              : 'Notre coursier partenaire se déplace à votre domicile ou bureau pour récupérer votre mobile et vous le ramener réparé.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 text-left" dir="ltr">
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">01</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'تحجّز ميعادك أونلاين' : 'Réservation en ligne'}
              </p>
            </div>
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">02</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'مندوبنا يجمع التليفون' : 'Le coursier récupère l\'appareil'}
              </p>
            </div>
            <div className="bg-white/10 p-5 rounded-2xl border border-white/10">
              <span className="text-3xl font-black text-blue-200 block mb-2">03</span>
              <p className="text-sm font-bold text-white text-right sm:text-left">
                {language === 'ar' ? 'تستلمو مصّلح ومضمون' : 'Retour de l\'appareil réparé'}
              </p>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="relative border-t border-white/5 bg-slate-950 py-12 text-sm text-slate-400">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-white shadow-[0_4px_14px_-4px_rgba(0,130,230,0.6)] ring-1 ring-blue-500/20">
                  <img src="/cabine-logo.png" alt="CABINE" className="h-full w-full object-cover" style={{ objectPosition: 'center 22%' }} loading="lazy" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-black tracking-[0.2em] text-white">CABINE</span>
                  <span className="text-[9px] font-semibold uppercase tracking-widest text-blue-300/80">
                    {language === 'ar' ? 'تصليح التليفونات · قابس' : 'Réparation · Gabès'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'كابين ريبير — الورشة الوحيدة في قابس اللي تعطيك ضمان مكتوب، سوم ثابت، وتتبع مباشر. بلا لفاف. بلا مفاجآت.'
                  : 'Cabine Repair — le seul atelier à Gabès qui vous donne une garantie écrite, un prix fixe et un suivi en temps réel. Sans détour. Sans surprise.'}
              </p>
            </div>

            <div>
              <h4 className="font-bold text-white mb-4">{language === 'ar' ? 'مناطق الخدمة — قابس' : 'Zones desservies — Gabès'}</h4>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                <li>• {language === 'ar' ? 'قابس المدينة' : 'Gabès Ville'}</li>
                <li>• {language === 'ar' ? 'شنني نوييل' : 'Chenini Nouvelle'}</li>
                <li>• {language === 'ar' ? 'بوشمة' : 'Bouchemma'}</li>
                <li>• {language === 'ar' ? 'المطوية' : 'Métouia'}</li>
                <li>• {language === 'ar' ? 'غنوش' : 'Ghannouch'}</li>
                <li className="text-slate-500 italic">{language === 'ar' ? '• باقي الولايات قريباً' : '• Autres gouvernorats bientôt'}</li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-white mb-4">{language === 'ar' ? 'اتصل بنا' : 'Contact'}</h4>
              <ul className="space-y-2 text-xs">
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-blue-400 shrink-0" />
                  <a href="tel:+21655123456" className="font-mono hover:text-white transition">+216 55 123 456</a>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{language === 'ar' ? 'شارع الحبيب بورقiba، قابس المدينة' : 'Avenue Habib Bourguiba, Gabès Ville'}</span>
                </li>
                <li>✉️ contact@cabine-repair.tn</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <p>© {new Date().getFullYear()} Cabine Repair. {language === 'ar' ? 'جميع الحقوق محفوظة.' : 'Tous droits réservés.'}</p>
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

      {/* Sticky mobile booking CTA */}
      <AnimatePresence>
        {showStickyCta && (
          <motion.div
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 80 }}
            className="fixed bottom-0 inset-x-0 z-50 p-3 sm:hidden"
          >
            <a
              href="#booking-section"
              className="flex items-center justify-center gap-2 btn-primary py-3.5 text-sm shadow-2xl shadow-blue-600/30 w-full"
            >
              <Calendar className="w-4 h-4" />
              {language === 'ar' ? 'احجز توا' : 'Réserver maintenant'}
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scroll to top */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-20 sm:bottom-6 right-4 rtl:right-auto rtl:left-4 z-50 p-3 rounded-full bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 shadow-xl cursor-pointer transition"
            aria-label={language === 'ar' ? 'الرجوع للأعلى' : 'Retour en haut'}
          >
            <ArrowUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
