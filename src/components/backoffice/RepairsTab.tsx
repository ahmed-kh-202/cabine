/**
 * RepairsTab — Enhanced repair management with Kanban, IMEI, technician assignment, invoice
 */
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText, Search, Download, Plus, Eye, Trash2, X, Send, MessageSquare,
  LayoutGrid, List, ChevronRight, Printer, ShieldCheck, CreditCard,
  Banknote, ArrowRight, Hash
} from 'lucide-react';
import { Booking, Language, RepairStatus, Technician, InventoryItem } from '../../types';
import { TUNISIAN_GOVERNORATES, PHONE_BRANDS, BRAND_MODELS, REPAIR_ISSUES } from '../../data';
import KanbanBoard from './KanbanBoard';
import ThermalReceiptModal from './ThermalReceiptModal';
import { useTranslation } from '../../contexts/I18nContext';
import { loadLocalShopSettings } from '../../lib/shop';
import { CHANNELS, renderTemplate, templateForStatus, whatsappLink, smsLink } from '../../lib/notify';
import { arrivedDay, jobProfit, jobSale } from '../../lib/revenue';
import { localISODate } from '../../lib/dates';
import { generateTrackingId } from '../../store/bookingsStore';
import { isShopStatus, localToShop, SHOP_STATUSES, SHOP_TO_LOCAL, ShopStatus, ticketMatchesStatus, useShopRepairsStore, RepairListFilter } from '../../store/shopRepairsStore';

interface RepairsTabProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
  inventory: InventoryItem[];
  archive?: Booking[];
  focusId?: string | null;
  initialStatusFilter?: RepairListFilter;
  onUpdateBooking: (b: Booking) => void;
  onAddBooking: (b: Booking) => Promise<void> | void;
  onDeleteBooking: (id: string) => void;
}

const STATUS_ORDER: RepairStatus[] = ['pending','diagnosing','repairing','ready','delivered','cancelled'];

const STATUS_CONFIG: Record<RepairStatus, { color: string; bg: string; border: string }> = {
  pending:    { color: 'text-amber-400',  bg: 'bg-amber-500/10',  border: 'border-amber-500/20' },
  diagnosing: { color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/20' },
  repairing:  { color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
  ready:      { color: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/20' },
  delivered:  { color: 'text-slate-300',  bg: 'bg-slate-800/40',  border: 'border-slate-700' },
  cancelled:  { color: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/20' },
};

export default function RepairsTab({
  language, bookings, archive = [], technicians, inventory,
  focusId, initialStatusFilter = 'all', onUpdateBooking, onAddBooking, onDeleteBooking
}: RepairsTabProps) {
  const { t } = useTranslation();
  const isAr = language === 'ar';
  const shopLoading = useShopRepairsStore((state) => state.loading);
  const shopError = useShopRepairsStore((state) => state.error);

  const SHOP_STATUS_LABEL: Record<string, { ar: string; fr: string }> = {
    NEW: { ar: 'جديد', fr: 'Nouveau' },
    DIAGNOSIS: { ar: 'تشخيص', fr: 'Diagnostic' },
    PART_TO_BUY: { ar: 'قطعة للشراء', fr: 'Pièce à acheter' },
    PART_RECEIVED: { ar: 'القطعة وصلت', fr: 'Pièce reçue' },
    IN_REPAIR: { ar: 'في التصليح', fr: 'En réparation' },
    READY: { ar: 'جاهز', fr: 'Prêt' },
    DELIVERED: { ar: 'تم التسليم', fr: 'Livré' },
    CANCELLED: { ar: 'ملغى', fr: 'Annulé' },
  };

  const STATUS_META = useMemo(() => ({
    pending:    { ar: 'طلب وصل',   fr: 'Reçu',        label: t('status.pending'),    ...STATUS_CONFIG.pending },
    diagnosing: { ar: 'في التشخيص',  fr: 'Diagnostic',  label: t('status.diagnosing'), ...STATUS_CONFIG.diagnosing },
    repairing:  { ar: 'في التصليح', fr: 'Réparation',  label: t('status.repairing'),  ...STATUS_CONFIG.repairing },
    ready:      { ar: 'جهّز',fr: 'Prêt',        label: t('status.ready'),      ...STATUS_CONFIG.ready },
    delivered:  { ar: 'تسلّمو',   fr: 'Livré',       label: t('status.delivered'),  ...STATUS_CONFIG.delivered },
    cancelled:  { ar: 'ملغّى',         fr: 'Annulé',      label: t('status.cancelled'),  ...STATUS_CONFIG.cancelled },
  }), [t]);

  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [govFilter, setGovFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [showInvoice, setShowInvoice] = useState<Booking | null>(null);
  const [notification, setNotification] = useState<{ phone: string; text: string; name: string } | null>(null);

  // Walk-in form state
  const [walkIn, setWalkIn] = useState({
    name: '', phone: '', brand: 'Apple', model: '', issue: 'screen',
    desc: '', gov: 'gabes', city: '', price: 100, imei: ''
  });
  const [walkInError, setWalkInError] = useState('');
  const [walkInSaved, setWalkInSaved] = useState('');

  useEffect(() => {
    if (focusId) setSelectedId(focusId);
  }, [focusId]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const pool = useMemo(() => {
    const ids = new Set(bookings.map(b => b.id));
    return [...bookings, ...archive.filter(b => !ids.has(b.id))];
  }, [bookings, archive]);

  const filtered = useMemo(() => pool.filter(b => {
    const q = searchTerm.toLowerCase();
    const matchSearch = !q || [b.customerName, b.customerPhone, b.id, b.repairNumber || '', b.phoneModel, b.imei || '']
      .some(value => value.toLowerCase().includes(q));
    const matchGov = govFilter === 'all' || b.governorate === govFilter;
    return matchSearch && matchGov && ticketMatchesStatus(b, statusFilter);
  }), [pool, searchTerm, statusFilter, govFilter]);

  const queue = useMemo(() => pool
    .filter((b) => b.status !== 'delivered' && b.status !== 'cancelled')
    .sort((a, b) => {
      const key = (item: Booking) => `${(item.preferredDate || item.createdAt || '').slice(0, 10)}|${item.createdAt || ''}|${item.id}`;
      return key(a).localeCompare(key(b));
    }), [pool]);

  const openNext = () => {
    const index = queue.findIndex((item) => item.id === selectedId);
    const next = index < 0 ? queue[0] : queue[index + 1];
    if (next) setSelectedId(next.id);
  };

  const selectedBooking = useMemo(() => pool.find(b => b.id === selectedId) || null, [pool, selectedId]);

  const withStatus = (target: Booking, newStatus: RepairStatus, shopStatus?: ShopStatus) => {
    const logMessages: Record<string, { ar: string; fr: string }> = {
      diagnosing: { ar: 'فتحنا التليفون وتنقّرنا على العطب.', fr: 'Téléphone en cours d\'inspection technique.' },
      repairing:  { ar: 'لقينا قطع الغيار وبدينا في التصليح.', fr: 'Réparation en cours, pièces certifiées utilisées.' },
      ready:      { ar: 'التليفون تصلّح. جاهز، أجي خذو.', fr: 'Appareil réparé avec succès, prêt pour le retrait.' },
      delivered:  { ar: 'الحريف تسلّم تليفونو وخلّص.', fr: 'Appareil remis au client avec garantie activée.' },
      cancelled:  { ar: 'الطلب تلغّى.', fr: 'Demande de réparation annulée.' },
    };

    // Auto-compute warranty expiry
    const issueData = REPAIR_ISSUES.find(i => i.id === target.issueType);
    let warrantyExpiry: string | undefined;
    if (newStatus === 'delivered' && issueData?.warrantyDays) {
      const exp = new Date();
      exp.setDate(exp.getDate() + issueData.warrantyDays);
      warrantyExpiry = exp.toISOString().split('T')[0];
    }

    const updated: Booking = {
      ...target,
      status: newStatus,
      ...(shopStatus ? { shopStatus } : {}),
      ...(warrantyExpiry ? { warrantyExpiry, warrantyDays: issueData?.warrantyDays } : {}),
      statusLogs: [...(target.statusLogs || []), {
        status: newStatus,
        timestamp: new Date().toISOString(),
        note: shopStatus || (logMessages[newStatus] ? (isAr ? logMessages[newStatus].ar : logMessages[newStatus].fr) : '')
      }]
    };
    onUpdateBooking(updated);
  };

  const handleStatusChange = (bookingId: string, newStatus: RepairStatus) => {
    const target = pool.find(b => b.id === bookingId);
    if (!target) return;
    withStatus(target, newStatus, target.externalId ? localToShop(newStatus) : undefined);
  };

  const handleShopStatusChange = (bookingId: string, shopStatus: ShopStatus) => {
    const target = pool.find(b => b.id === bookingId);
    if (!target || target.shopStatus === shopStatus) return;
    withStatus(target, SHOP_TO_LOCAL[shopStatus], shopStatus);
  };

  // Prepare a customer message from the saved templates (Settings tab) and
  // let the technician send it via WhatsApp or SMS from this device.
  const triggerNotification = (b: Booking, status: RepairStatus) => {
    const { smsTemplates } = loadLocalShopSettings(isAr);
    const tpl = templateForStatus(smsTemplates, status) ?? smsTemplates.diagnosing;
    setNotification({ phone: b.customerPhone, name: b.customerName, text: renderTemplate(tpl, b) });
  };

  const handleAddWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkIn.name.trim() || !walkIn.phone.trim()) return;
    setWalkInError('');
    const id = generateTrackingId();
    const now = new Date().toISOString();
    const newBooking: Booking = {
      id, customerName: walkIn.name.trim(),
      customerPhone: walkIn.phone.startsWith('+216') ? walkIn.phone : `+216 ${walkIn.phone}`,
      governorate: walkIn.gov, city: walkIn.city.trim(),
      phoneBrand: walkIn.brand, phoneModel: walkIn.model.trim() || 'Modèle standard',
      issueType: walkIn.issue, description: `[Walk-In] ${walkIn.desc}`.trim(),
      preferredDate: now.split('T')[0], preferredTimeSlot: isAr ? 'المكتب / Direct' : 'Comptoir',
      estimatedPrice: walkIn.price, actualPrice: walkIn.price, status: 'pending',
      imei: walkIn.imei.trim() || undefined, createdAt: now,
      statusLogs: [{ status: 'pending', timestamp: now, note: isAr ? 'تسجيل حريف مباشر بالورشة.' : 'Client enregistré directement au comptoir.' }]
    };
    try {
      await onAddBooking(newBooking);
      setSelectedId(id);
      setWalkInSaved(newBooking.customerName);
      setWalkIn({ name: '', phone: '', brand: 'Apple', model: '', issue: 'screen', desc: '', gov: 'gabes', city: '', price: 100, imei: '' });
    } catch {
      setWalkInError(isAr ? 'ما تسجّلش الملف. عاود المحاولة.' : "Le dossier n'a pas été enregistré. Réessayez.");
    }
  };

  const handleDownloadCSV = () => {
    const headers = 'ID,Nom,Téléphone,Marque,Modèle,Panne,Gouvernorat,Prix,Statut,Date\n';
    const rows = bookings.map(b =>
      `"${b.id}","${b.customerName}","${b.customerPhone}","${b.phoneBrand}","${b.phoneModel}","${b.issueType}","${b.governorate}",${b.actualPrice || b.estimatedPrice},"${b.status}","${b.createdAt.substring(0,10)}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'CabineRepair_Bookings.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  const issueName = (id: string) => isAr ? (REPAIR_ISSUES.find(i => i.id === id)?.nameAr || id) : (REPAIR_ISSUES.find(i => i.id === id)?.nameFr || id);
  const govName = (id: string) => isAr ? (TUNISIAN_GOVERNORATES.find(g => g.id === id)?.nameAr || id) : (TUNISIAN_GOVERNORATES.find(g => g.id === id)?.nameFr || id);
  const techName = (id?: string) => id ? (technicians.find(t => t.id === id)?.name || id) : '—';

  return (
    <div className="w-full space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setViewMode('list')}
            className={`p-2 rounded-xl border transition cursor-pointer ${viewMode === 'list' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}>
            <List className="w-4 h-4" />
          </button>
          <button onClick={() => setViewMode('kanban')}
            className={`p-2 rounded-xl border transition cursor-pointer ${viewMode === 'kanban' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}>
            <LayoutGrid className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500">{filtered.length} {isAr ? 'طلب' : 'dossiers'}</span>
          <span className="text-xs font-bold text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded-full px-2 py-1">
            {isAr ? 'وصل اليوم' : 'Arrivés'} {pool.filter((item) => item.status !== 'cancelled' && arrivedDay(item) === localISODate()).length}
          </span>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setWalkInSaved(''); setShowWalkIn(true); }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer transition flex items-center gap-1 shadow-lg shadow-emerald-600/20">
            <Plus className="w-4 h-4" />{isAr ? 'حريف مباشر' : 'Client direct'}
          </button>
          <button onClick={handleDownloadCSV}
            className="bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer transition flex items-center gap-1">
            <Download className="w-4 h-4" />CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder={isAr ? 'بحث بالاسم، الهاتف، الكود، IMEI...' : 'Nom, tél, code, IMEI...'}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs ps-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300" />
          <Search className="absolute start-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as RepairListFilter)}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300">
          <option value="all">{isAr ? 'جميع الحالات' : 'Tous les statuts'}</option>
          <option value="active">{isAr ? 'جاري العمل عليها' : 'En cours'}</option>
          {SHOP_STATUSES.map(s => <option key={s} value={s}>{isAr ? SHOP_STATUS_LABEL[s].ar : SHOP_STATUS_LABEL[s].fr}</option>)}
          {statusFilter !== 'all' && statusFilter !== 'active' && !isShopStatus(statusFilter) && (
            <option value={statusFilter}>{isAr ? STATUS_META[statusFilter].ar : STATUS_META[statusFilter].fr}</option>
          )}
        </select>
        <select value={govFilter} onChange={e => setGovFilter(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300">
          <option value="all">{isAr ? 'جميع الولايات' : 'Toutes les régions'}</option>
          {TUNISIAN_GOVERNORATES.map(g => <option key={g.id} value={g.id}>{isAr ? g.nameAr : g.nameFr}</option>)}
        </select>
      </div>

      {queue.length > 0 && (
        <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-white">
              {isAr ? 'الطلبات بالدور، أول بأول' : 'Dossiers dans l’ordre d’arrivée'}
            </h3>
            <button type="button" onClick={openNext}
              className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-[11px] font-bold cursor-pointer">
              {isAr ? 'الطلب التالي' : 'Suivant'}
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {queue.slice(0, 24).map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`shrink-0 w-36 rounded-xl border px-2 py-2 text-start cursor-pointer ${
                  selectedId === item.id ? 'border-blue-500 bg-blue-500/10' : 'border-slate-800 bg-slate-900'
                }`}
              >
                <p className="text-[10px] font-mono text-amber-300">{index + 1}</p>
                <p className="text-xs font-bold text-white truncate">{item.customerName}</p>
                <p className="text-[10px] text-slate-400 truncate">{item.phoneModel}</p>
              </button>
            ))}
          </div>
          {queue.length > 24 && (
            <p className="text-[10px] text-slate-500">
              {isAr ? `الأقدم أولاً. الباقي ${queue.length - 24} طلب.` : `${queue.length - 24} dossiers encore après ceux-ci.`}
            </p>
          )}
        </div>
      )}

      {viewMode === 'kanban' ? (
        /* ===== KANBAN VIEW (Drag & Drop) ===== */
        <KanbanBoard
          language={language}
          bookings={filtered.filter(b => b.status !== 'delivered' && b.status !== 'cancelled')}
          technicians={technicians}
          onUpdateBooking={onUpdateBooking}
          onStatusChange={handleStatusChange}
          onSelectBooking={setSelectedId}
          selectedId={selectedId}
        />
      ) : (
        /* ===== LIST VIEW ===== */
        <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-300">
              <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-left">{isAr ? 'الكود / الزبون' : 'Code / Client'}</th>
                  <th className="px-4 py-3 text-left">{isAr ? 'الجهاز' : 'Appareil'}</th>
                  <th className="px-4 py-3 text-left">{isAr ? 'الولاية' : 'Région'}</th>
                  <th className="px-4 py-3 text-left">{isAr ? 'التقني' : 'Technicien'}</th>
                  <th className="px-4 py-3 text-left">{isAr ? 'الحالة' : 'Statut'}</th>
                  <th className="px-4 py-3 text-left">{isAr ? 'السعر' : 'Prix'}</th>
                  <th className="px-4 py-3 text-center">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="py-12 text-center text-slate-500 font-bold">
                    {shopLoading
                      ? (isAr ? 'جارٍ تحميل ملفات الورشة…' : 'Chargement des dossiers…')
                      : shopError
                        ? (isAr ? 'تعذر قراءة ملفات الورشة. أعد فتح الصفحة بعد تسجيل الدخول.' : 'Impossible de lire les dossiers atelier. Rouvrez la page une fois connecté.')
                        : (isAr ? '😔 لم نجد طلبات مطابقة.' : '😔 Aucun dossier correspondant.')}
                  </td></tr>
                ) : filtered.map(b => {
                  const meta = STATUS_META[b.status] || STATUS_META.pending;
                  const shopLabel = b.shopStatus ? SHOP_STATUS_LABEL[b.shopStatus] : undefined;
                  const tech = technicians.find(t => t.id === b.technicianId);
                  return (
                    <tr key={b.id} onClick={() => setSelectedId(b.id)}
                      className={`hover:bg-slate-900/50 transition-colors cursor-pointer ${selectedId === b.id ? 'bg-blue-600/10 border-l-4 border-l-blue-500' : ''}`}>
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-blue-400 text-[11px]">{b.repairNumber || b.id}</p>
                        <p className="font-bold text-white text-sm">{b.customerName}</p>
                        <p className="text-[10px] text-slate-500 font-mono">{b.customerPhone}</p>
                        {b.imei && <p className="text-[9px] text-slate-600 font-mono flex items-center gap-0.5"><Hash className="w-2.5 h-2.5" />{b.imei}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-200">{b.phoneBrand}</p>
                        <p className="text-[11px] text-slate-400">{b.phoneModel}</p>
                        <span className="text-[10px] text-blue-300 italic bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800/80">
                          {issueName(b.issueType).split('(')[0].trim()}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-200 text-[11px]">{govName(b.governorate)}</p>
                        <p className="text-[10px] text-slate-500">{b.city}</p>
                      </td>
                      <td className="px-4 py-3">
                        {tech ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0"
                              style={{ backgroundColor: tech.color || '#3b82f6' }}>{tech.name.charAt(0)}</div>
                            <span className="text-[11px] text-slate-300 truncate">{isAr ? tech.name : (tech.nameFr || tech.name)}</span>
                          </div>
                        ) : <span className="text-slate-600 text-[11px]">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold border ${meta.color} ${meta.bg} ${meta.border}`}>
                          {shopLabel ? (isAr ? shopLabel.ar : shopLabel.fr) : (isAr ? meta.ar : meta.fr)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-emerald-400 font-mono text-sm">{jobSale(b)} د.ت</p>
                        <p className={`text-[10px] font-mono font-bold ${jobProfit(b) < 0 ? 'text-rose-400' : 'text-blue-400'}`}>
                          {isAr ? 'ربح' : 'Bénéfice'} {jobProfit(b)} د.ت
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={e => { e.stopPropagation(); setSelectedId(b.id); }}
                          className="p-1.5 bg-slate-900 rounded border border-slate-800 hover:border-blue-500 text-slate-400 hover:text-blue-400 transition cursor-pointer">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Sidebar / Panel */}
      <AnimatePresence>
        {selectedBooking && (
          <motion.div
            key={selectedBooking.id}
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
            className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-slate-950 border-l border-slate-800 shadow-2xl z-40 overflow-y-auto"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="sticky top-0 bg-slate-950 border-b border-slate-800 p-4 flex items-center justify-between z-10">
              <div>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">{isAr ? 'تفاصيل الملف التقني' : 'Fiche Technique'}</p>
                <h3 className="font-black text-yellow-400 font-mono text-base">{selectedBooking.repairNumber || selectedBooking.id}</h3>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowInvoice(selectedBooking)}
                  className="p-2 bg-slate-800 border border-slate-700 rounded-xl hover:border-blue-500 text-slate-400 hover:text-blue-400 transition cursor-pointer"
                  title={isAr ? 'طباعة الفاتورة' : 'Imprimer la facture'}>
                  <Printer className="w-4 h-4" />
                </button>
                <button onClick={() => setSelectedId(null)} className="p-2 text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Customer Info */}
              <div className="bg-slate-900 rounded-2xl p-4 border border-slate-800 space-y-2 text-xs">
                {[
                  [isAr ? 'الزبون:' : 'Client :', selectedBooking.customerName],
                  [isAr ? 'الهاتف:' : 'Téléphone :', selectedBooking.customerPhone],
                  [isAr ? 'المنطقة:' : 'Adresse :', `${govName(selectedBooking.governorate)} — ${selectedBooking.city}`],
                  [isAr ? 'الجهاز:' : 'Appareil :', `${selectedBooking.phoneBrand} ${selectedBooking.phoneModel}`],
                  [isAr ? 'العطل:' : 'Panne :', issueName(selectedBooking.issueType)],
                  ...(selectedBooking.imei ? [[isAr ? 'IMEI/S.N:' : 'IMEI/S.N :', selectedBooking.imei]] : []),
                  [isAr ? 'التاريخ:' : 'Date :', selectedBooking.preferredDate],
                ].map(([label, val], i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span className="text-slate-500 shrink-0">{label}</span>
                    <span className="font-bold text-slate-200 text-right">{val}</span>
                  </div>
                ))}
                {selectedBooking.description && (
                  <div className="pt-2 border-t border-slate-800">
                    <p className="text-slate-500 mb-1">{isAr ? 'ملاحظة الزبون:' : 'Note client :'}</p>
                    <p className="italic text-slate-400 text-[11px] leading-relaxed">"{selectedBooking.description}"</p>
                  </div>
                )}
              </div>

              {/* Assign Technician */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isAr ? 'تعيين التقني:' : 'Assigner un technicien :'}
                </label>
                <select
                  value={selectedBooking.technicianId || ''}
                  onChange={e => onUpdateBooking({ ...selectedBooking, technicianId: e.target.value || undefined })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                  <option value="">{isAr ? '— غير معيّن —' : '— Non assigné —'}</option>
                  {technicians.filter(t => t.status === 'active').map(t => (
                    <option key={t.id} value={t.id}>{isAr ? t.name : (t.nameFr || t.name)}</option>
                  ))}
                </select>
              </div>

              {/* Status Buttons */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isAr ? 'تحديث الحالة:' : 'Mettre à jour le statut :'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {selectedBooking.externalId ? SHOP_STATUSES.map(st => {
                    const meta = STATUS_META[SHOP_TO_LOCAL[st]];
                    const label = SHOP_STATUS_LABEL[st];
                    const isActive = selectedBooking.shopStatus === st;
                    return (
                      <button key={st} onClick={() => handleShopStatusChange(selectedBooking.id, st)}
                        className={`py-2 px-1 rounded-xl text-[10px] font-bold border transition cursor-pointer text-center ${
                          isActive ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' : `${meta.bg} ${meta.border} ${meta.color} hover:opacity-80`
                        }`}>
                        {isAr ? label.ar : label.fr}
                      </button>
                    );
                  }) : STATUS_ORDER.map(st => {
                    const meta = STATUS_META[st];
                    const isActive = selectedBooking.status === st;
                    return (
                      <button key={st} onClick={() => handleStatusChange(selectedBooking.id, st)}
                        className={`py-2 px-1 rounded-xl text-[10px] font-bold border transition cursor-pointer text-center ${
                          isActive ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/20' : `${meta.bg} ${meta.border} ${meta.color} hover:opacity-80`
                        }`}>
                        {isAr ? meta.ar : meta.fr}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price & Payment */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isAr ? 'السعر النهائي والدفع:' : 'Prix final & Paiement :'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex gap-1.5 items-center">
                    <input type="number" min="0"
                      value={selectedBooking.actualPrice ?? selectedBooking.estimatedPrice}
                      onChange={e => onUpdateBooking({ ...selectedBooking, actualPrice: parseFloat(e.target.value) || 0 })}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-emerald-400 text-center" />
                    <span className="text-[10px] text-slate-500 shrink-0">د.ت</span>
                  </div>
                  <select
                    value={selectedBooking.paymentStatus || 'unpaid'}
                    onChange={e => onUpdateBooking({ ...selectedBooking, paymentStatus: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                    <option value="unpaid">{isAr ? 'لم يُدفع' : 'Non payé'}</option>
                    <option value="partial">{isAr ? 'جزئي' : 'Partiel'}</option>
                    <option value="paid">{isAr ? 'مدفوع' : 'Payé'}</option>
                  </select>
                </div>
                <select
                  value={selectedBooking.paymentMethod || 'none'}
                  onChange={e => onUpdateBooking({ ...selectedBooking, paymentMethod: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                  <option value="none">{isAr ? 'طريقة الدفع...' : 'Mode de paiement...'}</option>
                  <option value="cash">{isAr ? '💵 نقداً' : '💵 Espèces'}</option>
                  <option value="card">{isAr ? '💳 بطاقة بنكية' : '💳 Carte bancaire'}</option>
                  <option value="virement">{isAr ? '🏦 تحويل بنكي' : '🏦 Virement'}</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-500 font-bold block">{isAr ? 'سعر القطعة' : 'Prix pièce'}</label>
                    <input type="number" min="0" step="0.1"
                      value={selectedBooking.partCost || 0}
                      onChange={e => onUpdateBooking({ ...selectedBooking, partCost: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 text-amber-300 text-center" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-500 font-bold block">{isAr ? 'الربح' : 'Bénéfice'}</label>
                    <p className={`rounded-xl border border-slate-800 bg-slate-900 px-2 py-2 text-center text-xs font-black font-mono ${jobProfit(selectedBooking) < 0 ? 'text-rose-400' : 'text-blue-300'}`}>
                      {jobProfit(selectedBooking)} د.ت
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500">{isAr ? 'الربح = سعر التصليح − سعر القطعة' : 'Bénéfice = prix réparation − prix pièce'}</p>
                <button type="button" onClick={() => triggerNotification(selectedBooking, selectedBooking.status)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 border border-slate-700">
                  <MessageSquare className="w-3.5 h-3.5 text-yellow-400" />
                  {isAr ? 'رسالة واتساب أو SMS' : 'Message WhatsApp ou SMS'}
                </button>
              </div>

              {/* Warranty Badge */}
              {selectedBooking.warrantyExpiry && (
                <div className="flex items-center gap-2 bg-purple-500/10 border border-purple-500/20 rounded-xl p-3">
                  <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
                  <div>
                    <p className="text-[10px] font-bold text-purple-300">{isAr ? 'الضمان نشط' : 'Garantie active'}</p>
                    <p className="text-[11px] text-slate-300">{isAr ? 'ينتهي في:' : 'Expire le :'} <strong>{selectedBooking.warrantyExpiry}</strong></p>
                  </div>
                </div>
              )}

              {/* IMEI Field */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">IMEI / {isAr ? 'الرقم التسلسلي:' : 'Numéro de série :'}</label>
                <input
                  value={selectedBooking.imei || ''}
                  onChange={e => onUpdateBooking({ ...selectedBooking, imei: e.target.value })}
                  placeholder="358xxxxxxxxxx"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
              </div>

              {/* Tech Notes */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isAr ? 'ملاحظات التقني:' : 'Notes du technicien :'}
                </label>
                <textarea rows={3}
                  value={selectedBooking.notes || ''}
                  onChange={e => onUpdateBooking({ ...selectedBooking, notes: e.target.value })}
                  placeholder={isAr ? 'تفاصيل تقنية داخلية...' : 'Notes techniques internes...'}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300 leading-relaxed" />
              </div>

              {/* Status History */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isAr ? 'سجل التحديثات:' : 'Historique des mises à jour :'}
                </label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {[...(selectedBooking.statusLogs || [])].reverse().map((log, i) => {
                    const meta = STATUS_META[log.status];
                    const shopLabel = log.note ? SHOP_STATUS_LABEL[log.note] : undefined;
                    const color = meta?.color || 'text-slate-400';
                    const title = shopLabel ? (isAr ? shopLabel.ar : shopLabel.fr) : meta ? (isAr ? meta.ar : meta.fr) : log.status;
                    return (
                      <div key={i} className="flex gap-2 items-start text-[10px]">
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${color.replace('text-', 'bg-')}`} />
                        <div className="flex-1">
                          <span className={`font-bold ${color}`}>{title}</span>
                          {log.note && <p className="text-slate-500 mt-0.5">{log.note}</p>}
                          <p className="text-slate-700 mt-0.5">{new Date(log.timestamp).toLocaleString(isAr ? 'ar-TN' : 'fr-TN')}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="border-t border-slate-800 pt-4">
                <button onClick={() => { if (confirm(isAr ? 'حذف نهائي؟' : 'Supprimer définitivement ?')) { onDeleteBooking(selectedBooking.id); setSelectedId(null); } }}
                  className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 border border-red-500/20">
                  <Trash2 className="w-3.5 h-3.5" />{isAr ? 'حذف الملف' : 'Supprimer'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Walk-In Form Modal */}
      <AnimatePresence>
        {showWalkIn && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 text-slate-200 rounded-3xl p-6 max-w-md w-full border border-slate-800 shadow-2xl overflow-y-auto max-h-[90vh] space-y-4"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <h3 className="font-extrabold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-500" />
                  {isAr ? 'تسجيل حريف مباشر بالورشة' : 'Enregistrer un client direct'}
                </h3>
                <button onClick={() => setShowWalkIn(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>

              {walkInError && (
                <p className="text-xs text-red-300 bg-red-950/40 border border-red-900 rounded-xl px-3 py-2">{walkInError}</p>
              )}
              {walkInSaved && (
                <p className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-900 rounded-xl px-3 py-2">
                  {isAr ? `تسجّل ${walkInSaved}. اكتب الطلب اللي بعده.` : `${walkInSaved} est enregistré. Saisissez le suivant.`}
                </p>
              )}
              <form onSubmit={handleAddWalkIn} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'الاسم:' : 'Nom :'}</label>
                    <input required value={walkIn.name} onChange={e => setWalkIn(w => ({ ...w, name: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الهاتف:' : 'Téléphone :'}</label>
                    <input required value={walkIn.phone} onChange={e => setWalkIn(w => ({ ...w, phone: e.target.value }))}
                      placeholder="9XXXXXXX" className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">IMEI:</label>
                    <input value={walkIn.imei} onChange={e => setWalkIn(w => ({ ...w, imei: e.target.value }))}
                      placeholder="358..." className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الماركة:' : 'Marque :'}</label>
                    <select value={walkIn.brand} onChange={e => setWalkIn(w => ({ ...w, brand: e.target.value, model: '' }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      {PHONE_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                      <option value="Other">{isAr ? 'أخرى' : 'Autre'}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الموديل:' : 'Modèle :'}</label>
                    <input value={walkIn.model} onChange={e => setWalkIn(w => ({ ...w, model: e.target.value }))}
                      placeholder="iPhone 14..." className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'نوع العطل:' : 'Panne :'}</label>
                    <select value={walkIn.issue} onChange={e => setWalkIn(w => ({ ...w, issue: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      {REPAIR_ISSUES.map(i => <option key={i.id} value={i.id}>{isAr ? i.nameAr.split('(')[0].trim() : i.nameFr.split('(')[0].trim()}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'السعر (د.ت):' : 'Prix (TND) :'}</label>
                    <input type="number" min="0" value={walkIn.price} onChange={e => setWalkIn(w => ({ ...w, price: parseInt(e.target.value) || 0 }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الولاية:' : 'Gouvernorat :'}</label>
                    <select value={walkIn.gov} onChange={e => setWalkIn(w => ({ ...w, gov: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                      {TUNISIAN_GOVERNORATES.map(g => <option key={g.id} value={g.id}>{isAr ? g.nameAr : g.nameFr}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'المدينة:' : 'Ville :'}</label>
                    <input value={walkIn.city} onChange={e => setWalkIn(w => ({ ...w, city: e.target.value }))} required
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'وصف العطل:' : 'Description :'}</label>
                    <textarea rows={2} value={walkIn.desc} onChange={e => setWalkIn(w => ({ ...w, desc: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>
                <div className="flex gap-2 pt-2 justify-end">
                  <button type="button" onClick={() => setShowWalkIn(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition">
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition shadow-lg shadow-emerald-600/20">
                    {isAr ? 'تسجيل ثم التالي' : 'Enregistrer, puis le suivant'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Customer message: WhatsApp click-to-chat or SMS from this device */}
      <AnimatePresence>
        {notification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-950 rounded-3xl overflow-hidden max-w-sm w-full border border-slate-800 shadow-2xl"
            >
              <div className="bg-slate-900 p-4 border-b border-slate-800 text-center relative">
                <span className="text-xs text-slate-200 font-bold">💬 {isAr ? 'إرسال رسالة للحريف' : 'Envoyer un message au client'}</span>
                <button onClick={() => setNotification(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">✕</button>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-[11px] text-slate-400">
                  {isAr ? 'إلى:' : 'À :'} <span className="font-bold text-slate-200">{notification.name}</span>{' '}
                  <span className="font-mono text-slate-300" dir="ltr">{notification.phone}</span>
                </p>
                <textarea
                  rows={5}
                  value={notification.text}
                  onChange={e => setNotification(n => (n ? { ...n, text: e.target.value } : n))}
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 text-xs text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  {isAr
                    ? 'يتحل واتساب ولا تطبيق الـSMS بالرسالة جاهزة — اضغط «إرسال» غادي.'
                    : "WhatsApp ou l'app SMS s'ouvre avec le message pré-rempli — appuyez sur « Envoyer »."}
                </p>
              </div>
              <div className="p-4 bg-slate-900 border-t border-slate-800 grid grid-cols-2 gap-2">
                {CHANNELS.map(ch => (
                  <a
                    key={ch.id}
                    href={ch.id === 'whatsapp' ? whatsappLink(notification.phone, notification.text)
                      : ch.id === 'sms' ? smsLink(notification.phone, notification.text) : undefined}
                    target={ch.id === 'whatsapp' ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    onClick={ch.kind === 'auto' ? (e) => { e.preventDefault(); ch.send(notification.phone, notification.text).then(() => setNotification(null)); } : undefined}
                    className={`text-center font-bold text-xs py-2.5 rounded-xl cursor-pointer transition ${
                      ch.id === 'whatsapp' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isAr ? ch.labelAr : ch.labelFr}
                  </a>
                ))}
                <button onClick={() => setNotification(null)} className="col-span-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs py-2 rounded-xl cursor-pointer transition">
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 80mm Thermal Receipt Modal */}
      <AnimatePresence>
        {showInvoice && (
          <ThermalReceiptModal
            language={language}
            booking={showInvoice}
            onClose={() => setShowInvoice(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
