import {
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { auth, db, getSecondaryAuth } from '../firebase';
import { AdminUser } from '../types';

export const INITIAL_ADMIN_EMAIL = 'ahmedkhadher202@gmail.com';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function seedInitialAdmin(): Promise<void> {
  const email = normalizeEmail(INITIAL_ADMIN_EMAIL);
  const ref = doc(db, 'admins', email);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        email,
        role: 'admin',
        addedBy: 'system',
        addedAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.warn("Could not seed initial admin doc (will retry after login):", err);
  }
}

export async function isWhitelistedAdmin(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (normalized === normalizeEmail(INITIAL_ADMIN_EMAIL)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', normalized));
    return snap.exists();
  } catch (err) {
    console.error("isWhitelistedAdmin check error:", err);
    return false;
  }
}

export async function addAdminUser(
  email: string,
  tempPassword: string,
  addedBy: string
): Promise<void> {
  const normalized = normalizeEmail(email);

  const secondaryAuth = getSecondaryAuth();
  try {
    await createUserWithEmailAndPassword(secondaryAuth, normalized, tempPassword);
  } finally {
    await signOut(secondaryAuth);
  }

  await setDoc(doc(db, 'admins', normalized), {
    email: normalized,
    role: 'admin',
    addedBy,
    addedAt: new Date().toISOString(),
  });
}

export async function removeAdminUser(email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  await deleteDoc(doc(db, 'admins', normalized));
}

export function subscribeToAdmins(
  callback: (admins: AdminUser[]) => void
): () => void {
  return onSnapshot(collection(db, 'admins'), (snap) => {
    callback(snap.docs.map(d => d.data() as AdminUser));
  }, () => callback([]));
}

export async function listAdmins(): Promise<AdminUser[]> {
  const snap = await getDocs(collection(db, 'admins'));
  return snap.docs.map(d => d.data() as AdminUser);
}

export function getCurrentUserEmail(): string | null {
  return auth.currentUser?.email ? normalizeEmail(auth.currentUser.email) : null;
}
