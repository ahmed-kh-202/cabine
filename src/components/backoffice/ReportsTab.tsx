/**
 * ReportsTab — Analytics, revenue charts, monthly summary, PDF print
 */
import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp, DollarSign, Wrench, Printer, Award, Archive, Loader2, Download } from 'lucide-react';
import { Booking, Language, Technician } from '../../types';
import { REPAIR_ISSUES, TUNISIAN_GOVERNORATES } from '../../data';
import { localISODate, shiftISODate } from '../../lib/dates';
import { realizedAmount, realizedDay, roundMoney } from '../../lib/revenue';
import { MoneyBreakdown } from './ExpensesTab';

interface ReportsTabProps {
  language: Language;
  bookings: Booking[];
  historyBookings: Booking[];
  loadHistoryBookings: (from: Date, to: Date) => Promise<Booking[]>;
  technicians: Technician[];
}

function SvgBar({ data, maxVal, color = '#3b82f6' }: { data: { label: string; value: number }[]; maxVal?: number; color?: string }) {
  const max = maxVal ?? Math.max(...data.map(d => d.value), 1);
  const total = data.length;
  const barW = 400 / total;
  return (
    <div className="relative h-36" dir="ltr">
      <svg viewBox="0 0 400 110" className="w-full h-28" preserveAspectRatio="none">
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map(p => (
          <line key={p} x1="0" y1={110 - p * 100} x2="400" y2={110 - p * 100} stroke="#1e293b" strokeWidth="0.8" />
        ))}
        <defs>
          <linearGradient id={`grad${color.replace('#','')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.9" />
            <stop offset="100%" stopColor={color} stopOpacity="0.3" />
          </linearGradient>
        </defs>
        {data.map((d, i) => {
          const h = max > 0 ? (d.value / max) * 95 : 0;
          const x = i * barW + barW * 0.1;
          const w = barW * 0.8;
          return (
            <g key={i}>
              <rect x={x} y={110 - h} width={w} height={h} fill={`url(#grad${color.replace('#','')})`} rx="3" />
              {d.value > 0 && (
                <text x={x + w / 2} y={104 - h} textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="bold">
                  {d.value}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between px-1">
        {data.map((d, i) => <span key={i} className="text-[9px] text-slate-500 font-bold truncate" style={{ width: `${100/total}%`, textAlign:'center' }}>{d.label}</span>)}
      </div>
    </div>
  );
}

function DonutSmall({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  const r = 35, cx = 45, cy = 45, circ = 2 * Math.PI * r;
  let cum = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 90 90" className="w-20 h-20 shrink-0">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e293b" strokeWidth="14" />
        {data.map((d, i) => {
          const pct = d.value / total;
          const dash = pct * circ;
          const offset = -cum * circ;
          cum += pct;
          return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={d.color} strokeWidth="14"
            strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={offset}
            style={{ transform: 'rotate(-90deg)', transformOrigin: `${cx}px ${cy}px` }} />;
        })}
        <text x={cx} y={cy + 5} textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">{total}</text>
      </svg>
      <div className="space-y-1 flex-1 min-w-0">
        {data.slice(0, 5).map((d, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full shrink-0" style={{ background: d.color }} />
            <span className="text-[10px] text-slate-400 truncate flex-1">{d.label}</span>
            <span className="text-[10px] font-bold text-white">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsTab({ language, bookings, historyBookings, loadHistoryBookings, technicians }: ReportsTabProps) {
  const isAr = language === 'ar';
  const [period, setPeriod] = useState<'7' | '30' | '90'>('30');

  // History section state
  const today = new Date().toISOString().split('T')[0];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
  const [histFrom, setHistFrom] = useState(thirtyDaysAgo);
  const [histTo, setHistTo] = useState(today);
  const [histLoading, setHistLoading] = useState(false);
  const [archiveRows, setArchiveRows] = useState<Booking[] | null>(null);

  const records = useMemo(() => {
    const seen = new Set<string>();
    const out: Booking[] = [];
    for (const b of [...bookings, ...historyBookings]) {
      if (seen.has(b.id)) continue;
      seen.add(b.id);
      out.push(b);
    }
    return out;
  }, [bookings, historyBookings]);

  const handleLoadHistory = async () => {
    setHistLoading(true);
    try {
      const rows = await loadHistoryBookings(new Date(histFrom + 'T00:00:00'), new Date(histTo + 'T23:59:59'));
      setArchiveRows(rows);
    } finally {
      setHistLoading(false);
    }
  };

  const shownArchive = archiveRows ?? historyBookings;

  const data = useMemo(() => {
    const days = parseInt(period);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const periodBookings = records.filter(b => new Date(b.createdAt) >= cutoff);
    const delivered = periodBookings.filter(b => b.status === 'delivered');
    const realizedInPeriod = records.filter(b => {
      const day = realizedDay(b);
      return !!day && new Date(`${day}T12:00:00`) >= cutoff && realizedAmount(b) > 0;
    });

    // Revenue by day (last 7) or by week (last 30/90)
    const chartData: { label: string; value: number }[] = [];
    if (days === 7) {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const ds = localISODate(d);
        const v = roundMoney(realizedInPeriod.filter(b => realizedDay(b) === ds).reduce((a, b) => a + realizedAmount(b), 0));
        const days_ar = ['أحد','اثن','ثلا','أربع','خمي','جمع','سبت'];
        const days_fr = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
        chartData.push({ label: isAr ? days_ar[d.getDay()] : days_fr[d.getDay()], value: v });
      }
    } else {
      const weeks = days === 30 ? 4 : 12;
      for (let i = weeks - 1; i >= 0; i--) {
        const from = new Date(); from.setDate(from.getDate() - (i + 1) * (days / weeks));
        const to = new Date(); to.setDate(to.getDate() - i * (days / weeks));
        const v = roundMoney(realizedInPeriod.filter(b => { const d = new Date(`${realizedDay(b)}T12:00:00`); return d >= from && d < to; }).reduce((a, b) => a + realizedAmount(b), 0));
        chartData.push({ label: `S${weeks - i}`, value: v });
      }
    }

    const totalRevenue = roundMoney(realizedInPeriod.reduce((a, b) => a + realizedAmount(b), 0));
    const avgTicket = delivered.length ? Math.round(totalRevenue / delivered.length) : 0;
    const completionRate = periodBookings.length ? Math.round((delivered.length / periodBookings.length) * 100) : 0;

    const issueCols = ['#3b82f6','#f59e0b','#8b5cf6','#06b6d4','#ec4899','#10b981','#f97316','#64748b'];
    const issueCounts = REPAIR_ISSUES.map((iss, i) => ({
      label: isAr ? iss.nameAr.split('(')[0].trim() : iss.nameFr.split('(')[0].trim(),
      value: periodBookings.filter(b => b.issueType === iss.id).length,
      color: issueCols[i]
    })).filter(d => d.value > 0).sort((a, b) => b.value - a.value);

    const govCounts = TUNISIAN_GOVERNORATES.map(gov => ({
      label: isAr ? gov.nameAr : gov.nameFr,
      value: periodBookings.filter(b => b.governorate === gov.id).length
    })).filter(d => d.value > 0).sort((a, b) => b.value - a.value).slice(0, 7);

    const techPerf = technicians.map(tech => {
      const done = delivered.filter(b => b.technicianId === tech.id);
      const mine = realizedInPeriod.filter(b => b.technicianId === tech.id);
      return { tech, count: done.length, revenue: roundMoney(mine.reduce((a, b) => a + realizedAmount(b), 0)) };
    }).sort((a, b) => b.count - a.count);

    return { chartData, totalRevenue, avgTicket, completionRate, delivered: delivered.length, total: periodBookings.length, issueCounts, govCounts, techPerf };
  }, [records, technicians, period, language, isAr]);

  const periodLabel = (v: string) => v === '7' ? (isAr ? '7 أيام' : '7 jours') : v === '30' ? (isAr ? '30 يوم' : '30 jours') : (isAr ? '3 أشهر' : '3 mois');

  return (
    <div className="w-full space-y-5">
      {/* Period selector */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-extrabold text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-400" />
          {isAr ? 'تقارير ومؤشرات الأداء' : 'Rapports & Indicateurs de performance'}
        </h2>
        <div className="flex gap-2">
          {(['7','30','90'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${period === p ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}>
              {periodLabel(p)}
            </button>
          ))}
          <button onClick={() => window.print()}
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-slate-800 bg-slate-950 text-slate-400 hover:text-white hover:border-slate-600 transition cursor-pointer flex items-center gap-1">
            <Printer className="w-3.5 h-3.5" />{isAr ? 'طباعة' : 'Imprimer'}
          </button>
          <button onClick={() => {
            const headers = ['ID','Date','Client','Telephone','Marque','Modele','Probleme','Statut','Technicien','Prix est.','Prix reel'];
            const rows = records.map(b => {
              const tech = technicians.find(t => t.id === b.technicianId);
              return [b.id, b.preferredDate, b.customerName, b.customerPhone, b.phoneBrand, b.phoneModel, b.issueType, b.status, tech ? (tech.nameFr || tech.name) : '', b.estimatedPrice, b.actualPrice ?? ''];
            });
            const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
            const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `rapport-${new Date().toISOString().split('T')[0]}.csv`; a.click();
            URL.revokeObjectURL(url);
          }}
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer flex items-center gap-1">
            <Download className="w-3.5 h-3.5" />{isAr ? 'تصدير CSV' : 'Exporter CSV'}
          </button>
        </div>
      </div>

      <MoneyBreakdown
        language={language}
        tickets={records}
        from={shiftISODate(localISODate(), -(parseInt(period) - 1))}
        to={localISODate()}
        title={isAr ? `تحليل ${periodLabel(period)}` : `Analyse ${periodLabel(period)}`}
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: <DollarSign className="w-5 h-5 text-emerald-400" />, label: isAr ? 'إجمالي المداخيل' : 'Revenus Totaux', value: `${data.totalRevenue} د.ت`, color: 'text-emerald-400', bar: 'bg-emerald-500' },
          { icon: <Wrench className="w-5 h-5 text-blue-400" />, label: isAr ? 'إصلاحات مسلمة' : 'Réparations Livrées', value: data.delivered, color: 'text-blue-400', bar: 'bg-blue-500' },
          { icon: <TrendingUp className="w-5 h-5 text-amber-400" />, label: isAr ? 'متوسط قيمة الفاتورة' : 'Panier Moyen', value: `${data.avgTicket} د.ت`, color: 'text-amber-400', bar: 'bg-amber-500' },
          { icon: <Award className="w-5 h-5 text-purple-400" />, label: isAr ? 'معدل الإنجاز' : 'Taux de réalisation', value: `${data.completionRate}%`, color: 'text-purple-400', bar: 'bg-purple-500' },
        ].map((s, i) => (
          <div key={i} className="bg-slate-950 rounded-2xl p-4 border border-slate-800 relative overflow-hidden">
            <div className={`absolute top-0 left-0 h-1 w-full ${s.bar}`} />
            <div className="flex justify-between items-start">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{s.label}</span>
              {s.icon}
            </div>
            <p className={`text-2xl font-black mt-1 font-mono ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-slate-600 mt-0.5">{isAr ? `خلال آخر ${periodLabel(period)}` : `Sur les ${periodLabel(period)} derniers`}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-400" />
            {isAr ? 'تطور المداخيل (د.ت)' : 'Évolution des revenus (TND)'}
          </h3>
          <SvgBar data={data.chartData} />
        </div>

        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <h3 className="text-sm font-bold text-slate-200 mb-4 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-purple-400" />
            {isAr ? 'أكثر الأعطال شيوعاً' : 'Pannes les plus fréquentes'}
          </h3>
          {data.issueCounts.length > 0
            ? <DonutSmall data={data.issueCounts} />
            : <p className="text-slate-600 text-xs py-8 text-center">{isAr ? 'لا بيانات' : 'Aucune donnée'}</p>
          }
        </div>
      </div>

      {/* Regional breakdown + Technician performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <h3 className="text-sm font-bold text-slate-200 mb-4">{isAr ? 'توزيع الطلبات حسب الولاية' : 'Répartition par gouvernorat'}</h3>
          <div className="space-y-2">
            {data.govCounts.map((g, i) => {
              const pct = data.total > 0 ? Math.round((g.value / data.total) * 100) : 0;
              return (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-300 font-bold">{g.label}</span>
                    <span className="text-slate-400">{g.value} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-blue-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800">
          <h3 className="text-sm font-bold text-slate-200 mb-4">{isAr ? 'أداء التقنيين' : 'Performance des techniciens'}</h3>
          {data.techPerf.length === 0 ? (
            <p className="text-slate-600 text-xs text-center py-6">{isAr ? 'لا توجد بيانات للتقنيين' : 'Aucune donnée technicien'}</p>
          ) : (
            <div className="space-y-3">
              {data.techPerf.map(({ tech, count, revenue }) => (
                <div key={tech.id} className="flex items-center gap-3 bg-slate-900 rounded-xl p-3 border border-slate-800">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-white text-sm shrink-0"
                    style={{ backgroundColor: tech.color || '#3b82f6' }}>
                    {tech.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{isAr ? tech.name : (tech.nameFr || tech.name)}</p>
                    <p className="text-[10px] text-slate-500">{count} {isAr ? 'مكتملة' : 'terminées'}</p>
                  </div>
                  <span className="text-sm font-black text-emerald-400 font-mono shrink-0">{revenue} د.ت</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── History — archived / completed repairs ── */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between flex-wrap gap-3">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Archive className="w-4 h-4 text-slate-400" />
            {isAr ? 'سجل الإصلاحات (مسلّمة / ملغاة)' : 'Historique (Livrées / Annulées)'}
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="date"
              value={histFrom}
              max={histTo}
              onChange={e => setHistFrom(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            />
            <span className="text-slate-500 text-xs">→</span>
            <input
              type="date"
              value={histTo}
              min={histFrom}
              onChange={e => setHistTo(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            />
            <button
              onClick={handleLoadHistory}
              disabled={histLoading}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
            >
              {histLoading
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Archive className="w-3.5 h-3.5" />}
              {isAr ? 'تحميل السجل' : 'Charger'}
            </button>
          </div>
        </div>

        {shownArchive.length === 0 ? (
          <p className="text-slate-600 text-xs text-center py-8">
            {isAr
              ? 'اختر فترة زمنية واضغط «تحميل السجل»'
              : 'Choisissez une période et cliquez «Charger»'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'الرمز' : 'Code'}</th>
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'الحريف' : 'Client'}</th>
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'الجهاز' : 'Appareil'}</th>
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'الحالة' : 'Statut'}</th>
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'السعر' : 'Prix'}</th>
                  <th className="px-4 py-2 text-start font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody>
                {shownArchive.map(b => (
                  <tr key={b.id} className="border-b border-slate-800/60 hover:bg-slate-900/40 transition">
                    <td className="px-4 py-2 font-mono text-slate-400">{b.id.slice(0, 8)}</td>
                    <td className="px-4 py-2 text-slate-300 font-bold">{b.customerName}</td>
                    <td className="px-4 py-2 text-slate-400">{b.phoneBrand} {b.phoneModel}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        b.status === 'delivered'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-red-500/15 text-red-400'
                      }`}>
                        {b.status === 'delivered'
                          ? (isAr ? 'مسلّم' : 'Livré')
                          : (isAr ? 'ملغى' : 'Annulé')}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-amber-400">{b.actualPrice ?? b.estimatedPrice} د.ت</td>
                    <td className="px-4 py-2 text-slate-500">{b.createdAt.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
