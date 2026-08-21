/**
 * RepairsTab — Enhanced repair management with Kanban, IMEI, technician assignment, invoice
 */
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText, Search, Download, Plus, Eye, Trash2, X, Send, MessageSquare,
  LayoutGrid, List, ChevronRight, Printer, ShieldCheck, CreditCard,
  Banknote, ArrowRight, Hash
} from 'lucide-react';
import { Booking, Language, RepairStatus, Technician, InventoryItem } from '../../types';
import { TUNISIAN_GOVERNORATES, PHONE_BRANDS, BRAND_MODELS, REPAIR_ISSUES } from '../../data';
import CabineLogo from '../CabineLogo';

interface RepairsTabProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
  inventory: InventoryItem[];
  onUpdateBooking: (b: Booking) => void;
  onAddBooking: (b: Booking) => void;
  onDeleteBooking: (id: string) => void;
}

const STATUS_ORDER: RepairStatus[] = ['pending','diagnosing','repairing','ready','delivered','cancelled'];

const STATUS_META: Record<RepairStatus, { ar: string; fr: string; color: string; bg: string; border: string }> = {
  pending:    { ar: 'تم التلقي',     fr: 'Reçu',        color: 'text-amber-400',  bg: 'bg-amber-500/10',  border: 'border-amber-500/20' },
  diagnosing: { ar: 'تحت التشخيص',  fr: 'Diagnostic',  color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/20' },
  repairing:  { ar: 'جاري الإصلاح', fr: 'Réparation',  color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
  ready:      { ar: 'جاهز للاستلام',fr: 'Prêt',        color: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/20' },
  delivered:  { ar: 'تم التسليم',   fr: 'Livré',       color: 'text-slate-300',  bg: 'bg-slate-800/40',  border: 'border-slate-700' },
  cancelled:  { ar: 'ملغى',         fr: 'Annulé',      color: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/20' },
};

export default function RepairsTab({
  language, bookings, technicians, inventory,
  onUpdateBooking, onAddBooking, onDeleteBooking
}: RepairsTabProps) {
  const isAr = language === 'ar';
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [govFilter, setGovFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [showInvoice, setShowInvoice] = useState<Booking | null>(null);
  const [notification, setNotification] = useState<{ phone: string; text: string } | null>(null);

  // Walk-in form state
  const [walkIn, setWalkIn] = useState({
    name: '', phone: '', brand: 'Apple', model: '', issue: 'screen',
    desc: '', gov: 'tunis', city: '', price: 100, imei: ''
  });

  const filtered = useMemo(() => bookings.filter(b => {
    const q = searchTerm.toLowerCase();
    const matchSearch = b.customerName.toLowerCase().includes(q) || b.customerPhone.includes(q) ||
      b.id.toLowerCase().includes(q) || b.phoneModel.toLowerCase().includes(q) ||
      (b.imei || '').toLowerCase().includes(q);
    return matchSearch && (statusFilter === 'all' || b.status === statusFilter) && (govFilter === 'all' || b.governorate === govFilter);
  }), [bookings, searchTerm, statusFilter, govFilter]);

  const selectedBooking = useMemo(() => bookings.find(b => b.id === selectedId) || null, [bookings, selectedId]);

  const handleStatusChange = (bookingId: string, newStatus: RepairStatus) => {
    const target = bookings.find(b => b.id === bookingId);
    if (!target) return;
    const logMessages: Record<string, { ar: string; fr: string }> = {
      diagnosing: { ar: 'جاري تشخيص الهاتف وتحديد المشكلة.', fr: 'Téléphone en cours d\'inspection technique.' },
      repairing:  { ar: 'تم توفير قطع الغيار وبدأ الإصلاح.', fr: 'Réparation en cours, pièces certifiées utilisées.' },
      ready:      { ar: 'تم الإصلاح بنجاح، الهاتف جاهز للاستلام.', fr: 'Appareil réparé avec succès, prêt pour le retrait.' },
      delivered:  { ar: 'استلم الحريف جهازه ودفع مستحقات الصيانة.', fr: 'Appareil remis au client avec garantie activée.' },
      cancelled:  { ar: 'تم إلغاء الطلب.', fr: 'Demande de réparation annulée.' },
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
      ...(warrantyExpiry ? { warrantyExpiry, warrantyDays: issueData?.warrantyDays } : {}),
      statusLogs: [...target.statusLogs, {
        status: newStatus,
        timestamp: new Date().toISOString(),
        note: logMessages[newStatus] ? (isAr ? logMessages[newStatus].ar : logMessages[newStatus].fr) : ''
      }]
    };
    onUpdateBooking(updated);
    triggerNotification(updated, newStatus);
  };

  const triggerNotification = (b: Booking, status: RepairStatus) => {
    const msgs: Partial<Record<RepairStatus, string>> = {
      diagnosing: isAr
        ? `مرحباً ${b.customerName}، هاتفك ${b.phoneBrand} ${b.phoneModel} قيد التشخيص في Cabine Repair.`
        : `Bonjour ${b.customerName}, votre ${b.phoneBrand} ${b.phoneModel} est en diagnostic chez Cabine Repair.`,
      ready: isAr
        ? `بشرى سارة ${b.customerName} 🎉 هاتفك جاهز! التكلفة: ${b.actualPrice || b.estimatedPrice} د.ت.`
        : `Bonne nouvelle ${b.customerName} 🎉 Votre appareil est prêt ! ${b.actualPrice || b.estimatedPrice} TND.`,
      delivered: isAr
        ? `شكراً ${b.customerName}! ضمانك مفعّل. Cabine Repair.`
        : `Merci ${b.customerName} ! Votre garantie est activée. Cabine Repair.`,
    };
    if (msgs[status]) setNotification({ phone: b.customerPhone, text: msgs[status]! });
  };

  const handleAddWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkIn.name.trim() || !walkIn.phone.trim()) return;
    const id = `FIX-TN-${Math.floor(10000 + Math.random() * 90000)}`;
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
    onAddBooking(newBooking);
    setSelectedId(id);
    setShowWalkIn(false);
    setWalkIn({ name: '', phone: '', brand: 'Apple', model: '', issue: 'screen', desc: '', gov: 'tunis', city: '', price: 100, imei: '' });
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
    <div className="space-y-6">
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
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setShowWalkIn(true)}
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
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs pl-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300" />
          <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300">
          <option value="all">{isAr ? 'جميع الحالات' : 'Tous les statuts'}</option>
          {STATUS_ORDER.map(s => <option key={s} value={s}>{isAr ? STATUS_META[s].ar : STATUS_META[s].fr}</option>)}
        </select>
        <select value={govFilter} onChange={e => setGovFilter(e.target.value)}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300">
          <option value="all">{isAr ? 'جميع الولايات' : 'Toutes les régions'}</option>
          {TUNISIAN_GOVERNORATES.map(g => <option key={g.id} value={g.id}>{isAr ? g.nameAr : g.nameFr}</option>)}
        </select>
      </div>

      {viewMode === 'kanban' ? (
        /* ===== KANBAN VIEW ===== */
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-max">
            {(['pending','diagnosing','repairing','ready','delivered'] as RepairStatus[]).map(status => {
              const meta = STATUS_META[status];
              const colBookings = filtered.filter(b => b.status === status);
              return (
                <div key={status} className="w-64 shrink-0">
                  <div className={`flex items-center gap-2 mb-3 px-3 py-2 rounded-xl border ${meta.bg} ${meta.border}`}>
                    <span className={`text-xs font-bold ${meta.color}`}>{isAr ? meta.ar : meta.fr}</span>
                    <span className={`ml-auto text-[10px] font-black ${meta.color} font-mono`}>{colBookings.length}</span>
                  </div>
                  <div className="space-y-2 min-h-20">
                    {colBookings.map(b => (
                      <motion.div key={b.id} layout
                        onClick={() => setSelectedId(b.id)}
                        className={`bg-slate-950 border rounded-xl p-3 cursor-pointer hover:border-blue-500/50 transition-all ${selectedId === b.id ? 'border-blue-500' : 'border-slate-800'}`}>
                        <p className="text-[10px] font-mono text-blue-400 font-bold">{b.id}</p>
                        <p className="text-xs font-bold text-white mt-0.5 truncate">{b.customerName}</p>
                        <p className="text-[10px] text-slate-400">{b.phoneBrand} {b.phoneModel}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-[9px] text-slate-500">{b.preferredDate}</span>
                          <span className="text-xs font-bold text-emerald-400 font-mono">{b.actualPrice || b.estimatedPrice} د.ت</span>
                        </div>
                        {b.technicianId && (
                          <div className="mt-1.5 flex items-center gap-1">
                            {(() => {
                              const t = technicians.find(t => t.id === b.technicianId);
                              return t ? (
                                <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black text-white shrink-0"
                                  style={{ backgroundColor: t.color || '#3b82f6' }}>{t.name.charAt(0)}</div>
                              ) : null;
                            })()}
                            <span className="text-[9px] text-slate-500">{techName(b.technicianId)}</span>
                          </div>
                        )}
                      </motion.div>
                    ))}
                    {colBookings.length === 0 && (
                      <div className="border border-dashed border-slate-800 rounded-xl p-4 text-center text-slate-700 text-[10px]">
                        {isAr ? 'لا توجد طلبات' : 'Aucun dossier'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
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
                    {isAr ? '😔 لم نجد طلبات مطابقة.' : '😔 Aucun dossier correspondant.'}
                  </td></tr>
                ) : filtered.map(b => {
                  const meta = STATUS_META[b.status];
                  const tech = technicians.find(t => t.id === b.technicianId);
                  return (
                    <tr key={b.id} onClick={() => setSelectedId(b.id)}
                      className={`hover:bg-slate-900/50 transition-colors cursor-pointer ${selectedId === b.id ? 'bg-blue-600/10 border-l-4 border-l-blue-500' : ''}`}>
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-blue-400 text-[11px]">{b.id}</p>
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
                          {isAr ? meta.ar : meta.fr}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-emerald-400 font-mono text-sm">{b.actualPrice || b.estimatedPrice} د.ت</p>
                        <p className="text-[10px] text-slate-500">{b.actualPrice ? (isAr ? 'نهائي' : 'Final') : (isAr ? 'تقديري' : 'Estimé')}</p>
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
                <h3 className="font-black text-yellow-400 font-mono text-base">{selectedBooking.id}</h3>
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
                  {STATUS_ORDER.map(st => {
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
                  {[...selectedBooking.statusLogs].reverse().map((log, i) => {
                    const meta = STATUS_META[log.status];
                    return (
                      <div key={i} className="flex gap-2 items-start text-[10px]">
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${meta.color.replace('text-', 'bg-')}`} />
                        <div className="flex-1">
                          <span className={`font-bold ${meta.color}`}>{isAr ? meta.ar : meta.fr}</span>
                          {log.note && <p className="text-slate-500 mt-0.5">{log.note}</p>}
                          <p className="text-slate-700 mt-0.5">{new Date(log.timestamp).toLocaleString(isAr ? 'ar-TN' : 'fr-TN')}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 border-t border-slate-800 pt-4">
                <button onClick={() => triggerNotification(selectedBooking, selectedBooking.status)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 border border-slate-700">
                  <MessageSquare className="w-3.5 h-3.5 text-yellow-400" />
                  {isAr ? 'محاكاة SMS' : 'Simuler SMS'}
                </button>
                <button onClick={() => { if (confirm(isAr ? 'حذف نهائي؟' : 'Supprimer définitivement ?')) { onDeleteBooking(selectedBooking.id); setSelectedId(null); } }}
                  className="flex-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold py-2 px-3 rounded-xl cursor-pointer transition flex items-center justify-center gap-1.5 border border-red-500/20">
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
                    {isAr ? 'تسجيل' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SMS Notification Sim */}
      <AnimatePresence>
        {notification && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-950 rounded-3xl overflow-hidden max-w-sm w-full border border-slate-800 shadow-2xl"
            >
              <div className="bg-slate-900 p-4 border-b border-slate-800 text-center relative">
                <div className="w-16 h-3 bg-black rounded-full mx-auto mb-2" />
                <span className="text-[10px] text-slate-400 font-mono">📱 {isAr ? 'محاكاة إشعار SMS' : 'SIMULATION SMS'}</span>
                <button onClick={() => setNotification(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">✕</button>
              </div>
              <div className="p-6 space-y-4">
                <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-2">
                    <span className="text-blue-400 font-bold">💬 CABINE_REPAIR</span>
                    <span>{isAr ? 'الآن' : 'Maintenant'}</span>
                  </div>
                  <p className="text-xs text-white leading-relaxed" dir="rtl">{notification.text}</p>
                </div>
                <p className="text-[10px] text-slate-500 text-center">{isAr ? 'يُرسل تلقائياً إلى:' : 'Envoi automatique vers :'} {notification.phone}</p>
              </div>
              <div className="p-4 bg-slate-900 border-t border-slate-800">
                <button onClick={() => setNotification(null)} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 rounded-xl cursor-pointer transition">
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Invoice Modal */}
      <AnimatePresence>
        {showInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
              id="invoice-print"
            >
              <div className="bg-slate-900 p-4 flex items-center justify-between">
                <CabineLogo size="sm" variant="horizontal" textColor="text-white" />
                <div className="flex gap-2">
                  <button onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5" />{isAr ? 'طباعة' : 'Imprimer'}
                  </button>
                  <button onClick={() => setShowInvoice(null)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
                </div>
              </div>
              <div className="p-6 space-y-5 text-slate-800" dir={isAr ? 'rtl' : 'ltr'}>
                <div className="text-center border-b border-slate-200 pb-4">
                  <h2 className="text-lg font-black">{isAr ? 'فاتورة صيانة' : 'Facture de Réparation'}</h2>
                  <p className="text-xs text-slate-500 font-mono">{showInvoice.id}</p>
                  <p className="text-[11px] text-slate-400">{new Date().toLocaleDateString(isAr ? 'ar-TN' : 'fr-TN')}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-400 text-[10px] uppercase mb-1">{isAr ? 'الزبون' : 'Client'}</p>
                    <p className="font-bold">{showInvoice.customerName}</p>
                    <p className="text-slate-500">{showInvoice.customerPhone}</p>
                    <p className="text-slate-500">{govName(showInvoice.governorate)} — {showInvoice.city}</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-400 text-[10px] uppercase mb-1">{isAr ? 'الجهاز' : 'Appareil'}</p>
                    <p className="font-bold">{showInvoice.phoneBrand} {showInvoice.phoneModel}</p>
                    {showInvoice.imei && <p className="text-slate-500 font-mono text-[10px]">IMEI: {showInvoice.imei}</p>}
                  </div>
                </div>

                <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-2 text-left">{isAr ? 'الخدمة' : 'Prestation'}</th>
                      <th className="p-2 text-right">{isAr ? 'المبلغ' : 'Montant'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-slate-100">
                      <td className="p-2">{issueName(showInvoice.issueType).split('(')[0].trim()}</td>
                      <td className="p-2 text-right font-bold font-mono">{showInvoice.actualPrice || showInvoice.estimatedPrice} د.ت</td>
                    </tr>
                    <tr className="border-t border-slate-200 bg-slate-50">
                      <td className="p-2 font-black">{isAr ? 'الإجمالي' : 'Total TTC'}</td>
                      <td className="p-2 text-right font-black text-lg font-mono text-emerald-600">{showInvoice.actualPrice || showInvoice.estimatedPrice} د.ت</td>
                    </tr>
                  </tbody>
                </table>

                {showInvoice.warrantyExpiry && (
                  <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-xl p-3">
                    <ShieldCheck className="w-4 h-4 text-purple-500 shrink-0" />
                    <p className="text-[11px] text-purple-700 font-bold">
                      {isAr ? `ضمان صيانة حتى ${showInvoice.warrantyExpiry}` : `Garantie valable jusqu'au ${showInvoice.warrantyExpiry}`}
                    </p>
                  </div>
                )}

                <p className="text-[10px] text-slate-400 text-center">
                  Cabine Repair — contact@cabinerepair.tn — {isAr ? 'شكراً لثقتكم' : 'Merci de votre confiance'}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
