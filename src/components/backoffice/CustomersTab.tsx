/**
 * CustomersTab — CRM profiles aggregated from bookings
 */
import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Phone, MapPin, Search, ChevronRight, DollarSign, Wrench, Calendar, X } from 'lucide-react';
import { Booking, Language } from '../../types';
import { realizedAmount } from '../../lib/revenue';
import { TUNISIAN_GOVERNORATES, REPAIR_ISSUES } from '../../data';

interface CustomersTabProps {
  language: Language;
  bookings: Booking[];
  onSelectBooking?: (id: string) => void;
}

interface CustomerProfile {
  phone: string;
  name: string;
  governorate: string;
  city: string;
  repairs: Booking[];
  totalSpent: number;
  lastVisit: string;
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/20 text-amber-400',
  diagnosing: 'bg-blue-500/20 text-blue-400',
  repairing: 'bg-purple-500/20 text-purple-400',
  ready: 'bg-green-500/20 text-green-400',
  delivered: 'bg-slate-700/40 text-slate-400',
  cancelled: 'bg-red-500/20 text-red-400',
};

export default function CustomersTab({ language, bookings, onSelectBooking }: CustomersTabProps) {
  const isAr = language === 'ar';
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);

  // Aggregate customers from bookings
  const customers = useMemo<CustomerProfile[]>(() => {
    const map: Record<string, CustomerProfile> = {};
    bookings.forEach(b => {
      const key = b.customerPhone.replace(/\s/g, '');
      if (!map[key]) {
        map[key] = { phone: b.customerPhone, name: b.customerName, governorate: b.governorate, city: b.city, repairs: [], totalSpent: 0, lastVisit: b.createdAt };
      }
      map[key].repairs.push(b);
      map[key].totalSpent += realizedAmount(b);
      if (b.createdAt > map[key].lastVisit) map[key].lastVisit = b.createdAt;
    });
    return Object.values(map).sort((a, b) => b.lastVisit.localeCompare(a.lastVisit));
  }, [bookings]);

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone.includes(search) ||
    c.city.toLowerCase().includes(search.toLowerCase())
  );

  const govName = (id: string) => isAr
    ? (TUNISIAN_GOVERNORATES.find(g => g.id === id)?.nameAr || id)
    : (TUNISIAN_GOVERNORATES.find(g => g.id === id)?.nameFr || id);

  const issueName = (id: string) => isAr
    ? (REPAIR_ISSUES.find(i => i.id === id)?.nameAr || id)
    : (REPAIR_ISSUES.find(i => i.id === id)?.nameFr || id);

  return (
    <div className="w-full space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[
          { label: isAr ? 'إجمالي الزبائن' : 'Total Clients', value: customers.length, color: 'text-blue-400' },
          { label: isAr ? 'زبائن متكررون' : 'Clients Fidèles', value: customers.filter(c => c.repairs.length > 1).length, color: 'text-emerald-400' },
          { label: isAr ? 'متوسط الإنفاق' : 'Panier Moyen', value: `${customers.length ? Math.round(customers.reduce((a, c) => a + c.totalSpent, 0) / customers.length) : 0} د.ت`, color: 'text-amber-400' },
        ].map((s, i) => (
          <div key={i} className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-black mt-1 font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="relative">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder={isAr ? 'ابحث بالاسم، الهاتف، المدينة...' : 'Chercher par nom, tél, ville...'}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs ps-9 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300"
        />
        <Search className="absolute start-3 top-3 w-3.5 h-3.5 text-slate-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {filtered.length === 0 ? (
          <p className="col-span-2 text-center text-slate-500 py-10 font-bold">{isAr ? 'لا يوجد زبائن مطابقون' : 'Aucun client trouvé'}</p>
        ) : filtered.map(c => (
          <motion.div
            key={c.phone}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            onClick={() => setSelectedCustomer(c)}
            className="bg-slate-950 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-blue-500/50 hover:bg-slate-900/50 transition-all group"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-black text-white text-sm shrink-0">
                {c.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white text-sm">{c.name}</h4>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-blue-400 transition shrink-0" />
                </div>
                <p className="text-[11px] text-slate-400 font-mono">{c.phone}</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-slate-600" />
                  <p className="text-[10px] text-slate-500">{govName(c.governorate)} — {c.city}</p>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 text-[10px] text-slate-500 border-t border-slate-800/60 pt-2">
              <span className="flex items-center gap-1"><Wrench className="w-3 h-3" /> {c.repairs.length} {isAr ? 'إصلاح' : 'réparations'}</span>
              <span className="flex items-center gap-1 text-emerald-400"><DollarSign className="w-3 h-3" /> {c.totalSpent} د.ت</span>
              {c.repairs.length > 1 && <span className="bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-bold">{isAr ? 'زبون وفيّ' : 'Fidèle'}</span>}
              <span className="ms-auto flex items-center gap-1"><Calendar className="w-3 h-3" />{c.lastVisit.substring(0, 10)}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Customer Detail Modal */}
      <AnimatePresence>
        {selectedCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 rounded-3xl p-6 max-w-lg w-full border border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-start border-b border-slate-800 pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-black text-white text-lg">
                    {selectedCustomer.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white text-base">{selectedCustomer.name}</h3>
                    <p className="text-xs text-slate-400 font-mono">{selectedCustomer.phone}</p>
                    <p className="text-[10px] text-slate-500">{govName(selectedCustomer.governorate)} — {selectedCustomer.city}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-500">{isAr ? 'إصلاحات' : 'Réparations'}</p>
                  <p className="text-xl font-black text-blue-400 font-mono">{selectedCustomer.repairs.length}</p>
                </div>
                <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-500">{isAr ? 'إجمالي الإنفاق' : 'Total dépensé'}</p>
                  <p className="text-xl font-black text-emerald-400 font-mono">{selectedCustomer.totalSpent}<span className="text-xs"> د.ت</span></p>
                </div>
                <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-500">{isAr ? 'مسلمة' : 'Livrées'}</p>
                  <p className="text-xl font-black text-white font-mono">{selectedCustomer.repairs.filter(r => r.status === 'delivered').length}</p>
                </div>
              </div>

              {/* Repair History */}
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                {isAr ? 'تاريخ الإصلاحات:' : 'Historique des réparations :'}
              </h4>
              <div className="space-y-2">
                {selectedCustomer.repairs.map(r => (
                  <button key={r.id} type="button" onClick={() => { setSelectedCustomer(null); onSelectBooking?.(r.id); }} className="w-full bg-slate-900 rounded-xl p-3 border border-slate-800 flex items-center gap-3 text-start cursor-pointer hover:border-blue-500/40 transition">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-blue-400 font-bold">{r.id}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${STATUS_COLORS[r.status] || ''}`}>
                          {isAr ? (
                            r.status === 'pending' ? 'انتظار' : r.status === 'diagnosing' ? 'تشخيص' :
                            r.status === 'repairing' ? 'إصلاح' : r.status === 'ready' ? 'جاهز' :
                            r.status === 'delivered' ? 'تسليم' : 'ملغى'
                          ) : (
                            r.status === 'pending' ? 'Attente' : r.status === 'diagnosing' ? 'Diagnostic' :
                            r.status === 'repairing' ? 'Réparation' : r.status === 'ready' ? 'Prêt' :
                            r.status === 'delivered' ? 'Livré' : 'Annulé'
                          )}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-200 mt-0.5">{r.phoneBrand} {r.phoneModel}</p>
                      <p className="text-[10px] text-slate-500">{issueName(r.issueType)}</p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-sm font-black text-emerald-400 font-mono">{r.actualPrice || r.estimatedPrice} د.ت</p>
                      <p className="text-[10px] text-slate-500">{r.createdAt.substring(0, 10)}</p>
                      <p className="text-[10px] font-bold text-blue-400">{isAr ? 'فتح الملف' : 'Ouvrir'}</p>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
