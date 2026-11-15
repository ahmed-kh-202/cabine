/**
 * Firebase Cloud Functions — Secure account provisioning (Admin SDK)
 *
 * Replaces the client-side secondary-auth workaround in adminService.ts.
 * Only callable by authenticated admins (enforced inside each function).
 *
 * Deploy:
 *   cd functions && npm install && npm run build
 *   firebase deploy --only functions
 */
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

admin.initializeApp();

// All app data lives in this named (non-default) Firestore database, identical
// to src/firebase.ts. getFirestore(app, databaseId) is the supported way to
// reach a secondary database; do NOT call admin.firestore() (default DB) here.
const DB_ID = "ai-studio-563749aa-814b-4fa0-9fba-c3ad5f76d42f";
const db = getFirestore(admin.app(), DB_ID);

const INITIAL_ADMIN_EMAIL = "ahmedkhadher202@gmail.com";

/** Verify the caller is an authenticated admin (role == 'admin' in /admins). */
async function assertAdmin(auth: { uid: string; token: admin.auth.DecodedIdToken } | undefined): Promise<void> {
  if (!auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  const email = auth.token.email ?? "";
  if (email === INITIAL_ADMIN_EMAIL) return; // bootstrap admin always allowed
  const snap = await db.doc(`admins/${email}`).get();
  if (!snap.exists || snap.data()?.role !== "admin") {
    throw new HttpsError("permission-denied", "Caller is not an authorised admin.");
  }
}

// ── createTechnician ────────────────────────────────────────────────────────
interface CreateTechnicianRequest {
  name: string;
  nameFr?: string;
  email: string;
  password: string;
  phone: string;
  specialty: string[];
  color?: string;
  hireDate?: string;
}

export const createTechnician = onCall<CreateTechnicianRequest>(async (request) => {
  await assertAdmin(request.auth);

  const { name, nameFr, email, password, phone, specialty, color, hireDate } = request.data;
  const normalizedEmail = email.trim().toLowerCase();

  // 1. Create Firebase Auth account
  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await admin.auth().createUser({
      email: normalizedEmail,
      password,
      displayName: name,
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "A user with this email already exists.");
    }
    throw new HttpsError("internal", "Failed to create Auth account.");
  }

  // 2. Set custom claim so Firestore rules can trust this is a technician
  await admin.auth().setCustomUserClaims(userRecord.uid, { role: "technician" });

  // 3. Write the technicians document
  const techId = userRecord.uid;
  await db.doc(`technicians/${techId}`).set({
    id: techId,
    name,
    nameFr: nameFr ?? name,
    email: normalizedEmail,
    phone,
    specialty,
    color: color ?? "#3b82f6",
    status: "active",
    hireDate: hireDate ?? new Date().toISOString().split("T")[0],
    createdAt: new Date().toISOString(),
  });

  // 4. Also add to /admins so the technician can log in to BackOffice
  await db.doc(`admins/${normalizedEmail}`).set({
    email: normalizedEmail,
    role: "technician",
    addedBy: request.auth!.token.email ?? "admin",
    addedAt: new Date().toISOString(),
  });

  return { uid: techId };
});

// ── createAdmin ─────────────────────────────────────────────────────────────
interface CreateAdminRequest {
  email: string;
  password: string;
}

export const createAdmin = onCall<CreateAdminRequest>(async (request) => {
  await assertAdmin(request.auth);

  const { email, password } = request.data;
  const normalizedEmail = email.trim().toLowerCase();

  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await admin.auth().createUser({ email: normalizedEmail, password });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "A user with this email already exists.");
    }
    throw new HttpsError("internal", "Failed to create Auth account.");
  }

  await admin.auth().setCustomUserClaims(userRecord.uid, { role: "admin" });

  await db.doc(`admins/${normalizedEmail}`).set({
    email: normalizedEmail,
    role: "admin",
    addedBy: request.auth!.token.email ?? "admin",
    addedAt: new Date().toISOString(),
  });

  return { uid: userRecord.uid };
});

// ── deleteAdmin ─────────────────────────────────────────────────────────────
interface DeleteAdminRequest {
  email: string;
}

/**
 * Revokes an admin/technician: deletes the /admins whitelist doc and, if one
 * exists, the matching Firebase Auth user (so login is fully removed).
 * Client-side deletes are blocked by rules, so this MUST run on the server.
 */
export const deleteAdmin = onCall<DeleteAdminRequest>(async (request) => {
  await assertAdmin(request.auth);

  const normalizedEmail = request.data.email.trim().toLowerCase();
  if (normalizedEmail === INITIAL_ADMIN_EMAIL) {
    throw new HttpsError("permission-denied", "Cannot delete the primary admin.");
  }

  await db.doc(`admins/${normalizedEmail}`).delete();

  // Best-effort: delete the Auth user so the account can no longer sign in.
  try {
    const userRecord = await admin.auth().getUserByEmail(normalizedEmail);
    await admin.auth().deleteUser(userRecord.uid);
  } catch {
    // No Auth user with that email — whitelist doc removal is enough.
  }

  return { deleted: normalizedEmail };
});
