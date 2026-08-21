import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '../firebase';
import { isWhitelistedAdmin, normalizeEmail, seedInitialAdmin } from '../lib/adminService';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  setupAccount: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(code: string, isAr: boolean): string {
  const messages: Record<string, { ar: string; fr: string }> = {
    'auth/invalid-email': {
      ar: 'البريد الإلكتروني غير صالح',
      fr: 'Adresse e-mail invalide',
    },
    'auth/user-disabled': {
      ar: 'تم تعطيل هذا الحساب',
      fr: 'Ce compte a été désactivé',
    },
    'auth/user-not-found': {
      ar: 'لا يوجد حساب بهذا البريد. تواصل مع المسؤول.',
      fr: 'Aucun compte trouvé. Contactez l\'administrateur.',
    },
    'auth/wrong-password': {
      ar: 'كلمة المرور غير صحيحة',
      fr: 'Mot de passe incorrect',
    },
    'auth/invalid-credential': {
      ar: 'البريد أو كلمة المرور غير صحيحة',
      fr: 'E-mail ou mot de passe incorrect',
    },
    'auth/email-already-in-use': {
      ar: 'هذا البريد مسجّل مسبقاً',
      fr: 'Cet e-mail est déjà utilisé',
    },
    'auth/weak-password': {
      ar: 'كلمة المرور ضعيفة (6 أحرف على الأقل)',
      fr: 'Mot de passe trop faible (6 caractères minimum)',
    },
    'auth/not-authorized': {
      ar: 'غير مصرّح لك بالدخول. تواصل مع المسؤول.',
      fr: 'Accès non autorisé. Contactez l\'administrateur.',
    },
  };
  const msg = messages[code] || {
    ar: 'حدث خطأ أثناء تسجيل الدخول',
    fr: 'Erreur de connexion',
  };
  return isAr ? msg.ar : msg.fr;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser?.email) {
        const allowed = await isWhitelistedAdmin(firebaseUser.email);
        if (!allowed) {
          await signOut(auth);
          setUser(null);
          setIsAdmin(false);
        } else {
          setUser(firebaseUser);
          setIsAdmin(true);
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const login = async (email: string, password: string) => {
    const normalized = normalizeEmail(email);
    await signInWithEmailAndPassword(auth, normalized, password);
    const allowed = await isWhitelistedAdmin(normalized);
    if (!allowed) {
      await signOut(auth);
      const err = new Error('not-authorized');
      (err as Error & { code: string }).code = 'auth/not-authorized';
      throw err;
    }
    await seedInitialAdmin();
  };

  const setupAccount = async (email: string, password: string) => {
    const normalized = normalizeEmail(email);
    const allowed = await isWhitelistedAdmin(normalized);
    if (!allowed) {
      const err = new Error('not-authorized');
      (err as Error & { code: string }).code = 'auth/not-authorized';
      throw err;
    }
    await createUserWithEmailAndPassword(auth, normalized, password);
    await seedInitialAdmin();
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, isAdmin, loading, login, setupAccount, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export { mapAuthError };
