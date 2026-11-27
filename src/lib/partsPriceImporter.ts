/**
 * partsPriceImporter — Converts the "pieces_prix_telephones" cost-price JSON
 * (brand / model / part_type / price, prices WITHOUT profit) into InventoryItem
 * documents and batches them into Firestore, skipping already-imported SKUs.
 */
import { doc, getDoc, getDocs, collection, writeBatch, Firestore } from 'firebase/firestore';
import { InventoryItem } from '../types';

/** Raw row coming from the exported parts-price JSON */
export interface RawPartPrice {
  brand?: string;
  model?: string;
  part_type?: string;
  price?: string;
}

export interface ImportPreview {
  totalRows: number;
  validRows: number;
  invalidRows: number;
}

export interface ImportResult {
  imported: number;
  skippedExisting: number;
  skippedInvalid: number;
}

export interface ImportProgress {
  done: number;
  total: number;
}

/** Part types that map to the 'screen' category; everything else becomes 'other' */
const SCREEN_TYPES = new Set([
  'VITRE', 'CG', 'OLED', 'JK', 'SX', 'GX', 'SVC', 'PRIX', 'OR',
  'LCD', 'TOUCH', 'UNNAMED_COL', 'ORANGE_COL',
]);

/** Extract the base cost in TND — takes the highest number found ("35/50wf" -> 50, "50 WF" -> 50) */
export function parseCostPrice(raw: string | undefined): number | null {
  if (!raw) return null;
  const matches = raw.match(/\d+(?:[.,]\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const values = matches.map((m) => parseFloat(m.replace(',', '.')));
  return Math.max(...values);
}

/** Stable, collision-resistant id + SKU for a row */
function rowKey(brand: string, model: string, partType: string): { id: string; sku: string } {
  const slug = `${brand}_${model}_${partType}`
    .toUpperCase()
    .replace(/[^A-Z0-9+]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  // Simple deterministic hash to avoid SKU collisions on long/truncated names
  let h = 0;
  const full = `${brand}|${model}|${partType}`;
  for (let i = 0; i < full.length; i++) {
    h = (Math.imul(31, h) + full.charCodeAt(i)) | 0;
  }
  const hash = (h >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return { id: `PRT-${hash}`, sku: `${slug}-${hash}` };
}

/** Map one raw JSON row to an InventoryItem (returns null if the row is unusable) */
export function rowToInventoryItem(row: RawPartPrice): InventoryItem | null {
  const brand = (row.brand || '').trim();
  const model = (row.model || '').trim();
  const partType = (row.part_type || '').trim().toUpperCase();
  const costPrice = parseCostPrice(row.price);
  if (!brand || !model || !partType || costPrice === null) return null;

  const { id, sku } = rowKey(brand, model, partType);
  const now = new Date().toISOString();
  const category: InventoryItem['category'] = SCREEN_TYPES.has(partType) ? 'screen' : 'other';

  return {
    id,
    name: `${brand} ${model} — ${partType}`,
    nameFr: `${brand} ${model} — ${partType}`,
    sku,
    brand,
    compatibleModels: [model],
    category,
    qty: 0,
    minQty: 0,
    costPrice,
    sellPrice: 0, // cost list has no profit — admin sets the sell price
    supplier: '',
    location: '',
    createdAt: now,
    updatedAt: now,
  };
}

/** Parse + validate the uploaded file before importing */
export function previewPartsJson(text: string): { rows: InventoryItem[]; preview: ImportPreview } {
  const raw = JSON.parse(text) as RawPartPrice[];
  if (!Array.isArray(raw)) throw new Error('NOT_AN_ARRAY');

  const rows: InventoryItem[] = [];
  let invalidRows = 0;
  const seen = new Set<string>();
  for (const r of raw) {
    const item = rowToInventoryItem(r);
    if (!item) {
      invalidRows++;
      continue;
    }
    if (seen.has(item.id)) continue; // duplicate inside the file itself
    seen.add(item.id);
    rows.push(item);
  }
  return {
    rows,
    preview: { totalRows: raw.length, validRows: rows.length, invalidRows },
  };
}

/** Apply an optional profit % to sell prices while importing */
function withMargin(item: InventoryItem, marginPct: number): InventoryItem {
  if (marginPct <= 0 || marginPct >= 100) return item;
  return { ...item, sellPrice: computeSellPrice(item.costPrice, marginPct) };
}

/**
 * Sell price so the profit is `marginPct` percent of the selling price.
 * 30% on a 100 TND cost sells at 142.9, because 42.9 is 30% of 142.9.
 * Rounded to 0.1 TND. A margin of 0 or of 100+ cannot be a share of the sale, so the cost is returned.
 */
export function computeSellPrice(cost: number, marginPct: number): number {
  const costRounded = Math.round(Math.max(0, cost) * 10) / 10;
  if (costRounded <= 0 || marginPct <= 0 || marginPct >= 100) return costRounded;
  const raw = costRounded / (1 - marginPct / 100);
  return Math.max(Math.round(raw * 10) / 10, costRounded);
}

/** Profit as a percent of the selling price. Null when the part has no sell price. */
export function profitMarginPct(cost: number, sell: number): number | null {
  if (!(sell > 0)) return null;
  return Math.round(((sell - cost) / sell) * 100);
}

/** Brand -> count of items still missing a sell price (uses live Firestore data) */
export async function getUnpricedBrandCounts(db: Firestore): Promise<Record<string, number>> {
  const snap = await getDocs(collection(db, 'inventory'));
  const counts: Record<string, number> = {};
  for (const d of snap.docs) {
    const item = d.data() as InventoryItem;
    if (!item.sellPrice || item.sellPrice <= 0) {
      counts[item.brand] = (counts[item.brand] || 0) + 1;
    }
  }
  return counts;
}

export interface MarginApplyProgress {
  done: number;
  total: number;
}

/**
 * Apply a profit percent of the selling price to every unpriced item of the selected brands
 * ("all" = every brand). Only items with sellPrice <= 0 are touched, so
 * prices the admin already set manually are never overwritten.
 */
export async function applyMarginToUnpriced(
  db: Firestore,
  brands: string[] | 'all',
  marginPct: number,
  onProgress?: (p: MarginApplyProgress) => void
): Promise<number> {
  if (marginPct <= 0 || marginPct >= 100) return 0;
  const snap = await getDocs(collection(db, 'inventory'));
  const targets = snap.docs
    .map(d => d.data() as InventoryItem)
    .filter(i => (!i.sellPrice || i.sellPrice <= 0) && i.costPrice > 0)
    .filter(i => brands === 'all' || brands.includes(i.brand));

  const BATCH_SIZE = 400;
  let done = 0;
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = targets.slice(i, i + BATCH_SIZE);
    for (const item of chunk) {
      batch.update(doc(db, 'inventory', item.id), {
        sellPrice: computeSellPrice(item.costPrice, marginPct),
        updatedAt: new Date().toISOString(),
      });
    }
    await batch.commit();
    done += chunk.length;
    onProgress?.({ done, total: targets.length });
  }
  return done;
}

/**
 * Import parsed rows into Firestore in 400-op batches (limit is 500).
 * Existing PRT- docs are skipped so re-running the import is safe.
 */
export async function importPartsToInventory(
  db: Firestore,
  rows: InventoryItem[],
  marginPct: number,
  onProgress?: (p: ImportProgress) => void
): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, skippedExisting: 0, skippedInvalid: 0 };

  // Skip rows already present in Firestore (deterministic ids) so re-running is safe
  const toWrite: InventoryItem[] = [];
  for (const row of rows) {
    try {
      const snap = await getDoc(doc(db, 'inventory', row.id));
      if (snap.exists()) {
        result.skippedExisting++;
      } else {
        toWrite.push(row);
      }
    } catch {
      toWrite.push(row); // if the read fails, let the batch write decide
    }
  }

  const BATCH_SIZE = 400;
  let done = 0;
  for (let i = 0; i < toWrite.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = toWrite.slice(i, i + BATCH_SIZE);
    for (const row of chunk) {
      batch.set(doc(db, 'inventory', row.id), withMargin(row, marginPct));
    }
    await batch.commit();
    done += chunk.length;
    result.imported += chunk.length;
    onProgress?.({ done, total: toWrite.length });
  }

  return result;
}
