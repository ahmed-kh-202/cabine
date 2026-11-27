/**
 * TechniciansTab — Tech team management with performance stats
 */
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Plus, Edit2, Trash2, X, Save, CheckCircle, Clock, DollarSign, Wrench, AlertTriangle, Key } from 'lucide-react';
import { Technician, Language, Booking } from '../../types';
import { REPAIR_ISSUES } from '../../data';
import { addTechnicianUser } from '../../lib/adminService';
import { realizedAmount, roundMoney } from '../../lib/revenue';

interface TechniciansTabProps {
  language: Language;
  technicians: Technician[];
  bookings: Booking[];
  onAdd: (t: Technician) => void;
  onUpdate: (t: Technician) => void;
  onDelete: (id: string) => void;
}

const COLORS = ['#3b82f6','#8b5cf6','#10b981','#f59e0b','#ec4899','#06b6d4','#f97316','#ef4444'];

const EMPTY_TECH: Omit<Technician,'id'|'createdAt'> = {
  name: '', nameFr: '', specialty: [], phone: '', email: '', status: 'active', hireDate: '', color: '#3b82f6'
};

export default function TechniciansTab({ language, technicians, bookings, onAdd, onUpdate, onDelete }: TechniciansTabProps) {
  const isAr = language === 'ar';
  const [showForm, setShowForm] = useState(false);
  const [editingTech, setEditingTech] = useState<Technician | null>(null);
  const [form, setForm] = useState<Omit<Technician,'id'|'createdAt'>>(EMPTY_TECH);
  const [password, setPassword] = useState('');
  const [createAuthAccount, setCreateAuthAccount] = useState(true);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const techStats = useMemo(() => {
    return technicians.map(tech => {
      const myBookings = bookings.filter(b => b.technicianId === tech.id);
      const completed = myBookings.filter(b => b.status === 'delivered');
      const active = myBookings.filter(b => ['diagnosing','repairing','ready'].includes(b.status));
      const revenue = roundMoney(myBookings.reduce((acc, b) => acc + realizedAmount(b), 0));
      const avgHours = completed.length > 1 ? Math.round(
        completed.reduce((acc, b) => {
          if (b.statusLogs.length < 2) return acc;
          const d = (new Date(b.statusLogs[b.statusLogs.length-1].timestamp).getTime() - new Date(b.statusLogs[0].timestamp).getTime()) / 3600000;
          return acc + d;
        }, 0) / completed.length
      ) : 0;
      return { tech, myBookings, completed: completed.length, active: active.length, revenue, avgHours };
    });
  }, [technicians, bookings]);

  const openAdd = () => {
    setEditingTech(null);
    setForm(EMPTY_TECH);
    setPassword('');
    setCreateAuthAccount(true);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (t: Technician) => {
    setEditingTech(t);
    setForm({
      name: t.name,
      nameFr: t.nameFr || '',
      specialty: t.specialty,
      phone: t.phone,
      email: t.email || '',
      status: t.status,
      hireDate: t.hireDate || '',
      color: t.color || '#3b82f6'
    });
    setPassword('');
    setCreateAuthAccount(false);
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    // New technician WITH a backoffice login: provision entirely on the server
    // (Auth account + technicians/{uid} doc + admins whitelist) via Cloud Function.
    // The card then appears automatically through the Firestore snapshot listener,
    // so we must NOT also write it client-side (that would duplicate the record).
    if (!editingTech && createAuthAccount && form.email) {
      if (password.length < 6) {
        setFormError(isAr ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' : 'Le mot de passe doit comporter au moins 6 caractères');
        return;
      }
      setFormLoading(true);
      try {
        await addTechnicianUser({
          name: form.name,
          nameFr: form.nameFr,
          email: form.email,
          password,
          phone: form.phone,
          specialty: form.specialty,
          color: form.color,
          hireDate: form.hireDate,
        });
        setFormLoading(false);
        setShowForm(false);
        setPassword('');
        return;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code.endsWith('already-exists') || code === 'auth/email-already-in-use') {
          // Auth account already exists — fall through and just record the
          // technician doc locally so it shows up in the team list.
        } else {
          setFormError(isAr ? 'فشلت إضافة التقني. تحقق من البريد وكلمة المرور.' : 'Échec de création du technicien.');
          setFormLoading(false);
          return;
        }
      }
      setFormLoading(false);
    }

    const now = new Date().toISOString();
    if (editingTech) {
      onUpdate({ ...editingTech, ...form });
    } else {
      onAdd({ id: `TECH-${Date.now().toString().slice(-6)}`, ...form, createdAt: now });
    }
    setShowForm(false);
    setPassword('');
  };

  const toggleSpecialty = (id: string) => {
    setForm(f => ({ ...f, specialty: f.specialty.includes(id) ? f.specialty.filter(s => s !== id) : [...f.specialty, id] }));
  };

  const issueName = (id: string) => isAr ? (REPAIR_ISSUES.find(i => i.id === id)?.nameAr?.split(' ')[0] || id) : (REPAIR_ISSUES.find(i => i.id === id)?.nameFr?.split(' ')[0] || id);

  return (
    <div className="w-full space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {[
          { label: isAr ? 'إجمالي التقنيين' : 'Total Techniciens', value: technicians.length, color: 'text-blue-400' },
          { label: isAr ? 'نشطون' : 'Actifs', value: technicians.filter(t => t.status === 'active').length, color: 'text-emerald-400' },
          { label: isAr ? 'مقيّدون' : 'Inactifs', value: technicians.filter(t => t.status === 'inactive').length, color: 'text-slate-400' },
        ].map((s, i) => (
          <div key={i} className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-black mt-1 font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button onClick={openAdd}
          className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition flex items-center gap-1.5 shadow-lg shadow-blue-600/20">
          <Plus className="w-4 h-4" />
          {isAr ? 'إضافة تقني' : 'Ajouter un technicien'}
        </button>
      </div>

      {/* Tech Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {techStats.map(({ tech, completed, active, revenue, avgHours }) => (
          <motion.div
            key={tech.id}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className={`bg-slate-950 rounded-2xl p-5 border ${tech.status === 'inactive' ? 'border-slate-800 opacity-60' : 'border-slate-800 hover:border-slate-700'} transition-all`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full flex items-center justify-center font-black text-white text-lg shrink-0 shadow-lg"
                  style={{ backgroundColor: tech.color || '#3b82f6' }}>
                  {tech.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">{isAr ? tech.name : (tech.nameFr || tech.name)}</h3>
                  <p className="text-[11px] text-slate-400 font-mono">{tech.phone}</p>
                  {tech.email && <p className="text-[10px] text-blue-400 font-mono">{tech.email}</p>}
                  <span className={`inline-block mt-0.5 text-[9px] font-bold px-2 py-0.5 rounded-full ${tech.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700/40 text-slate-500'}`}>
                    {tech.status === 'active' ? (isAr ? 'نشط' : 'Actif') : (isAr ? 'غير نشط' : 'Inactif')}
                  </span>
                </div>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(tech)} className="p-1.5 bg-slate-900 border border-slate-800 rounded-lg hover:border-blue-500 text-slate-400 hover:text-blue-400 transition cursor-pointer">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { if (confirm(isAr ? 'حذف هذا التقني؟' : 'Supprimer ce technicien ?')) onDelete(tech.id); }}
                  className="p-1.5 bg-slate-900 border border-slate-800 rounded-lg hover:border-red-500 text-slate-400 hover:text-red-400 transition cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Specialty tags */}
            <div className="flex flex-wrap gap-1 mb-4">
              {tech.specialty.map(s => (
                <span key={s} className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                  {issueName(s)}
                </span>
              ))}
            </div>

            {/* Performance stats */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3">
              {[
                { icon: <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />, label: isAr ? 'مكتملة' : 'Terminées', value: completed },
                { icon: <Wrench className="w-3.5 h-3.5 text-purple-400" />, label: isAr ? 'نشطة' : 'En cours', value: active },
                { icon: <DollarSign className="w-3.5 h-3.5 text-amber-400" />, label: isAr ? 'مداخيل' : 'Revenus', value: `${revenue} د.ت` },
                { icon: <Clock className="w-3.5 h-3.5 text-blue-400" />, label: isAr ? 'وقت متوسط' : 'Durée moy.', value: avgHours > 0 ? `${avgHours}h` : '—' },
              ].map((s, i) => (
                <div key={i} className="bg-slate-900 rounded-xl p-2.5 border border-slate-800 flex items-center gap-2">
                  {s.icon}
                  <div>
                    <p className="text-[9px] text-slate-500">{s.label}</p>
                    <p className="text-sm font-bold text-white font-mono">{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
            {tech.hireDate && (
              <p className="text-[9px] text-slate-600 mt-2 text-center">{isAr ? 'تاريخ التوظيف:' : 'Embauché le :'} {tech.hireDate}</p>
            )}
          </motion.div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 rounded-3xl p-6 max-w-md w-full border border-slate-800 shadow-2xl overflow-y-auto max-h-[90vh]"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center mb-5 border-b border-slate-800 pb-4">
                <h3 className="font-extrabold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-400" />
                  {editingTech ? (isAr ? 'تعديل التقني' : 'Modifier le technicien') : (isAr ? 'تقني جديد' : 'Nouveau technicien')}
                </h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              {formError && (
                <div className="bg-red-950/50 text-red-400 p-3 rounded-xl border border-red-900 flex items-start gap-2 text-xs mb-4">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الاسم (عربي):' : 'Nom Arabe :'}</label>
                    <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الاسم (فرنسي):' : 'Nom Français :'}</label>
                    <input value={form.nameFr || ''} onChange={e => setForm(f => ({ ...f, nameFr: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الهاتف:' : 'Téléphone :'}</label>
                    <input required value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                      placeholder="+216 98..."
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'تاريخ التوظيف:' : 'Date d\'embauche :'}</label>
                    <input type="date" value={form.hireDate || ''} onChange={e => setForm(f => ({ ...f, hireDate: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الحالة:' : 'Statut :'}</label>
                    <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as any }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                      <option value="active">{isAr ? 'نشط' : 'Actif'}</option>
                      <option value="inactive">{isAr ? 'غير نشط' : 'Inactif'}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'لون التعريف:' : 'Couleur :'}</label>
                    <div className="flex gap-1.5 flex-wrap">
                      {COLORS.map(c => (
                        <button type="button" key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${form.color === c ? 'border-white scale-125' : 'border-transparent'}`}
                          style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Email and Password section for Firebase Auth access */}
                <div className="border-t border-slate-800 pt-3 space-y-3">
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-yellow-400" />
                      {isAr ? 'البريد الإلكتروني للدخول:' : 'E-mail d\'accès :'}
                    </label>
                    <input
                      type="email"
                      value={form.email || ''}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="technician@example.com"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200 font-mono"
                    />
                  </div>

                  {!editingTech && form.email && (
                    <div className="space-y-3 bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="createAuthAccount"
                          checked={createAuthAccount}
                          onChange={e => setCreateAuthAccount(e.target.checked)}
                          className="rounded border-slate-700 text-blue-600 focus:ring-blue-500"
                        />
                        <label htmlFor="createAuthAccount" className="text-slate-300 font-bold cursor-pointer">
                          {isAr ? 'إنشاء حساب دخول كمسؤول/تقني (Firebase Auth)' : 'Créer un compte d\'accès atelier'}
                        </label>
                      </div>

                      {createAuthAccount && (
                        <div className="space-y-1">
                          <label className="text-slate-400 font-bold">{isAr ? 'كلمة المرور للدخول:' : 'Mot de passe d\'accès :'}</label>
                          <input
                            type="password"
                            minLength={6}
                            required={createAuthAccount}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200"
                          />
                          <p className="text-[10px] text-slate-500">
                            {isAr ? 'يتيح للتقني الدخول للوحة المكتب الفني بهذا البريد وكلمة المرور' : 'Permet au technicien de se connecter à l\'atelier'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-slate-400 font-bold">{isAr ? 'التخصصات:' : 'Spécialités :'}</label>
                  <div className="flex flex-wrap gap-2">
                    {REPAIR_ISSUES.map(issue => (
                      <button type="button" key={issue.id} onClick={() => toggleSpecialty(issue.id)}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition cursor-pointer ${
                          form.specialty.includes(issue.id) ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}>
                        {isAr ? issue.nameAr.split(' ')[0] : issue.nameFr.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-2 justify-end">
                  <button type="button" onClick={() => setShowForm(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition">
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button type="submit" disabled={formLoading}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition flex items-center gap-1.5 shadow-lg shadow-blue-600/20">
                    <Save className="w-4 h-4" />
                    {formLoading ? (isAr ? 'جاري الحفظ...' : 'Enregistrement...') : (isAr ? 'حفظ' : 'Enregistrer')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
