import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getFunctions } from "firebase/functions";

import { firebaseConfig, FIRESTORE_DB_ID } from "./firebaseConfig";

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom database ID
const db = getFirestore(app, FIRESTORE_DB_ID);

// The live workshop page (firehermse-app.web.app/repairs) stores tickets
// in the default database, collection "repairs".
const shopDb = getFirestore(app);

// Initialize Auth
const auth = getAuth(app);

// Initialize Functions (used for secure server-side account provisioning)
const functions = getFunctions(app);

export { app, db, shopDb, auth, functions };
