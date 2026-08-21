/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard, Wrench, Package, Users, UserCog, BarChart3,
  Settings, Lock, ArrowLeft, LogOut, AlertTriangle, Menu, X
} from 'lucide-react';
import { Booking, Language, InventoryItem, Technician } from '../types';
import { INITIAL_INVENTORY, INITIAL_TECHNICIANS } from '../data';
import CabineLogo from './CabineLogo';
import DashboardTab from './backoffice/DashboardTab';
import RepairsTab from './backoffice/RepairsTab';
import InventoryTab from './backoffice/InventoryTab';
import CustomersTab from './backoffice/CustomersTab';
import TechniciansTab from './backoffice/TechniciansTab';
import ReportsTab from './backoffice/ReportsTab';
import SettingsTab from './backoffice/SettingsTab';
import {
  collection, onSnapshot, setDoc, doc, deleteDoc, query, orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth, mapAuthError } from '../contexts/AuthContext';
import AdminUsersSection from './backoffice/AdminUsersSection';

interface BackOfficeProps {
  language: Language;
  bookings: Booking[];
  onUpdateBooking: (updated: Booking) => void;
  onAddBooking: (newBooking: Booking) => void;
  onDeleteBooking: (id: string) => void;
  onNavigateToFront: () => void;
}

type TabId = 'dashboard' | 'repairs' | 'inventory' | 'customers' | 'technicians' | 'reports' | 'settings';

const TABS: { id: TabId; ar: string; fr: string; icon: React.ReactNode; badge?: string }[] = [
  { id: 'dashboard',    ar: 'لوحة التحكم',  fr: 'Tableau de Bord', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'repairs',      ar: 'إدارة الإصلاحات', fr: 'Réparations',  icon: <Wrench className="w-4 h-4" /> },
  { id: 'inventory',    ar: 'مخزون قطع الغيار', fr: 'Inventaire',  icon: <Package className="w-4 h-4" /> },
  { id: 'customers',    ar: 'الزبائن (CRM)',  fr: 'Clients (CRM)',  icon: <Users className="w-4 h-4" /> },
  { id: 'technicians',  ar: 'فريق التقنيين', fr: 'Techniciens',     icon: <UserCog className="w-4 h-4" /> },
  { id: 'reports',      ar: 'التقارير والإحصاء', fr: 'Rapports',   icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'settings',     ar: 'الإعدادات',     fr: 'Paramètres',     icon: <Settings className="w-4 h-4" /> },
];

export default function BackOffice({
  language, bookings, onUpdateBooking, onAddBooking, onDeleteBooking, onNavigateToFront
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
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 font-sans">
        <div className="text-slate-400 text-sm">{isAr ? 'جاري التحميل...' : 'Chargement...'}</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 font-sans" dir={isAr ? 'rtl' : 'ltr'}>
        <button onClick={onNavigateToFront}
          className="absolute top-6 left-6 flex items-center gap-2 text-slate-400 hover:text-white transition font-bold text-sm cursor-pointer">
          <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          <span>{isAr ? 'الرجوع للموقع' : 'Retour au site'}</span>
        </button>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className="bg-slate-800 rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-700 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-red-500 to-red-600" />
          <div className="text-center mb-6 flex flex-col items-center">
            <CabineLogo size="lg" variant="vertical" textColor="text-white" />
            <h2 className="text-xl font-bold text-white mt-3">{isAr ? 'لوحة التحكم الإدارية' : 'Console Administration'}</h2>
            <p className="text-slate-400 text-xs mt-1">{isAr ? 'فضاء مخصص للمشرفين والتقنيين' : 'Espace réservé aux administrateurs et techniciens'}</p>
          </div>

          {loginError && (
            <div className="bg-red-950/50 text-red-400 text-xs p-3 rounded-xl border border-red-900 mb-4 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1 uppercase tracking-wider">
                {isAr ? 'البريد الإلكتروني' : 'E-MAIL'}
              </label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-white" />
            </div>
            <div className="relative">
              <label className="block text-xs font-bold text-slate-400 mb-1 uppercase tracking-wider">
                {isAr ? 'كلمة المرور' : 'MOT DE PASSE'}
              </label>
              <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-white" />
              <Lock className="absolute bottom-3 right-3 text-slate-500 w-4 h-4" />
            </div>
            <button type="submit" disabled={loginLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl cursor-pointer transition shadow-lg shadow-blue-600/20">
              {loginLoading
                ? (isAr ? 'جاري الدخول...' : 'Connexion...')
                : isSetupMode
                  ? (isAr ? 'إنشاء الحساب والدخول' : 'Créer le compte et se connecter')
                  : (isAr ? 'تسجيل الدخول' : 'Connexion')}
            </button>
          </form>

          {isSetupMode && (
            <p className="mt-4 text-center text-[11px] text-slate-500">
              {isAr
                ? 'يجب أن يكون بريدك مضافاً من قبل مسؤول.'
                : 'Votre e-mail doit être autorisé par un administrateur.'}
            </p>
          )}
        </motion.div>
      </div>
    );
  }

  // ======================== MAIN APP ========================
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex font-sans" dir={isAr ? 'rtl' : 'ltr'}>

      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-60' : 'w-16'} shrink-0 bg-slate-950 border-r border-slate-800 flex flex-col transition-all duration-300 sticky top-0 h-screen overflow-hidden z-30`}>
        {/* Sidebar header */}
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          {sidebarOpen && <CabineLogo size="sm" variant="horizontal" textColor="text-white" />}
          <button onClick={() => setSidebarOpen(s => !s)}
            className={`${sidebarOpen ? 'ml-auto' : 'mx-auto'} p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer`}>
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            let badge: number | undefined;
            if (tab.id === 'repairs') badge = pendingCount > 0 ? pendingCount : undefined;
            if (tab.id === 'inventory') badge = (lowStockCount + outStockCount) > 0 ? (lowStockCount + outStockCount) : undefined;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition cursor-pointer group relative ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <span className="shrink-0">{tab.icon}</span>
                {sidebarOpen && (
                  <span className="text-xs font-bold truncate flex-1 text-left">{isAr ? tab.ar : tab.fr}</span>
                )}
                {badge && sidebarOpen && (
                  <span className="bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0">{badge}</span>
                )}
                {badge && !sidebarOpen && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                )}
                {!sidebarOpen && (
                  <div className={`absolute ${isAr ? 'right-full mr-2' : 'left-full ml-2'} px-2 py-1 bg-slate-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap border border-slate-700 z-50`}>
                    {isAr ? tab.ar : tab.fr}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="p-3 border-t border-slate-800 space-y-2">
          <button onClick={onNavigateToFront}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer">
            <ArrowLeft className={`w-4 h-4 shrink-0 ${isAr ? 'rotate-180' : ''}`} />
            {sidebarOpen && <span className="text-xs font-bold">{isAr ? 'الموقع العام' : 'Site public'}</span>}
          </button>
          <button onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer">
            <LogOut className="w-4 h-4 shrink-0" />
            {sidebarOpen && <span className="text-xs font-bold">{isAr ? 'تسجيل الخروج' : 'Déconnexion'}</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top header */}
        <header className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
          <div>
            <h1 className="text-base font-extrabold text-white flex items-center gap-2">
              {TABS.find(t => t.id === activeTab)?.icon}
              <span>{isAr ? TABS.find(t => t.id === activeTab)?.ar : TABS.find(t => t.id === activeTab)?.fr}</span>
            </h1>
            <p className="text-[10px] text-slate-500 mt-0.5">{isAr ? 'Cabine Repair — الإدارة التقنية' : 'Cabine Repair — Administration Technique'}</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Live indicator */}
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {isAr ? 'مباشر' : 'Live'}
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-[11px] font-bold text-slate-300">
              {bookings.length} {isAr ? 'ملف' : 'dossiers'}
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-[11px] font-bold text-slate-300 truncate max-w-[180px]">
              {user?.email}
            </div>
          </div>
        </header>

        {/* Tab content */}
        <main className="flex-1 p-6 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
            >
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
                <ReportsTab language={language} bookings={bookings} technicians={technicians} />
              )}
              {activeTab === 'settings' && (
                <>
                  <AdminUsersSection language={language} />
                  <div className="mt-6">
                    <SettingsTab language={language} />
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
