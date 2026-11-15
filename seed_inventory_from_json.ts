/**
 * seed_inventory_from_json — Loads the "pieces_prix_telephones" cost-price data
 * into the Firestore `inventory` collection of the active database.
 *
 * It reuses the exact row->InventoryItem conversion used by the in-app importer
 * (src/lib/partsPriceImporter.ts), so seeded items are identical to a manual
 * import. Re-running is safe: rows whose deterministic id already exists in
 * Firestore are skipped, so nothing already imported (or edited) is overwritten.
 *
 * Usage:
 *   npx tsx seed_inventory_from_json.ts [marginPct]
 *     marginPct  optional profit % applied to sell prices (default 0 = leave 0,
 *                the admin sets sell prices later via the Inventory margin tool).
 */
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseConfig, FIRESTORE_DB_ID } from './src/firebaseConfig';
import { requireSeedCredentials } from './seedEnv';
import {
  getFirestore,
  doc,
  getDoc,
  writeBatch,
  Firestore,
} from 'firebase/firestore';
import { rowToInventoryItem, type RawPartPrice } from './src/lib/partsPriceImporter';
import { InventoryItem } from './src/types';

// Public web config + DB id are shared with the app (src/firebaseConfig.ts).

const DB_ID = FIRESTORE_DB_ID;
const BATCH_SIZE = 400; // Firestore hard limit is 500 ops per batch

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(__dirname, 'data', 'pieces_prix_telephones.json');

/** Apply a profit margin to sell price, mirroring computeSellPrice in the importer. */
function withMargin(item: InventoryItem, marginPct: number): InventoryItem {
  if (marginPct <= 0) return item;
  const raw = item.costPrice * (1 + marginPct / 100);
  const rounded = Math.round(raw * 10) / 10;
  const sell = Math.max(rounded, Math.round((item.costPrice + 0.5) * 10) / 10);
  return { ...item, sellPrice: sell };
}

async function main() {
  const marginPct = Number(process.argv[2] ?? 0) || 0;

  const raw = JSON.parse(readFileSync(dataPath, 'utf-8')) as RawPartPrice[];
  if (!Array.isArray(raw)) throw new Error('JSON is not an array');
  console.log(`Loaded ${raw.length} rows from ${dataPath}`);

  // Convert + dedupe within the file (deterministic ids)
  const byId = new Map<string, InventoryItem>();
  let invalid = 0;
  for (const r of raw) {
    const item = rowToInventoryItem(r);
    if (!item) {
      invalid++;
      continue;
    }
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  const rows = [...byId.values()];
  console.log(`Valid unique rows: ${rows.length} | invalid skipped: ${invalid} | margin: ${marginPct}%`);

  const app = initializeApp(firebaseConfig);
  const db: Firestore = getFirestore(app, DB_ID);
  const auth = getAuth(app);

  const { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } = requireSeedCredentials();
  console.log(`Authenticating as ${ADMIN_EMAIL} against database "${DB_ID}"...`);
  await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
  console.log('Authenticated.');

  // Only write rows that don't already exist (idempotent re-runs)
  const toWrite: InventoryItem[] = [];
  let skippedExisting = 0;
  for (const row of rows) {
    const snap = await getDoc(doc(db, 'inventory', row.id));
    if (snap.exists()) skippedExisting++;
    else toWrite.push(row);
  }
  console.log(`Already in Firestore (skipped): ${skippedExisting} | to insert: ${toWrite.length}`);

  let imported = 0;
  for (let i = 0; i < toWrite.length; i += BATCH_SIZE) {
    const chunk = toWrite.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    for (const row of chunk) {
      batch.set(doc(db, 'inventory', row.id), withMargin(row, marginPct));
    }
    await batch.commit();
    imported += chunk.length;
    console.log(`  committed ${imported}/${toWrite.length}`);
  }

  console.log(`\nDONE. inserted=${imported} skippedExisting=${skippedExisting} invalid=${invalid}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err?.message || err);
  process.exit(1);
});
