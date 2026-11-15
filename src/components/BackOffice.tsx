/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard, Wrench, Package, Users, UserCog, BarChart3,
  Settings, Lock, ArrowLeft, LogOut, AlertTriangle, Menu, X, Mail, ShieldCheck, Sparkles, Calendar
} from 'lucide-react';
import { Booking, Language, InventoryItem, Technician } from '../types';
import { INITIAL_INVENTORY, INITIAL_TECHNICIANS } from '../data';
import ErrorBoundary from './ErrorBoundary';

const DashboardTab = lazy(() => import('./backoffice/DashboardTab'));
const RepairsTab = lazy(() => import('./backoffice/RepairsTab'));
const CalendarTab = lazy(() => import('./backoffice/CalendarTab'));
const InventoryTab = lazy(() => import('./backoffice/InventoryTab'));
const CustomersTab = lazy(() => import('./backoffice/CustomersTab'));
const TechniciansTab = lazy(() => import('./backoffice/TechniciansTab'));
const ReportsTab = lazy(() => import('./backoffice/ReportsTab'));
const SettingsTab = lazy(() => import('./backoffice/SettingsTab'));
const AdminUsersSection = lazy(() => import('./backoffice/AdminUsersSection'));
import {
  collection, onSnapshot, setDoc, doc, deleteDoc, query, orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth, mapAuthError } from '../contexts/AuthContext';

interface BackOfficeProps {
  language: Language;
  bookings: Booking[];
  historyBookings: Booking[];
  loadHistoryBookings: (from: Date, to: Date) => Promise<void>;
  onUpdateBooking: (updated: Booking) => void;
  onAddBooking: (newBooking: Booking) => void;
  onDeleteBooking: (id: string) => void;
  onNavigateToFront: () => void;
}

type TabId = 'dashboard' | 'repairs' | 'calendar' | 'inventory' | 'customers' | 'technicians' | 'reports' | 'settings';

const TABS: { id: TabId; ar: string; fr: string; icon: React.ReactNode; badge?: string }[] = [
  { id: 'dashboard',    ar: 'لوحة التحكم',  fr: 'Tableau de Bord', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'repairs',      ar: 'إدارة الإصلاحات', fr: 'Réparations',  icon: <Wrench className="w-4 h-4" /> },
  { id: 'calendar',     ar: 'الروزنامة / المواعيد', fr: 'Calendrier', icon: <Calendar className="w-4 h-4" /> },
  { id: 'inventory',    ar: 'مخزون قطع الغيار', fr: 'Inventaire',  icon: <Package className="w-4 h-4" /> },
  { id: 'customers',    ar: 'الزبائن (CRM)',  fr: 'Clients (CRM)',  icon: <Users className="w-4 h-4" /> },
  { id: 'technicians',  ar: 'فريق التقنيين', fr: 'Techniciens',     icon: <UserCog className="w-4 h-4" /> },
  { id: 'reports',      ar: 'التقارير والإحصاء', fr: 'Rapports',   icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'settings',     ar: 'الإعدادات',     fr: 'Paramètres',     icon: <Settings className="w-4 h-4" /> },
];

export default function BackOffice({
  language, bookings, historyBookings, loadHistoryBookings,
  onUpdateBooking, onAddBooking, onDeleteBooking, onNavigateToFront
}: BackOfficeProps) {
  const isAr = language === 'ar';
  const { user, isAdmin, loading: authLoading, login, setupAccount, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Off-canvas drawer state for phones (< sm breakpoint). Desktop keeps the persistent sidebar.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Offline detection
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // Inventory state (Firestore-backed)
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  // Technicians state (Firestore-backed)
  const [technicians, setTechnicians] = useState<Technician[]>([]);

  // Sync inventory from Firestore
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(collection(db, 'inventory'), (snap) => {
      setInventory(snap.docs.map(d => d.data() as InventoryItem));
    }, () => {
      const stored = localStorage.getItem('cabine_inventory');
      if (stored) setInventory(JSON.parse(stored));
    });
    return () => unsub();
  }, [isAdmin]);

  // Sync technicians from Firestore
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(collection(db, 'technicians'), (snap) => {
      setTechnicians(snap.docs.map(d => d.data() as Technician));
    }, () => {
      const stored = localStorage.getItem('cabine_technicians');
      if (stored) setTechnicians(JSON.parse(stored));
    });
    return () => unsub();
  }, [isAdmin]);

  // Inventory CRUD
  const handleAddInventory = async (item: InventoryItem) => {
    try { await setDoc(doc(db, 'inventory', item.id), item); }
    catch { setInventory(p => [...p, item]); localStorage.setItem('cabine_inventory', JSON.stringify([...inventory, item])); }
  };
  const handleUpdateInventory = async (item: InventoryItem) => {
    try { await setDoc(doc(db, 'inventory', item.id), item); }
    catch { setInventory(p => p.map(i => i.id === item.id ? item : i)); }
  };
  const handleDeleteInventory = async (id: string) => {
    try { await deleteDoc(doc(db, 'inventory', id)); }
    catch { setInventory(p => p.filter(i => i.id !== id)); }
  };

  // Technician CRUD
  const handleAddTechnician = async (t: Technician) => {
    try { await setDoc(doc(db, 'technicians', t.id), t); }
    catch { setTechnicians(p => [...p, t]); }
  };
  const handleUpdateTechnician = async (t: Technician) => {
    try { await setDoc(doc(db, 'technicians', t.id), t); }
    catch { setTechnicians(p => p.map(x => x.id === t.id ? t : x)); }
  };
  const handleDeleteTechnician = async (id: string) => {
    try { await deleteDoc(doc(db, 'technicians', id)); }
    catch { setTechnicians(p => p.filter(t => t.id !== id)); }
  };

  // Login / first-time account setup
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      if (isSetupMode) {
        await setupAccount(email, password);
      } else {
        await login(email, password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || 'auth/invalid-credential';
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        setIsSetupMode(true);
        setLoginError(
          isAr
            ? 'لا يوجد حساب بعد. أنشئ كلمة مرور للدخول لأول مرة.'
            : 'Pas encore de compte. Créez votre mot de passe pour la première connexion.'
        );
      } else {
        setLoginError(mapAuthError(code, isAr));
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setEmail('');
    setPassword('');
    setIsSetupMode(false);
  };

  // Pending bookings count badge
  const pendingCount = bookings.filter(b => b.status === 'pending').length;
  const lowStockCount = inventory.filter(i => i.qty > 0 && i.qty <= i.minQty).length;
  const outStockCount = inventory.filter(i => i.qty === 0).length;

  // ======================== LOGIN PAGE ========================
  if (authLoading) {
    return (
      <div className="min-h-screen ambient-bg text-white flex items-center justify-center p-4 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-2 border-blue-500/30 border-t-blue-400 animate-spin" />
          <div className="text-slate-400 text-xs tracking-wider uppercase">
            {isAr ? 'جاري التحميل...' : 'Chargement...'}
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="relative min-h-screen ambient-bg text-white flex items-center justify-center p-4 font-sans overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
        {/* Ambient grid overlay */}
        <div aria-hidden className="pointer-events-none absolute inset-0 grid-overlay opacity-40" />

        <button onClick={onNavigateToFront}
          className="absolute top-5 left-5 rtl:left-auto rtl:right-5 z-20 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-slate-300 backdrop-blur transition hover:border-white/20 hover:bg-white/10 hover:text-white cursor-pointer">
          <ArrowLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
          <span>{isAr ? 'الرجوع للموقع' : 'Retour au site'}</span>
        </button>

        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="relative w-full max-w-md"
        >
          {/* Glow behind card */}
          <div aria-hidden className="absolute -inset-6 rounded-[2.5rem] bg-blue-500/10 blur-3xl" />

          <div className="glass-card relative overflow-hidden rounded-3xl p-8">
            {/* Top accent bar */}
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-blue-400 to-transparent" />

            {/* Brand header */}
            <div className="mb-7 flex flex-col items-center text-center">
              <div className="relative mb-3">
                <div aria-hidden className="absolute -inset-3 rounded-full bg-blue-500/25 blur-xl" />
                <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-[0_8px_30px_-8px_rgba(0,130,230,0.6)] ring-1 ring-blue-500/20">
                  <img src="/cabine-logo.png" alt="CABINE" className="h-full w-full object-cover" style={{ objectPosition: 'center 22%' }} />
                </div>
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                {isAr ? 'لوحة التحكم الإدارية' : 'Console Administration'}
              </h2>
              <p className="mt-1.5 text-xs text-slate-400">
                {isAr ? 'فضاء مخصص للمشرفين والتقنيين' : 'Espace réservé aux administrateurs et techniciens'}
              </p>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                {isAr ? 'اتصال آمن · Firebase Auth' : 'Connexion sécurisée · Firebase Auth'}
              </div>
            </div>

            {loginError && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{loginError}</span>
              </motion.div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <Mail className="h-3 w-3" /> {isAr ? 'البريد الإلكتروني' : 'E-mail'}
                </label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="admin@cabine.tn"
                  className="input-field" />
              </div>
              <div className="relative">
                <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  <Lock className="h-3 w-3" /> {isAr ? 'كلمة المرور' : 'Mot de passe'}
                </label>
                <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                  className="input-field pr-10" />
                <Lock className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 text-slate-500" />
              </div>
              <button type="submit" disabled={loginLoading}
                className="btn-primary w-full py-3 text-sm">
                {loginLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    {isAr ? 'جاري الدخول...' : 'Connexion...'}
                  </span>
                ) : isSetupMode
                  ? <span className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4" />{isAr ? 'إنشاء الحساب والدخول' : 'Créer le compte'}</span>
                  : (isAr ? 'تسجيل الدخول' : 'Connexion')}
              </button>
            </form>

            {isSetupMode && (
              <p className="mt-4 text-center text-[11px] text-slate-500">
                {isAr ? 'يجب أن يكون بريدك مضافاً من قبل مسؤول.' : 'Votre e-mail doit être autorisé par un administrateur.'}
              </p>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  // ======================== MAIN APP ========================
  return (
    <div className="relative min-h-screen ambient-bg text-slate-100 flex font-sans" dir={isAr ? 'rtl' : 'ltr'}>

      {/* Backdrop for mobile drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm sm:hidden"
            aria-hidden
          />
        )}
      </AnimatePresence>

      {/* Sidebar – off-canvas drawer on phones, sticky column on >=sm */}
      <aside
        className={`${sidebarOpen ? 'w-64' : 'w-64 sm:w-[68px]'} shrink-0 border-e border-white/5 bg-slate-950/80 sm:bg-slate-950/70 backdrop-blur-xl flex flex-col transition-all duration-300 fixed inset-y-0 start-0 z-50 overflow-hidden sm:sticky sm:top-0 sm:h-[calc(100vh-42px)] sm:z-30 ${
          mobileNavOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full'
        } sm:translate-x-0 sm:ltr:translate-x-0 sm:rtl:translate-x-0`}
      >
        {/* Sidebar header */}
        <div className={`flex items-center gap-2 border-b border-white/5 p-3 ${sidebarOpen ? '' : 'justify-center'}`}>
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-[0_4px_14px_-4px_rgba(0,130,230,0.6)] ring-1 ring-blue-500/20">
            <img src="/cabine-logo.png" alt="CABINE" className="h-full w-full object-cover" style={{ objectPosition: 'center 22%' }} />
          </div>
          {sidebarOpen && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-black tracking-[0.2em] text-white">CABINE</div>
              <div className="truncate text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                {isAr ? 'وحدة التحكم' : 'Console'}
              </div>
            </div>
          )}
          <button
            onClick={() => { if (mobileNavOpen) setMobileNavOpen(false); else setSidebarOpen(s => !s); }}
            aria-label={mobileNavOpen ? 'Close navigation' : 'Toggle sidebar'}
            className={`shrink-0 rounded-lg p-2 sm:p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white cursor-pointer ${sidebarOpen ? 'ml-auto' : ''}`}>
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {sidebarOpen && (
            <div className="px-2 pb-1.5 pt-1 text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">
              {isAr ? 'الأقسام' : 'Sections'}
            </div>
          )}
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            let badge: number | undefined;
            if (tab.id === 'repairs') badge = pendingCount > 0 ? pendingCount : undefined;
            if (tab.id === 'inventory') badge = (lowStockCount + outStockCount) > 0 ? (lowStockCount + outStockCount) : undefined;

            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setMobileNavOpen(false); }}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-3 sm:px-2.5 sm:py-2.5 text-sm sm:text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-500/90 to-blue-700/90 text-white shadow-lg shadow-blue-600/25 ring-1 ring-inset ring-white/10'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                } ${!sidebarOpen ? 'justify-center' : ''}`}
              >
                {isActive && (
                  <span aria-hidden className={`absolute top-1.5 bottom-1.5 w-[3px] rounded-full bg-white/90 ${isAr ? 'right-0' : 'left-0'}`} />
                )}
                <span className={`shrink-0 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-105'}`}>{tab.icon}</span>
                {sidebarOpen && (
                  <span className="flex-1 truncate text-start">{isAr ? tab.ar : tab.fr}</span>
                )}
                {badge && sidebarOpen && (
                  <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[9px] font-black text-white shadow-[0_0_10px_rgba(239,68,68,0.6)]">{badge}</span>
                )}
                {badge && !sidebarOpen && (
                  <span className={`absolute top-1 h-2 w-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)] ${isAr ? 'left-1' : 'right-1'}`} />
                )}
                {!sidebarOpen && (
                  <div className={`pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900/95 px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-xl backdrop-blur transition group-hover:opacity-100 z-50 ${isAr ? 'right-full mr-2' : 'left-full ml-2'}`}>
                    {isAr ? tab.ar : tab.fr}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="space-y-1.5 border-t border-white/5 bg-slate-950/60 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <button onClick={() => { onNavigateToFront(); setMobileNavOpen(false); }}
            className={`flex w-full items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5 sm:px-2.5 sm:py-2 text-sm sm:text-xs font-bold text-slate-300 transition hover:border-white/10 hover:bg-white/5 hover:text-white cursor-pointer ${!sidebarOpen ? 'justify-center' : ''}`}>
            <ArrowLeft className={`h-4 w-4 shrink-0 ${isAr ? 'rotate-180' : ''}`} />
            {sidebarOpen && <span>{isAr ? 'الموقع العام' : 'Site public'}</span>}
          </button>
          <button onClick={() => { handleLogout(); setMobileNavOpen(false); }}
            className={`flex w-full items-center gap-2 rounded-xl border border-red-500/10 bg-red-500/5 px-3 py-2.5 sm:px-2.5 sm:py-2 text-sm sm:text-xs font-bold text-red-300 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-200 cursor-pointer ${!sidebarOpen ? 'justify-center' : ''}`}>
            <LogOut className="h-4 w-4 shrink-0" />
            {sidebarOpen && <span>{isAr ? 'تسجيل الخروج' : 'Déconnexion'}</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Offline banner */}
        {!isOnline && (
          <div className="bg-red-600/90 text-white text-[11px] font-bold text-center py-2 px-4 flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {isAr ? 'لا يوجد اتصال بالإنترنت — البيانات المعروضة قد تكون قديمة' : 'Connexion perdue — les données affichées peuvent être obsolètes'}
          </div>
        )}
        {/* Top header */}
        <header className="sticky top-0 z-20 border-b border-white/5 bg-slate-950/70 backdrop-blur-xl">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent" />
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
            {/* Mobile hamburger (hidden on >=sm where the sidebar is persistent) */}
            <button
              onClick={() => { setSidebarOpen(true); setMobileNavOpen(true); }}
              aria-label="Open navigation"
              className="sm:hidden shrink-0 rounded-lg border border-white/5 bg-white/[0.03] p-2 text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/10 cursor-pointer transition"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-400/20">
                  {TABS.find(t => t.id === activeTab)?.icon}
                </span>
                <h1 className="truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
                  {isAr ? TABS.find(t => t.id === activeTab)?.ar : TABS.find(t => t.id === activeTab)?.fr}
                </h1>
              </div>
              <p className="mt-0.5 hidden text-[10px] font-medium uppercase tracking-widest text-slate-500 sm:block">
                {isAr ? 'Cabine Repair · الإدارة التقنية' : 'Cabine Repair · Administration Technique'}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Live indicator */}
              <div className="hidden items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                {isAr ? 'مباشر' : 'Live'}
              </div>
              {/* Bookings chip (hidden on xs to keep the header tidy on phones) */}
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/5 bg-white/[0.03] px-3 py-1.5 text-[11px] font-bold text-slate-200">
                <span className="text-slate-500">{isAr ? 'ملفات' : 'Dossiers'}</span>
                <span className="rounded-full bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-black text-blue-300 ring-1 ring-inset ring-blue-400/20">{bookings.length}</span>
              </div>
              {/* User chip – avatar-only on xs, avatar+email on sm+ */}
              <div className="inline-flex max-w-[140px] sm:max-w-[220px] items-center gap-2 rounded-full border border-white/5 bg-white/[0.03] py-1 pe-1 sm:pe-3 ps-1 text-[11px] font-bold text-slate-200">
                <span className="flex h-7 w-7 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-[11px] sm:text-[10px] font-black text-white ring-1 ring-white/10">
                  {(user?.email || '?').charAt(0).toUpperCase()}
                </span>
                <span className="hidden sm:inline truncate">{user?.email}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Tab content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-6">
          <ErrorBoundary>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.995 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-[1400px]"
            >
              <Suspense fallback={
                <div className="flex items-center justify-center min-h-[200px]">
                  <div className="h-8 w-8 rounded-full border-2 border-blue-500/30 border-t-blue-400 animate-spin" />
                </div>
              }>
              {activeTab === 'dashboard' && (
                <DashboardTab language={language} bookings={bookings} technicians={technicians} />
              )}
              {activeTab === 'repairs' && (
                <RepairsTab
                  language={language}
                  bookings={bookings}
                  technicians={technicians}
                  inventory={inventory}
                  onUpdateBooking={onUpdateBooking}
                  onAddBooking={onAddBooking}
                  onDeleteBooking={onDeleteBooking}
                />
              )}
              {activeTab === 'calendar' && (
                <CalendarTab
                  language={language}
                  bookings={bookings}
                  technicians={technicians}
                  onAddBooking={onAddBooking}
                  onUpdateBooking={onUpdateBooking}
                  onDeleteBooking={onDeleteBooking}
                />
              )}
              {activeTab === 'inventory' && (
                <InventoryTab
                  language={language}
                  inventory={inventory}
                  onAddItem={handleAddInventory}
                  onUpdateItem={handleUpdateInventory}
                  onDeleteItem={handleDeleteInventory}
                />
              )}
              {activeTab === 'customers' && (
                <CustomersTab
                  language={language}
                  bookings={bookings}
                  onSelectBooking={id => { setActiveTab('repairs'); }}
                />
              )}
              {activeTab === 'technicians' && (
                <TechniciansTab
                  language={language}
                  technicians={technicians}
                  bookings={bookings}
                  onAdd={handleAddTechnician}
                  onUpdate={handleUpdateTechnician}
                  onDelete={handleDeleteTechnician}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsTab
                  language={language}
                  bookings={bookings}
                  historyBookings={historyBookings}
                  loadHistoryBookings={loadHistoryBookings}
                  technicians={technicians}
                />
              )}
              {activeTab === 'settings' && (
                <>
                  <AdminUsersSection language={language} />
                  <div className="mt-6">
                    <SettingsTab language={language} />
                  </div>
                </>
              )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
