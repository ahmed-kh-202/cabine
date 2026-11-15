import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";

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
const db = getFirestore(app, "ai-studio-563749aa-814b-4fa0-9fba-c3ad5f76d42f");

// Initialize Auth
const auth = getAuth(app);

// Initialize Functions (used for secure server-side account provisioning)
const functions = getFunctions(app);

export { app, db, auth, functions };
