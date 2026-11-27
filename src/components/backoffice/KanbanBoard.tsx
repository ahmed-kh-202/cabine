/**
 * KanbanBoard — Drag-and-drop repair status board
 * Uses native HTML5 drag-and-drop (no extra dependencies).
 * Status updates go through the existing onUpdateBooking path (Firestore-safe).
 * Optimistic UI: card moves immediately, rolls back + shows inline error on failure.
 *
 * TODO: Migrate to @dnd-kit/core for touch sensor support if technicians use tablets/smartphones on the workshop floor.
 * Currently optimized for desktop/mouse input.
 */
import React, { useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { Booking, Language, RepairStatus, Technician } from '../../types';
import { useTranslation } from '../../contexts/I18nContext';

interface KanbanBoardProps {
  language: Language;
  bookings: Booking[];
  technicians: Technician[];
  onUpdateBooking: (b: Booking) => void;
  onStatusChange?: (bookingId: string, newStatus: RepairStatus) => void;
  onSelectBooking: (id: string) => void;
  selectedId: string | null;
}

const STATUS_ORDER: RepairStatus[] = ['pending', 'diagnosing', 'repairing', 'ready', 'delivered', 'cancelled'];

const STATUS_CONFIG: Record<RepairStatus, { color: string; bg: string; border: string; dot: string }> = {
  pending:    { color: 'text-amber-400',  bg: 'bg-amber-500/10',  border: 'border-amber-500/30',  dot: 'bg-amber-400' },
  diagnosing: { color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/30',   dot: 'bg-blue-400' },
  repairing:  { color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30', dot: 'bg-purple-400' },
  ready:      { color: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/30',  dot: 'bg-green-400' },
  delivered:  { color: 'text-slate-300',  bg: 'bg-slate-800/40',  border: 'border-slate-700',     dot: 'bg-slate-400' },
  cancelled:  { color: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/30',    dot: 'bg-red-400' },
};

const PAYMENT_CONFIG: Record<string, { cls: string }> = {
  paid:    { cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  partial: { cls: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  unpaid:  { cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
};

export default function KanbanBoard({
  language, bookings, technicians, onUpdateBooking, onStatusChange, onSelectBooking, selectedId
}: KanbanBoardProps) {
  const { t } = useTranslation();
  const isAr = language === 'ar';

  const STATUS_META = useMemo(() => ({
    pending:    { ar: 'طلب وصل',   fr: 'Reçu',       label: t('status.pending'),    ...STATUS_CONFIG.pending },
    diagnosing: { ar: 'في التشخيص',   fr: 'Diagnostic', label: t('status.diagnosing'), ...STATUS_CONFIG.diagnosing },
    repairing:  { ar: 'في التصليح',  fr: 'Réparation', label: t('status.repairing'),  ...STATUS_CONFIG.repairing },
    ready:      { ar: 'جهّز', fr: 'Prêt',       label: t('status.ready'),      ...STATUS_CONFIG.ready },
    delivered:  { ar: 'تسلّمو',    fr: 'Livré',      label: t('status.delivered'),  ...STATUS_CONFIG.delivered },
    cancelled:  { ar: 'ملغّى',          fr: 'Annulé',     label: t('status.cancelled'),  ...STATUS_CONFIG.cancelled },
  }), [t]);

  const PAYMENT_META = useMemo(() => ({
    paid:    { ar: 'خلّص',    fr: 'Payé',     label: t('payment.paid'),    ...PAYMENT_CONFIG.paid },
    partial: { ar: 'مخلّص جزء',    fr: 'Partiel',  label: t('payment.partial'), ...PAYMENT_CONFIG.partial },
    unpaid:  { ar: 'ما خلّصش', fr: 'Non payé', label: t('payment.unpaid'),  ...PAYMENT_CONFIG.unpaid },
  }), [t]);

  // Optimistic local state: bookings ordered by status
  const [localBookings, setLocalBookings] = useState<Booking[]>(bookings);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<RepairStatus | null>(null);
  const [columnError, setColumnError] = useState<Record<string, string>>({});
  const dragDataRef = useRef<{ bookingId: string; fromStatus: RepairStatus } | null>(null);

  // Sync external changes (real-time Firestore onSnapshot) into local state
  // Only update if not currently dragging to avoid jitter
  React.useEffect(() => {
    if (!draggingId) {
      setLocalBookings(bookings);
    }
  }, [bookings, draggingId]);

  const clearError = (colId: string) => setColumnError(e => { const n = { ...e }; delete n[colId]; return n; });

  // ---- Drag handlers ----
  const handleDragStart = useCallback((e: React.DragEvent, bookingId: string, fromStatus: RepairStatus) => {
    dragDataRef.current = { bookingId, fromStatus };
    setDraggingId(bookingId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', bookingId);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setOverColumn(null);
    dragDataRef.current = null;
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, status: RepairStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setOverColumn(status);
  }, []);

  const handleDragLeave = useCallback(() => {
    setOverColumn(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, toStatus: RepairStatus) => {
    e.preventDefault();
    setOverColumn(null);

    const data = dragDataRef.current;
    if (!data || data.fromStatus === toStatus) {
      setDraggingId(null);
      dragDataRef.current = null;
      return;
    }

    const { bookingId, fromStatus } = data;
    const target = localBookings.find(b => b.id === bookingId);
    if (!target) return;

    // Optimistic update
    const logMessages: Partial<Record<RepairStatus, { ar: string; fr: string }>> = {
      diagnosing: { ar: 'فتحنا التليفون وتنقّرنا على العطب.', fr: "Téléphone en cours d'inspection technique." },
      repairing:  { ar: 'لقينا قطع الغيار وبدينا في التصليح.', fr: 'Réparation en cours, pièces certifiées utilisées.' },
      ready:      { ar: 'التليفون تصلّح. جاهز، أجي خذو.', fr: 'Appareil réparé avec succès, prêt pour le retrait.' },
      delivered:  { ar: 'الحريف تسلّم تليفونو وخلّص.', fr: 'Appareil remis au client avec garantie activée.' },
      cancelled:  { ar: 'الطلب تلغّى.', fr: 'Demande de réparation annulée.' },
    };

    const logMsg = logMessages[toStatus];
    const updated: Booking = {
      ...target,
      status: toStatus,
      statusLogs: [
        ...(target.statusLogs || []),
        {
          status: toStatus,
          timestamp: new Date().toISOString(),
          note: logMsg ? (isAr ? logMsg.ar : logMsg.fr) : '',
        }
      ]
    };

    // Optimistically update local state
    setLocalBookings(prev => prev.map(b => b.id === bookingId ? updated : b));
    setDraggingId(null);
    dragDataRef.current = null;

    // Write to Firestore via existing update path
    try {
      if (onStatusChange) {
        onStatusChange(bookingId, toStatus);
      } else {
        onUpdateBooking(updated);
      }
      clearError(fromStatus);
      clearError(toStatus);
    } catch {
      // Rollback optimistic update on error
      setLocalBookings(prev => prev.map(b => b.id === bookingId ? { ...updated, status: fromStatus } : b));
      setColumnError(e => ({ ...e, [toStatus]: isAr ? 'فشل تحديث الحالة. تحقق من الاتصال.' : 'Échec de mise à jour. Vérifiez la connexion.' }));
    }
  }, [localBookings, isAr, onUpdateBooking, onStatusChange]);

  const techInfo = (techId?: string) => technicians.find(t => t.id === techId);

  return (
    <div className="overflow-x-auto pb-4 -mx-1 px-1">
      <div className="flex gap-3 min-w-max" dir={isAr ? 'rtl' : 'ltr'}>
        {STATUS_ORDER.map(status => {
          const meta = STATUS_META[status];
          const colBookings = localBookings.filter(b => b.status === status);
          const isOver = overColumn === status;
          const hasError = !!columnError[status];

          return (
            <div
              key={status}
              className="w-[240px] shrink-0 flex flex-col"
              onDragOver={e => handleDragOver(e, status)}
              onDragLeave={handleDragLeave}
              onDrop={e => handleDrop(e, status)}
            >
              {/* Column header */}
              <div className={`flex items-center gap-2 mb-2 px-3 py-2 rounded-xl border transition-colors ${
                isOver ? 'border-blue-500/60 bg-blue-500/10' : `${meta.bg} ${meta.border}`
              }`}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
                <span className={`text-xs font-bold truncate ${meta.color}`}>{isAr ? meta.ar : meta.fr}</span>
                <span className={`ms-auto text-[10px] font-black ${meta.color} font-mono shrink-0`}>{colBookings.length}</span>
              </div>

              {/* Column error */}
              <AnimatePresence>
                {hasError && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-red-950/50 border border-red-900 rounded-xl p-2 mb-2 flex items-start gap-1.5 text-[10px] text-red-400"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="flex-1">{columnError[status]}</span>
                    <button onClick={() => clearError(status)} className="text-red-400 hover:text-red-200 cursor-pointer shrink-0">
                      <X className="w-3 h-3" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Drop zone with min-height */}
              <div className={`flex-1 space-y-2 min-h-[80px] rounded-xl transition-colors ${
                isOver ? 'bg-blue-500/5 ring-2 ring-blue-500/30 ring-dashed' : ''
              }`}>
                <AnimatePresence initial={false}>
                  {colBookings.map(b => {
                    const tech = techInfo(b.technicianId);
                    const payMeta = PAYMENT_META[b.paymentStatus || 'unpaid'];
                    const isDragging = draggingId === b.id;

                    return (
                      <motion.div
                        key={b.id}
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: isDragging ? 0.4 : 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        draggable
                        onDragStart={e => handleDragStart(e as unknown as React.DragEvent, b.id, status)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onSelectBooking(b.id)}
                        className={`bg-slate-950 border rounded-xl p-3 cursor-grab active:cursor-grabbing select-none transition-all ${
                          selectedId === b.id
                            ? 'border-blue-500 shadow-lg shadow-blue-500/10'
                            : 'border-slate-800 hover:border-slate-600'
                        } ${isDragging ? 'opacity-40' : ''}`}
                      >
                        {/* Tracking code */}
                        <p className="text-[10px] font-mono text-blue-400 font-bold">{b.repairNumber || b.id}</p>

                        {/* Customer */}
                        <p className="text-xs font-bold text-white mt-0.5 truncate">{b.customerName}</p>
                        <p className="text-[10px] font-mono text-slate-500">{b.customerPhone}</p>

                        {/* Device */}
                        <p className="text-[10px] text-slate-400 mt-1 truncate">{b.phoneBrand} {b.phoneModel}</p>

                        {/* Price + payment */}
                        <div className="flex items-center justify-between mt-2 gap-1">
                          <span className="text-xs font-bold text-emerald-400 font-mono shrink-0">
                            {b.actualPrice || b.estimatedPrice} <span className="text-[9px]">د.ت</span>
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${payMeta.cls} shrink-0`}>
                            {isAr ? payMeta.ar : payMeta.fr}
                          </span>
                        </div>

                        {/* Technician avatar */}
                        {tech && (
                          <div className="flex items-center gap-1.5 mt-2 pt-1.5 border-t border-slate-800">
                            <div
                              className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black text-white shrink-0"
                              style={{ backgroundColor: tech.color || '#3b82f6' }}
                            >
                              {tech.name.charAt(0)}
                            </div>
                            <span className="text-[9px] text-slate-500 truncate">
                              {isAr ? tech.name : (tech.nameFr || tech.name)}
                            </span>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {colBookings.length === 0 && !isOver && (
                  <div className="border border-dashed border-slate-800 rounded-xl p-5 text-center text-slate-700 text-[10px]">
                    {isAr ? 'لا توجد طلبات' : 'Aucun dossier'}
                  </div>
                )}

                {isOver && colBookings.length === 0 && (
                  <div className="border-2 border-dashed border-blue-500/40 rounded-xl p-5 text-center text-blue-500/60 text-[10px] font-bold">
                    {isAr ? 'أسقط هنا' : 'Déposer ici'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
