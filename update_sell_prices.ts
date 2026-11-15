/**
 * update_sell_prices.ts
 * Sets sellPrice = computeSellPrice(costPrice, margin%) for all inventory docs
 * where sellPrice is currently 0 (i.e. cost-only items from the JSON seed).
 *
 * Usage: npx tsx update_sell_prices.ts [marginPct=40]
 */
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, updateDoc, doc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseConfig, FIRESTORE_DB_ID } from './src/firebaseConfig';
import { requireSeedCredentials } from './seedEnv';

// Public web config + DB id are shared with the app (src/firebaseConfig.ts).

const DB_ID = FIRESTORE_DB_ID;

const marginPct = parseFloat(process.argv[2] || '40');

function computeSellPrice(cost: number, margin: number): number {
  if (cost <= 0) return 0;
  return Math.max(
    Math.round(cost * (1 + margin / 100) * 10) / 10,
    Math.round((cost + 0.5) * 10) / 10,
  );
}

async function main() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app, DB_ID);
  const { email: ADMIN_EMAIL, password: ADMIN_PASS } = requireSeedCredentials();
  await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASS);
  console.log(`Authenticated. Setting sell prices with ${marginPct}% margin...`);

  const snap = await getDocs(collection(db, 'inventory'));
  let updated = 0;
  let skipped = 0;

  for (const d of snap.docs) {
    const item = d.data();
    if (item.sellPrice > 0 || item.costPrice <= 0) { skipped++; continue; }
    const sell = computeSellPrice(item.costPrice, marginPct);
    await updateDoc(doc(db, 'inventory', item.id), { sellPrice: sell });
    updated++;
    if (updated % 100 === 0) console.log(`  ...${updated} updated`);
  }

  console.log(`DONE. updated=${updated} skipped=${skipped} total=${snap.size}`);
  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
