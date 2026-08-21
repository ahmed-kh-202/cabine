/**
 * DashboardTab — Enhanced KPI dashboard with SVG charts
 */
import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Smartphone, Clock, Activity, DollarSign, TrendingUp, CheckCircle,
  AlertTriangle, Wrench, Users, Package, BarChart3, Timer
} from 'lucide-react';
import { Booking, Language, Technician } from '../../types';
import { REPAIR_ISSUES, TUNISIAN_GOVERNORATES } from '../../data';

interface DashboardTabProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
}

function StatCard({
  label, value, sub, icon, color, trend
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ReactNode; color: string; trend?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-950 p-5 rounded-2xl border border-slate-800 shadow-lg relative overflow-hidden group hover:border-slate-700 transition-all"
    >
      <div className={`absolute top-0 left-0 h-1 w-full ${color}`} />
      <div className="flex justify-between items-start">
        <span className="text-slate-400 text-xs font-bold tracking-wider uppercase block">{label}</span>
        <div className={`p-2 rounded-xl bg-slate-900 border border-slate-800 group-hover:scale-110 transition-transform`}>
          {icon}
        </div>
      </div>
      <span className="text-3xl font-extrabold text-white mt-3 block font-mono">{value}</span>
      {sub && <span className="text-[10px] text-slate-500 block mt-1">{sub}</span>}
      {trend !== undefined && (
        <div className={`mt-2 text-[10px] font-bold flex items-center gap-1 ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
          <TrendingUp className={`w-3 h-3 ${trend < 0 ? 'rotate-180' : ''}`} />
          {trend >= 0 ? '+' : ''}{trend}% vs mois dernier
        </div>
      )}
    </motion.div>
  );
}

// Simple SVG bar chart
function RevenueBarChart({ data, language }: { data: { label: string; value: number }[]; language: Language }) {
  const max = Math.max(...data.map(d => d.value), 1);
  const barW = 100 / data.length;
  return (
    <div className="relative h-40">
      <svg viewBox="0 0 400 120" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        {data.map((d, i) => {
          const h = (d.value / max) * 100;
          const x = i * (400 / data.length) + 3;
          const w = (400 / data.length) - 6;
          return (
            <g key={i}>
              <rect
                x={x} y={120 - h} width={w} height={h}
                fill="url(#barGrad)" rx="3"
                className="hover:opacity-80 transition-opacity"
              />
              {d.value > 0 && (
                <text x={x + w / 2} y={115 - h} textAnchor="middle" fill="#94a3b8" fontSize="8" fontWeight="bold">
                  {d.value > 0 ? `${d.value}TND` : ''}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between mt-1 px-1">
        {data.map((d, i) => (
          <span key={i} className="text-[9px] text-slate-500 font-bold">{d.label}</span>
        ))}
      </div>
    </div>
  );
}

// Donut chart for issue breakdown
function IssueDonut({ data, language }: { data: { label: string; count: number; color: string }[]; language: Language }) {
  const total = data.reduce((a, b) => a + b.count, 0) || 1;
  let cumulative = 0;
  const r = 40;
  const cx = 60, cy = 60;
  const circumference = 2 * Math.PI * r;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e293b" strokeWidth="18" />
        {data.map((d, i) => {
          const pct = d.count / total;
          const dash = pct * circumference;
          const offset = -cumulative * circumference;
          cumulative += pct;
          return (
            <circle
              key={i}
              cx={cx} cy={cy} r={r}
              fill="none"
              stroke={d.color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={offset}
              style={{ transform: 'rotate(-90deg)', transformOrigin: `${cx}px ${cy}px` }}
            />
          );
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" fill="white" fontSize="13" fontWeight="bold">{total}</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="#64748b" fontSize="7">total</text>
      </svg>
      <div className="flex flex-col gap-1.5">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
            <span className="text-[10px] text-slate-400 leading-tight">{d.label}</span>
            <span className="text-[10px] font-bold text-white ml-auto">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardTab({ language, bookings, technicians }: DashboardTabProps) {
  const isAr = language === 'ar';

  const stats = useMemo(() => {
    const total = bookings.length;
    const pending = bookings.filter(b => b.status === 'pending').length;
    const active = bookings.filter(b => ['diagnosing', 'repairing'].includes(b.status)).length;
    const ready = bookings.filter(b => b.status === 'ready').length;
    const completed = bookings.filter(b => b.status === 'delivered').length;
    const cancelled = bookings.filter(b => b.status === 'cancelled').length;
    const revenue = bookings.reduce((acc, b) => b.status === 'delivered' ? acc + (b.actualPrice || b.estimatedPrice) : acc, 0);
    const pending_revenue = bookings.filter(b => ['pending','diagnosing','repairing','ready'].includes(b.status))
      .reduce((acc, b) => acc + (b.estimatedPrice || 0), 0);

    // Avg turnaround time for delivered
    const delivered = bookings.filter(b => b.status === 'delivered' && b.statusLogs.length >= 2);
    const avgHours = delivered.length > 0 ? Math.round(
      delivered.reduce((acc, b) => {
        const first = new Date(b.statusLogs[0].timestamp).getTime();
        const last = new Date(b.statusLogs[b.statusLogs.length - 1].timestamp).getTime();
        return acc + (last - first) / 3600000;
      }, 0) / delivered.length
    ) : 0;

    // Today's queue
    const today = new Date().toISOString().split('T')[0];
    const todayBookings = bookings.filter(b => b.preferredDate === today || b.createdAt.startsWith(today));

    // Last 7 days revenue breakdown
    const days7: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayRevenue = bookings
        .filter(b => b.status === 'delivered' && b.createdAt.startsWith(dateStr))
        .reduce((acc, b) => acc + (b.actualPrice || b.estimatedPrice), 0);
      days7.push({
        label: ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'][d.getDay()],
        value: dayRevenue
      });
    }

    // Issue breakdown for donut
    const issueCounts: Record<string, number> = {};
    bookings.forEach(b => { issueCounts[b.issueType] = (issueCounts[b.issueType] || 0) + 1; });
    const issueColors: Record<string, string> = {
      screen: '#3b82f6', battery: '#f59e0b', charging: '#8b5cf6',
      water_damage: '#06b6d4', camera: '#ec4899', sound: '#10b981',
      software: '#f97316', other: '#64748b'
    };
    const issueDonut = Object.entries(issueCounts).map(([id, count]) => ({
      label: isAr ? (REPAIR_ISSUES.find(i => i.id === id)?.nameAr || id) : (REPAIR_ISSUES.find(i => i.id === id)?.nameFr || id),
      count,
      color: issueColors[id] || '#64748b'
    })).sort((a, b) => b.count - a.count);

    // Tech load
    const techLoad: Record<string, number> = {};
    bookings.filter(b => b.technicianId && ['diagnosing','repairing','ready'].includes(b.status)).forEach(b => {
      if (b.technicianId) techLoad[b.technicianId] = (techLoad[b.technicianId] || 0) + 1;
    });

    return { total, pending, active, ready, completed, cancelled, revenue, pending_revenue, avgHours, todayBookings, days7, issueDonut, techLoad };
  }, [bookings, language]);

  return (
    <div className="space-y-8">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={isAr ? 'إجمالي الطلبات' : 'Total Dossiers'}
          value={stats.total}
          sub={isAr ? 'كامل قاعدة البيانات' : 'Tous les dossiers'}
          icon={<Smartphone className="w-4 h-4 text-blue-400" />}
          color="bg-blue-500"
        />
        <StatCard
          label={isAr ? 'قيد الانتظار' : 'En Attente'}
          value={stats.pending}
          sub={isAr ? 'تنتظر تأكيد الاستلام' : 'À valider / réceptionner'}
          icon={<Clock className="w-4 h-4 text-amber-400" />}
          color="bg-amber-500"
        />
        <StatCard
          label={isAr ? 'جاري العمل عليها' : 'En Cours'}
          value={stats.active}
          sub={isAr ? 'تحت التشخيص والإصلاح' : 'Diagnostic + Réparation'}
          icon={<Activity className="w-4 h-4 text-purple-400" />}
          color="bg-purple-500"
        />
        <StatCard
          label={isAr ? 'رقم الأعمال المحقق' : 'Chiffre d\'Affaires'}
          value={`${stats.revenue} د.ت`}
          sub={isAr ? `${stats.pending_revenue} د.ت في الطريق` : `${stats.pending_revenue} TND en cours`}
          icon={<DollarSign className="w-4 h-4 text-emerald-400" />}
          color="bg-emerald-500"
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 flex items-center gap-3">
          <div className="bg-green-500/10 p-2.5 rounded-xl border border-green-500/20">
            <CheckCircle className="w-5 h-5 text-green-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">{isAr ? 'مسلمة بنجاح' : 'Livrés'}</p>
            <p className="text-xl font-black text-white font-mono">{stats.completed}</p>
          </div>
        </div>
        <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 flex items-center gap-3">
          <div className="bg-sky-500/10 p-2.5 rounded-xl border border-sky-500/20">
            <Wrench className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">{isAr ? 'جاهزة للاستلام' : 'Prêts retrait'}</p>
            <p className="text-xl font-black text-white font-mono">{stats.ready}</p>
          </div>
        </div>
        <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 flex items-center gap-3">
          <div className="bg-orange-500/10 p-2.5 rounded-xl border border-orange-500/20">
            <Timer className="w-5 h-5 text-orange-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">{isAr ? 'متوسط وقت الإصلاح' : 'Durée moy. réparation'}</p>
            <p className="text-xl font-black text-white font-mono">{stats.avgHours}h</p>
          </div>
        </div>
        <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 flex items-center gap-3">
          <div className="bg-red-500/10 p-2.5 rounded-xl border border-red-500/20">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <p className="text-xs text-slate-400">{isAr ? 'ملغى' : 'Annulés'}</p>
            <p className="text-xl font-black text-white font-mono">{stats.cancelled}</p>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-blue-400" />
            <h3 className="font-bold text-sm text-slate-200">
              {isAr ? 'مداخيل الأيام السبعة الأخيرة (د.ت)' : 'Revenus — 7 derniers jours (TND)'}
            </h3>
          </div>
          <RevenueBarChart data={stats.days7} language={language} />
        </div>

        {/* Issue Donut */}
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-purple-400" />
            <h3 className="font-bold text-sm text-slate-200">
              {isAr ? 'توزيع الأعطال المصلّحة' : 'Répartition par type de panne'}
            </h3>
          </div>
          {stats.issueDonut.length > 0
            ? <IssueDonut data={stats.issueDonut} language={language} />
            : <p className="text-slate-600 text-xs py-8 text-center">{isAr ? 'لا توجد بيانات بعد' : 'Aucune donnée'}</p>
          }
        </div>
      </div>

      {/* Today's Queue + Tech Load */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today Queue */}
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-sm text-slate-200">
              {isAr ? 'مواعيد اليوم' : 'File d\'attente du jour'}
            </h3>
            <span className="ml-auto bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {stats.todayBookings.length}
            </span>
          </div>
          {stats.todayBookings.length === 0 ? (
            <p className="text-slate-600 text-xs text-center py-6">{isAr ? 'لا مواعيد مسجلة اليوم' : 'Aucun rendez-vous aujourd\'hui'}</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {stats.todayBookings.map(b => (
                <div key={b.id} className="flex items-center gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${
                    b.status === 'pending' ? 'bg-amber-400' :
                    b.status === 'diagnosing' ? 'bg-blue-400' :
                    b.status === 'repairing' ? 'bg-purple-400' :
                    b.status === 'ready' ? 'bg-green-400' : 'bg-slate-400'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{b.customerName}</p>
                    <p className="text-[10px] text-slate-500">{b.phoneBrand} {b.phoneModel}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">{b.preferredTimeSlot.split('-')[0]}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Technician Load */}
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-slate-200">
              {isAr ? 'حمل عمل التقنيين الحالي' : 'Charge de travail des techniciens'}
            </h3>
          </div>
          {technicians.filter(t => t.status === 'active').length === 0 ? (
            <p className="text-slate-600 text-xs text-center py-6">{isAr ? 'لم يتم إضافة تقنيين بعد' : 'Aucun technicien enregistré'}</p>
          ) : (
            <div className="space-y-3">
              {technicians.filter(t => t.status === 'active').map(tech => {
                const load = stats.techLoad[tech.id] || 0;
                const completed = bookings.filter(b => b.technicianId === tech.id && b.status === 'delivered').length;
                return (
                  <div key={tech.id} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0"
                        style={{ backgroundColor: tech.color || '#3b82f6' }}>
                        {tech.name.charAt(0)}
                      </div>
                      <span className="text-xs font-bold text-slate-200 flex-1">{tech.name}</span>
                      <span className="text-[10px] font-mono text-slate-400">{load} {isAr ? 'نشط' : 'actifs'}</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min((load / 5) * 100, 100)}%`,
                          backgroundColor: tech.color || '#3b82f6'
                        }}
                      />
                    </div>
                    <p className="text-[9px] text-slate-600">{completed} {isAr ? 'مكتملة إجمالاً' : 'terminées au total'}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
