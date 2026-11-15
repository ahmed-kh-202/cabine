/**
 * Firebase web client configuration for the CABINE app (project firehermse-app).
 *
 * NOTE: this web config (including apiKey) is public by design — it only
 * identifies the Firebase project. Access control is enforced by
 * firestore.rules and Firebase Auth, never by keeping this file secret.
 * Shared by the web app (src/firebase.ts) and the maintenance scripts.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyANMFx21sdIRMJ5ow9cTzpggdbjY7iVQvM",
  authDomain: "firehermse-app.firebaseapp.com",
  projectId: "firehermse-app",
  storageBucket: "firehermse-app.appspot.com",
  messagingSenderId: "841008617310",
  appId: "1:841008617310:web:2939b78fff5b01c33321cf",
};

/** Named (non-default) Firestore database used by the app. */
export const FIRESTORE_DB_ID = "ai-studio-563749aa-814b-4fa0-9fba-c3ad5f76d42f";
