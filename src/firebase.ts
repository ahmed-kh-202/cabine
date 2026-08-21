import { initializeApp, FirebaseApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyANMFx21sdIRMJ5ow9cTzpggdbjY7iVQvM",
  authDomain: "firehermse-app.firebaseapp.com",
  projectId: "firehermse-app",
  storageBucket: "firehermse-app.appspot.com",
  messagingSenderId: "841008617310",
  appId: "1:841008617310:web:2939b78fff5b01c33321cf"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom database ID
const db = getFirestore(app, "ai-studio-repairtntunisian-13e7a5f5-2b91-4801-a37c-7efa8a2cf5f6");

// Initialize Auth
const auth = getAuth(app);

// Secondary app instance — create users without signing out the current admin
let secondaryApp: FirebaseApp | null = null;
let secondaryAuth: Auth | null = null;

function getSecondaryAuth(): Auth {
  if (!secondaryAuth) {
    secondaryApp = initializeApp(firebaseConfig, 'AdminUserCreation');
    secondaryAuth = getAuth(secondaryApp);
  }
  return secondaryAuth;
}

export { app, db, auth, getSecondaryAuth };
