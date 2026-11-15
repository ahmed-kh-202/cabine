/**
 * adminService.ts
 * Server-side account provisioning uses Firebase Cloud Functions (Admin SDK).
 * The secondary-auth workaround has been removed — createTechnician and
 * createAdmin now run securely on the server via httpsCallable.
 */
import { httpsCallable } from "firebase/functions";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
} from "firebase/firestore";
import { auth, db, functions } from "../firebase";
import { AdminUser } from "../types";

export const INITIAL_ADMIN_EMAIL = "ahmedkhadher202@gmail.com";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function isWhitelistedAdmin(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (normalized === normalizeEmail(INITIAL_ADMIN_EMAIL)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, "admins", normalized));
    return snap.exists();
  } catch (err) {
    console.error("isWhitelistedAdmin check error:", err);
    return false;
  }
}

// ── Secure account creation via Cloud Functions ─────────────────────────────

interface CreateTechnicianPayload {
  name: string;
  nameFr?: string;
  email: string;
  password: string;
  phone: string;
  specialty: string[];
  color?: string;
  hireDate?: string;
}

/**
 * Creates a new technician Auth account + Firestore doc via Cloud Function.
 * The caller must be an authenticated admin.
 */
export async function addTechnicianUser(payload: CreateTechnicianPayload): Promise<{ uid: string }> {
  const fn = httpsCallable<CreateTechnicianPayload, { uid: string }>(functions, "createTechnician");
  const result = await fn(payload);
  return result.data;
}

/**
 * Creates a new admin Auth account + /admins doc via Cloud Function.
 * Replaces the old addAdminUser() secondary-auth workaround.
 */
export async function addAdminUser(
  email: string,
  tempPassword: string,
  _addedBy: string
): Promise<void> {
  const fn = httpsCallable<{ email: string; password: string }, { uid: string }>(
    functions,
    "createAdmin"
  );
  await fn({ email: normalizeEmail(email), password: tempPassword });
}

export async function removeAdminUser(email: string): Promise<void> {
  const fn = httpsCallable<{ email: string }, { deleted: string }>(functions, "deleteAdmin");
  await fn({ email: normalizeEmail(email) });
}

export function subscribeToAdmins(
  callback: (admins: AdminUser[]) => void
): () => void {
  return onSnapshot(
    collection(db, "admins"),
    (snap) => {
      callback(snap.docs.map((d) => d.data() as AdminUser));
    },
    () => callback([])
  );
}

export async function listAdmins(): Promise<AdminUser[]> {
  const snap = await getDocs(collection(db, "admins"));
  return snap.docs.map((d) => d.data() as AdminUser);
}

export function getCurrentUserEmail(): string | null {
  return auth.currentUser?.email ? normalizeEmail(auth.currentUser.email) : null;
}
