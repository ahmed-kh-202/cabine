/**
 * AdminUsersSection — manage admin accounts by email
 */
import React, { useEffect, useState } from 'react';
import { UserPlus, Trash2, Shield, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Language } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import {
  addAdminUser,
  removeAdminUser,
  subscribeToAdmins,
  normalizeEmail,
  INITIAL_ADMIN_EMAIL,
} from '../../lib/adminService';
import { AdminUser } from '../../types';

interface AdminUsersSectionProps {
  language: Language;
}

export default function AdminUsersSection({ language }: AdminUsersSectionProps) {
  const isAr = language === 'ar';
  const { user } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    return subscribeToAdmins(setAdmins);
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const email = normalizeEmail(newEmail);
    if (!email.includes('@')) {
      setError(isAr ? 'أدخل بريداً إلكترونياً صالحاً' : 'Entrez une adresse e-mail valide');
      return;
    }
    if (tempPassword.length < 6) {
      setError(isAr ? 'كلمة المرور: 6 أحرف على الأقل' : 'Mot de passe : 6 caractères minimum');
      return;
    }
    setLoading(true);
    try {
      await addAdminUser(email, tempPassword, user?.email || 'admin');
      setSuccess(
        isAr
          ? `تمت إضافة ${email} — شارك كلمة المرور المؤقتة معه`
          : `${email} ajouté — partagez le mot de passe temporaire`
      );
      setNewEmail('');
      setTempPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code.endsWith('already-exists') || code === 'auth/email-already-in-use') {
        setError(isAr ? 'هذا البريد مسجّل في Firebase' : 'Cet e-mail existe déjà dans Firebase');
      } else {
        setError(isAr ? 'فشلت الإضافة. حاول مرة أخرى.' : 'Échec de l\'ajout. Réessayez.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (email: string) => {
    if (email === normalizeEmail(INITIAL_ADMIN_EMAIL)) {
      setError(isAr ? 'لا يمكن حذف المسؤول الرئيسي' : 'Impossible de supprimer l\'admin principal');
      return;
    }
    if (email === normalizeEmail(user?.email || '')) {
      setError(isAr ? 'لا يمكنك حذف حسابك' : 'Vous ne pouvez pas supprimer votre propre compte');
      return;
    }
    if (!confirm(isAr ? `حذف ${email}؟` : `Supprimer ${email} ?`)) return;
    setError('');
    try {
      await removeAdminUser(email);
    } catch {
      setError(isAr ? 'فشل الحذف' : 'Échec de la suppression');
    }
  };

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
      <div className="flex items-center gap-2 px-6 py-4 border-b border-slate-800 bg-slate-900/40">
        <Shield className="w-4 h-4 text-red-400" />
        <h3 className="font-bold text-slate-200 text-sm">
          {isAr ? 'إدارة المسؤولين' : 'Gestion des administrateurs'}
        </h3>
      </div>
      <div className="p-6 space-y-5 text-xs">
        <p className="text-slate-500">
          {isAr
            ? 'أضف مسؤولاً جديداً ببريده الإلكتروني. سيُنشأ حساب Firebase بكلمة مرور مؤقتة.'
            : 'Ajoutez un admin par e-mail. Un compte Firebase sera créé avec un mot de passe temporaire.'}
        </p>

        {error && (
          <div className="bg-red-950/50 text-red-400 p-3 rounded-xl border border-red-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="bg-emerald-950/50 text-emerald-400 p-3 rounded-xl border border-emerald-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /><span>{success}</span>
          </div>
        )}

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1 sm:col-span-1">
            <label className="text-slate-400 font-bold">{isAr ? 'البريد الإلكتروني' : 'E-mail'}</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200"
            />
          </div>
          <div className="space-y-1 sm:col-span-1">
            <label className="text-slate-400 font-bold">
              {isAr ? 'كلمة مرور مؤقتة' : 'Mot de passe temporaire'}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={tempPassword}
              onChange={e => setTempPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200"
            />
          </div>
          <div className="flex items-end sm:col-span-1">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2 rounded-xl cursor-pointer transition flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? (isAr ? 'جاري الإضافة...' : 'Ajout...') : (isAr ? 'إضافة مسؤول' : 'Ajouter admin')}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
            {isAr ? 'المسؤولون المسجّلون' : 'Administrateurs enregistrés'}
          </p>
          {admins.length === 0 ? (
            <p className="text-slate-500">{isAr ? 'لا يوجد مسؤولون' : 'Aucun administrateur'}</p>
          ) : (
            admins.map(admin => (
              <div
                key={admin.email}
                className="flex items-center justify-between bg-slate-900 rounded-xl p-3 border border-slate-800"
              >
                <div>
                  <p className="text-slate-200 font-bold">{admin.email}</p>
                  <p className="text-slate-500 text-[10px]">
                    {isAr ? 'أضيف بواسطة' : 'Ajouté par'} {admin.addedBy}
                  </p>
                </div>
                {admin.email !== normalizeEmail(INITIAL_ADMIN_EMAIL) && (
                  <button
                    type="button"
                    onClick={() => handleRemove(admin.email)}
                    className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
                    title={isAr ? 'حذف' : 'Supprimer'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
