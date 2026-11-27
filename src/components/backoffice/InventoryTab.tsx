/**
 * InventoryTab — Spare parts stock manager
 */
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Package, Plus, Edit2, Trash2, AlertTriangle, Search, X, Save, ChevronDown, Upload, Loader2, Tag } from 'lucide-react';
import { InventoryItem, Language } from '../../types';
import { PHONE_BRANDS } from '../../data';
import { db } from '../../firebase';
import { previewPartsJson, importPartsToInventory, getUnpricedBrandCounts, applyMarginToUnpriced, computeSellPrice, profitMarginPct, ImportPreview, ImportResult, ImportProgress } from '../../lib/partsPriceImporter';

interface InventoryTabProps {
  language: Language;
  inventory: InventoryItem[];
  onAddItem: (item: InventoryItem) => void;
  onUpdateItem: (item: InventoryItem) => void;
  onDeleteItem: (id: string) => void;
}

const CATEGORIES = [
  { id: 'screen', ar: 'شاشة', fr: 'Écran', color: '#3b82f6' },
  { id: 'battery', ar: 'بطارية', fr: 'Batterie', color: '#f59e0b' },
  { id: 'charging', ar: 'شحن', fr: 'Charge', color: '#8b5cf6' },
  { id: 'camera', ar: 'كاميرا', fr: 'Caméra', color: '#ec4899' },
  { id: 'sound', ar: 'صوت', fr: 'Son', color: '#10b981' },
  { id: 'other', ar: 'أخرى', fr: 'Autre', color: '#64748b' },
];

const EMPTY_ITEM: Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '', nameFr: '', sku: '', brand: 'Apple',
  compatibleModels: [], category: 'screen',
  qty: 0, minQty: 2, costPrice: 0, sellPrice: 0,
  supplier: '', location: ''
};

export default function InventoryTab({ language, inventory, onAddItem, onUpdateItem, onDeleteItem }: InventoryTabProps) {
  const isAr = language === 'ar';
  const [search, setSearch] = useState('');
  const [priceQuery, setPriceQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt'>>(EMPTY_ITEM);
  const [modelsInput, setModelsInput] = useState('');

  // Parts price-list JSON importer state
  const [showImport, setShowImport] = useState(false);
  const [modalTab, setModalTab] = useState<'import' | 'margin'>('import');
  const [importPreview, setImportPreview] = useState<{ preview: ImportPreview; rows: InventoryItem[] } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [marginPct, setMarginPct] = useState<number>(0);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  // Margin-applier state
  const [unpricedCounts, setUnpricedCounts] = useState<Record<string, number>>({});
  const [unpricedLoading, setUnpricedLoading] = useState(false);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [applyProgress, setApplyProgress] = useState<{ done: number; total: number } | null>(null);
  const [applyDone, setApplyDone] = useState<number | null>(null);

  const loadUnpricedCounts = async () => {
    setUnpricedLoading(true);
    try {
      const counts = await getUnpricedBrandCounts(db);
      setUnpricedCounts(counts);
      setSelectedBrands(Object.keys(counts));
    } catch {
      setUnpricedCounts({});
    } finally {
      setUnpricedLoading(false);
    }
  };

  const openModal = () => {
    resetImportState();
    setModalTab('import');
    setApplyDone(null);
    setApplyProgress(null);
    setShowImport(true);
  };

  const switchToMargin = () => {
    setModalTab('margin');
    setApplyDone(null);
    setApplyProgress(null);
    loadUnpricedCounts();
  };

  const toggleBrand = (brand: string) => {
    setSelectedBrands(prev => prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand]);
  };

  const runMarginApply = async () => {
    if (marginPct <= 0 || marginPct >= 100 || selectedBrands.length === 0) return;
    setImporting(true);
    setImportError(null);
    setApplyDone(null);
    const total = selectedBrands.reduce((acc, b) => acc + (unpricedCounts[b] || 0), 0);
    setApplyProgress({ done: 0, total });
    try {
      const n = await applyMarginToUnpriced(db, selectedBrands, marginPct, p => setApplyProgress(p));
      setApplyDone(n);
      await loadUnpricedCounts();
    } catch (err: any) {
      setImportError(err?.message || (isAr ? 'فشل تطبيق الهامش' : 'Échec d\'application de la marge'));
    } finally {
      setImporting(false);
    }
  };

  const resetImportState = () => {
    setImportPreview(null);
    setImportError(null);
    setImportResult(null);
    setImportProgress(null);
    setMarginPct(0);
    setImporting(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportResult(null);
    setImportError(null);
    try {
      const text = await file.text();
      setImportPreview(previewPartsJson(text));
    } catch {
      setImportPreview(null);
      setImportError(isAr ? 'الملف ليس JSON صالحًا' : 'Fichier JSON invalide');
    }
  };

  const runImport = async () => {
    if (!importPreview) return;
    setImporting(true);
    setImportError(null);
    setImportProgress({ done: 0, total: importPreview.rows.length });
    try {
      const res = await importPartsToInventory(db, importPreview.rows, marginPct, p => setImportProgress(p));
      setImportResult(res);
    } catch (err: any) {
      setImportError(err?.message || (isAr ? 'فشل الاستيراد' : 'Échec de l\'import'));
    } finally {
      setImporting(false);
    }
  };

  const filtered = useMemo(() => inventory.filter(item => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.nameFr || '').toLowerCase().includes(search.toLowerCase()) ||
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.brand.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'all' || item.category === catFilter;
    return matchSearch && matchCat;
  }), [inventory, search, catFilter]);

  // Price lookup: search a part starting from its name, showing cost/sell/margin.
  const priceResults = useMemo(() => {
    const q = priceQuery.trim().toLowerCase();
    if (!q) return [];
    return inventory
      .filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.nameFr || '').toLowerCase().includes(q) ||
        i.brand.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.compatibleModels.some(m => m.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const an = a.name.toLowerCase().startsWith(q) ? 0 : 1;
        const bn = b.name.toLowerCase().startsWith(q) ? 0 : 1;
        return an - bn;
      })
      .slice(0, 12);
  }, [inventory, priceQuery]);

  const lowStockCount = inventory.filter(i => i.qty <= i.minQty).length;
  const outOfStockCount = inventory.filter(i => i.qty === 0).length;
  const totalValue = inventory.reduce((acc, i) => acc + i.qty * i.costPrice, 0);

  const openAdd = () => {
    setEditingItem(null);
    setForm(EMPTY_ITEM);
    setModelsInput('');
    setShowForm(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setForm({ name: item.name, nameFr: item.nameFr || '', sku: item.sku, brand: item.brand,
      compatibleModels: item.compatibleModels, category: item.category,
      qty: item.qty, minQty: item.minQty, costPrice: item.costPrice, sellPrice: item.sellPrice,
      supplier: item.supplier || '', location: item.location || '' });
    setModelsInput(item.compatibleModels.join(', '));
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const models = modelsInput.split(',').map(m => m.trim()).filter(Boolean);
    const now = new Date().toISOString();
    if (editingItem) {
      onUpdateItem({ ...editingItem, ...form, compatibleModels: models, updatedAt: now });
    } else {
      const id = `INV-${Date.now().toString().slice(-6)}`;
      onAddItem({ id, ...form, compatibleModels: models, createdAt: now, updatedAt: now });
    }
    setShowForm(false);
  };

  const getCatInfo = (id: string) => CATEGORIES.find(c => c.id === id) || CATEGORIES[5];

  return (
    <div className="w-full space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: isAr ? 'إجمالي الأصناف' : 'Total Références', value: inventory.length, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
          { label: isAr ? 'مخزون منخفض' : 'Stock Faible', value: lowStockCount, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
          { label: isAr ? 'نفاد المخزون' : 'Rupture Stock', value: outOfStockCount, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
          { label: isAr ? 'قيمة المخزون' : 'Valeur Stock', value: `${totalValue} د.ت`, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
        ].map((s, i) => (
          <div key={i} className={`rounded-2xl p-4 border ${s.bg} bg-slate-950`}>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-black mt-1 font-mono ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Price Lookup — search a price starting from the part name */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
            {isAr ? 'البحث عن السعر' : 'Recherche de prix'}
          </h3>
        </div>
        <div className="relative">
          <input
            value={priceQuery} onChange={e => setPriceQuery(e.target.value)}
            placeholder={isAr ? 'ابدا باسم القطعة...' : 'Commencez par le nom de la pièce...'}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-100"
          />
          <Search className="absolute left-3 top-3.5 w-4 h-4 text-slate-500" />
        </div>

        {!priceQuery.trim() ? (
          <p className="text-[11px] text-slate-500 text-center py-2">
            {isAr ? 'اكتب اسم القطعة باش تبانلك سعر الشراء والبيع والربح.' : 'Saisissez le nom de la pièce pour afficher le coût, la vente et la marge.'}
          </p>
        ) : priceResults.length === 0 ? (
          <p className="text-[11px] text-slate-500 text-center py-2 font-bold">{isAr ? 'لا توجد نتيجة' : 'Aucun résultat'}</p>
        ) : (
          <div className="divide-y divide-slate-900 max-h-64 overflow-y-auto">
            {priceResults.map(item => {
              const profit = item.sellPrice - item.costPrice;
              const marginPctView = profitMarginPct(item.costPrice, item.sellPrice);
              return (
                <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white leading-snug">{isAr ? item.name : (item.nameFr || item.name)}</p>
                    <p className="text-[10px] text-slate-500 font-mono">{item.brand} · {item.sku}</p>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase">{isAr ? 'شراء' : 'Coût'}</p>
                      <p className="font-mono text-amber-400 text-xs font-bold">{item.costPrice} د.ت</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase">{isAr ? 'بيع' : 'Vente'}</p>
                      <p className="font-mono text-emerald-400 text-sm font-black">{item.sellPrice} د.ت</p>
                    </div>
                    <div className="min-w-[4.5rem] text-end">
                      <p className="text-[9px] text-slate-500 uppercase">{isAr ? 'ربح' : 'Bénéfice'}</p>
                      <p className={`font-mono text-xs font-bold ${item.sellPrice > 0 ? (profit < 0 ? 'text-rose-400' : 'text-blue-400') : 'text-slate-600'}`}>
                        {item.sellPrice > 0 ? `${profit > 0 ? '+' : ''}${Number(profit.toFixed(1))} د.ت` : '—'}
                      </p>
                      {marginPctView !== null && (
                        <p className="text-[9px] text-slate-500 font-mono">{marginPctView}%</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {[{ id: 'all', ar: 'الكل', fr: 'Tout' }, ...CATEGORIES].map(c => (
            <button
              key={c.id}
              onClick={() => setCatFilter(c.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                catFilter === c.id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              {isAr ? (c as any).ar : (c as any).fr}
            </button>
          ))}
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث في المخزون...' : 'Chercher...'}
              className="w-full sm:w-48 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs pl-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300"
            />
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
          </div>
          <button
            onClick={openModal}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition flex items-center gap-1.5 shrink-0 border border-slate-700"
          >
            <Upload className="w-4 h-4" />
            {isAr ? 'استيراد الأسعار' : 'Importer Prix'}
          </button>
          <button
            onClick={openAdd}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة قطعة' : 'Ajouter'}
          </button>
        </div>
      </div>

      {/* Inventory – mobile cards / desktop table */}
      <div className="sm:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-slate-500 font-bold bg-slate-950 rounded-2xl border border-slate-800">
            {isAr ? 'لا توجد أصناف مطابقة' : 'Aucun article trouvé'}
          </div>
        ) : filtered.map(item => {
          const cat = getCatInfo(item.category);
          const isLow = item.qty > 0 && item.qty <= item.minQty;
          const isOut = item.qty === 0;
          return (
            <div key={item.id} className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white text-xs leading-snug">{isAr ? item.name : (item.nameFr || item.name)}</p>
                  <p className="text-[10px] text-slate-500 font-mono">{item.sku}</p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: `${cat.color}22`, color: cat.color, border: `1px solid ${cat.color}44` }}>
                  {isAr ? cat.ar : cat.fr}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className={`font-black font-mono text-base ${isOut ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-white'}`}>
                  {item.qty} <span className="text-[9px] font-bold text-slate-500">{isAr ? 'مخزون' : 'stock'}</span>
                </span>
                <div className="flex gap-3 text-right">
                  <span className="text-slate-400 font-mono">{item.costPrice} <span className="text-[9px] text-slate-500">{isAr ? 'شراء' : 'coût'}</span></span>
                  <span className="text-emerald-400 font-bold font-mono">{item.sellPrice} <span className="text-[9px] text-slate-500">{isAr ? 'بيع' : 'vente'}</span></span>
                </div>
              </div>
              {(isLow || isOut) && (
                <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full ${isOut ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {isOut ? (isAr ? 'نفاد المخزون' : 'Rupture de stock') : (isAr ? 'مخزون منخفض' : 'Stock faible')}
                </span>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button onClick={() => openEdit(item)} className="p-2 bg-slate-900 border border-slate-800 rounded-xl hover:border-blue-500 text-slate-400 hover:text-blue-400 transition cursor-pointer">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button onClick={() => { if (confirm(isAr ? 'حذف هذه القطعة نهائياً؟' : 'Supprimer cet article ?')) onDeleteItem(item.id); }}
                  className="p-2 bg-slate-900 border border-slate-800 rounded-xl hover:border-red-500 text-slate-400 hover:text-red-400 transition cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-slate-300">
            <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 text-left">{isAr ? 'القطعة' : 'Pièce'}</th>
                <th className="px-4 py-3 text-left">{isAr ? 'الصنف' : 'Catégorie'}</th>
                <th className="px-4 py-3 text-left">{isAr ? 'المخزون' : 'Stock'}</th>
                <th className="px-4 py-3 text-left">{isAr ? 'سعر الشراء' : 'Coût'}</th>
                <th className="px-4 py-3 text-left">{isAr ? 'سعر البيع' : 'Vente'}</th>
                <th className="px-4 py-3 text-left">{isAr ? 'الموقع' : 'Emplacement'}</th>
                <th className="px-4 py-3 text-center">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-slate-500 font-bold">
                  {isAr ? 'لا توجد أصناف مطابقة' : 'Aucun article trouvé'}
                </td></tr>
              ) : filtered.map(item => {
                const cat = getCatInfo(item.category);
                const isLow = item.qty > 0 && item.qty <= item.minQty;
                const isOut = item.qty === 0;
                return (
                  <tr key={item.id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white text-xs">{isAr ? item.name : (item.nameFr || item.name)}</p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{item.sku}</p>
                      <p className="text-[10px] text-slate-600">{item.brand} · {item.compatibleModels.slice(0, 2).join(', ')}{item.compatibleModels.length > 2 ? '...' : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: `${cat.color}22`, color: cat.color, border: `1px solid ${cat.color}44` }}>
                        {isAr ? cat.ar : cat.fr}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-black font-mono ${isOut ? 'text-red-400' : isLow ? 'text-amber-400' : 'text-white'}`}>
                          {item.qty}
                        </span>
                        {(isLow || isOut) && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${isOut ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                            {isOut ? (isAr ? 'نفاد' : 'Rupture') : (isAr ? 'منخفض' : 'Faible')}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-600">{isAr ? 'حد الحد الأدنى:' : 'Min:'} {item.minQty}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">{item.costPrice} د.ت</td>
                    <td className="px-4 py-3 font-mono text-emerald-400 font-bold">{item.sellPrice} د.ت</td>
                    <td className="px-4 py-3">
                      <span className="text-[10px] text-slate-500 font-mono bg-slate-900 px-2 py-1 rounded border border-slate-800">{item.location || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => openEdit(item)} className="p-1.5 bg-slate-900 border border-slate-800 rounded-lg hover:border-blue-500 text-slate-400 hover:text-blue-400 transition cursor-pointer">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => { if (confirm(isAr ? 'حذف هذه القطعة نهائياً؟' : 'Supprimer cet article ?')) onDeleteItem(item.id); }}
                          className="p-1.5 bg-slate-900 border border-slate-800 rounded-lg hover:border-red-500 text-slate-400 hover:text-red-400 transition cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 rounded-3xl p-6 max-w-lg w-full border border-slate-800 shadow-2xl overflow-y-auto max-h-[90vh]"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center mb-5 border-b border-slate-800 pb-4">
                <h3 className="font-extrabold text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-400" />
                  {editingItem ? (isAr ? 'تعديل القطعة' : 'Modifier l\'article') : (isAr ? 'إضافة قطعة جديدة' : 'Nouvel article')}
                </h3>
                <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'الاسم بالعربية:' : 'Nom Arabe :'}</label>
                    <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'الاسم بالفرنسية:' : 'Nom Français :'}</label>
                    <input value={form.nameFr || ''} onChange={e => setForm(f => ({ ...f, nameFr: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">SKU:</label>
                    <input required value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))}
                      placeholder="SCR-IP13-OLED"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الفئة:' : 'Catégorie :'}</label>
                    <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as any }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                      {CATEGORIES.map(c => <option key={c.id} value={c.id}>{isAr ? c.ar : c.fr}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الماركة:' : 'Marque :'}</label>
                    <select value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200">
                      {[...PHONE_BRANDS, 'Universal', 'Other'].map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الموقع (الرف):' : 'Emplacement :'}</label>
                    <input value={form.location || ''} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                      placeholder="A-1"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'الموديلات المتوافقة (مفصولة بفاصلة):' : 'Modèles compatibles (séparés par virgule) :'}</label>
                    <input value={modelsInput} onChange={e => setModelsInput(e.target.value)}
                      placeholder="iPhone 13, iPhone 13 Mini"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الكمية:' : 'Quantité :'}</label>
                    <input type="number" min="0" required value={form.qty} onChange={e => setForm(f => ({ ...f, qty: parseInt(e.target.value) || 0 }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'الحد الأدنى:' : 'Quantité Min :'}</label>
                    <input type="number" min="0" required value={form.minQty} onChange={e => setForm(f => ({ ...f, minQty: parseInt(e.target.value) || 0 }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'سعر الشراء (د.ت):' : 'Prix d\'achat (TND) :'}</label>
                    <input type="number" min="0" required value={form.costPrice} onChange={e => setForm(f => ({ ...f, costPrice: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono text-amber-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold">{isAr ? 'سعر البيع (د.ت):' : 'Prix de vente (TND) :'}</label>
                    <input type="number" min="0" required value={form.sellPrice} onChange={e => setForm(f => ({ ...f, sellPrice: parseFloat(e.target.value) || 0 }))}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 font-mono text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="text-slate-400 font-bold">{isAr ? 'المورد:' : 'Fournisseur :'}</label>
                    <input value={form.supplier || ''} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))}
                      placeholder="TechParts TN"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200" />
                  </div>
                </div>
                <div className="flex gap-2 pt-2 justify-end">
                  <button type="button" onClick={() => setShowForm(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition text-xs">
                    {isAr ? 'إلغاء' : 'Annuler'}
                  </button>
                  <button type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition flex items-center gap-1.5 text-xs shadow-lg shadow-emerald-600/20">
                    <Save className="w-4 h-4" />
                    {isAr ? 'حفظ' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Import Price-List Modal */}
      <AnimatePresence>
        {showImport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 rounded-3xl p-6 max-w-md w-full border border-slate-800 shadow-2xl"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-4">
                <h3 className="font-extrabold text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-400" />
                  {isAr ? 'الأسعار والربح' : 'Prix & Marge'}
                </h3>
                {!importing && (
                  <button onClick={() => setShowImport(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
                )}
              </div>

              {/* Tab switch */}
              <div className="grid grid-cols-2 gap-2 mb-5">
                <button
                  onClick={() => setModalTab('import')}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    modalTab === 'import'
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {isAr ? 'استيراد ملف الأسعار' : 'Importer fichier JSON'}
                </button>
                <button
                  onClick={switchToMargin}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    modalTab === 'margin'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {isAr ? 'تطبيق هامش الربح' : 'Appliquer marge'}
                </button>
              </div>

              {modalTab === 'import' && (
              <div className="space-y-4 text-xs">
                <p className="text-slate-400">
                  {isAr
                    ? 'استيراد ملف JSON بأسعار الشراء (بدون ربح). يتم تجاهل القطع الموجودة مسبقًا.'
                    : 'Importez un fichier JSON de prix d\'achat (sans profit). Les pièces déjà importées sont ignorées.'}
                </p>

                {/* File picker */}
                <label className="block border-2 border-dashed border-slate-800 hover:border-blue-500/50 rounded-2xl p-5 text-center cursor-pointer transition bg-slate-900/50">
                  <input type="file" accept=".json,application/json" className="hidden" onChange={handleFileSelect} disabled={importing} />
                  <Package className="w-6 h-6 text-slate-500 mx-auto mb-2" />
                  <span className="text-slate-300 font-bold">
                    {isAr ? 'اختر ملف JSON' : 'Choisir un fichier .json'}
                  </span>
                </label>

                {/* Preview summary */}
                {importPreview && !importResult && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
                    <div className="flex justify-between"><span className="text-slate-400">{isAr ? 'أسطر الملف' : 'Lignes du fichier'}</span><span className="font-mono text-white">{importPreview.preview.totalRows}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">{isAr ? 'أسطر صالحة' : 'Lignes valides'}</span><span className="font-mono text-emerald-400">{importPreview.preview.validRows}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">{isAr ? 'أسطر ملغاة' : 'Lignes ignorées'}</span><span className="font-mono text-amber-400">{importPreview.preview.invalidRows}</span></div>
                    <div className="pt-2 border-t border-slate-800 space-y-1">
                      <label className="text-slate-400 font-bold block">{isAr ? 'نسبة الربح على سعر البيع %:' : 'Marge bénéficiaire sur prix de vente % :'}</label>
                      <input
                        type="number" min="0" max="99" value={marginPct}
                        onChange={e => setMarginPct(Math.min(99, Math.max(0, parseFloat(e.target.value) || 0)))}
                        disabled={importing}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 font-mono text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="text-[10px] text-slate-500">
                        {marginPct > 0
                          ? (isAr
                            ? `الربح ${marginPct}% من سعر البيع. شراء 100 د.ت → بيع ${computeSellPrice(100, marginPct)} د.ت`
                            : `Le bénéfice est ${marginPct}% du prix de vente. Coût 100 → vente ${computeSellPrice(100, marginPct)} TND`)
                          : (isAr ? 'سعر البيع سيبقى 0 (حدّده لاحقًا يدويًا)' : 'Prix de vente laissé à 0 (à définir plus tard)')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Progress bar */}
                {importing && importProgress && (
                  <div className="space-y-2">
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all duration-300"
                        style={{ width: `${importProgress.total ? (importProgress.done / importProgress.total) * 100 : 0}%` }}
                      />
                    </div>
                    <p className="text-center text-slate-400 font-mono flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {importProgress.done} / {importProgress.total}
                    </p>
                  </div>
                )}

                {/* Result summary */}
                {importResult && (
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-1 text-center">
                    <p className="font-bold text-emerald-400">{isAr ? 'تم الاستيراد بنجاح!' : 'Import terminé !'}</p>
                    <p className="text-slate-300 font-mono">
                      {isAr
                        ? `تمت إضافة ${importResult.imported} — موجودة مسبقًا ${importResult.skippedExisting} — ملغاة ${importResult.skippedInvalid}`
                        : `${importResult.imported} ajoutées — ${importResult.skippedExisting} déjà existantes — ${importResult.skippedInvalid} ignorées`}
                    </p>
                  </div>
                )}

                {/* Error */}
                {importError && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-3 flex items-center gap-2 text-red-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1 justify-end">
                  {importResult ? (
                    <button onClick={() => setShowImport(false)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition text-xs">
                      {isAr ? 'إغلاق' : 'Fermer'}
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => setShowImport(false)} disabled={importing}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition text-xs disabled:opacity-50">
                        {isAr ? 'إلغاء' : 'Annuler'}
                      </button>
                      <button onClick={runImport} disabled={!importPreview || importing}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition flex items-center gap-1.5 text-xs shadow-lg shadow-blue-600/20">
                        {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {isAr ? 'بدء الاستيراد' : 'Importer'}
                      </button>
                    </>
                  )}
                </div>
              </div>
              )}

              {modalTab === 'margin' && (
              <div className="space-y-4 text-xs">
                <p className="text-slate-400">
                  {isAr
                    ? 'حسب سعر البيع للقطع اللي ما زالت بلا سعر (بدون ربح محدد). اختيار الماركة والهوامش حسب كل ماركة. الأسعار اليدوية ما تتغيرش.'
                    : 'Génère les prix de vente des pièces sans marge (les prix saisis manuellement ne sont jamais modifiés). Sélectionnez les marques et la marge %. '}
                </p>

                {/* Unpriced brands list */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 max-h-48 overflow-y-auto space-y-1">
                  {unpricedLoading ? (
                    <p className="text-slate-500 flex items-center justify-center gap-2 py-3">
                      <Loader2 className="w-4 h-4 animate-spin" /> {isAr ? 'جاري التحميل...' : 'Chargement...'}
                    </p>
                  ) : Object.keys(unpricedCounts).length === 0 ? (
                    <p className="text-emerald-400 text-center py-3 font-bold">
                      {isAr ? 'كل القطع عندها سعر بيع ✦' : 'Toutes les pièces ont un prix de vente ✦'}
                    </p>
                  ) : (
                    <>
                      <button
                        onClick={() => setSelectedBrands(prev => prev.length === Object.keys(unpricedCounts).length ? [] : Object.keys(unpricedCounts))}
                        className="text-[10px] text-blue-400 font-bold hover:underline cursor-pointer mb-1">
                        {isAr ? 'اختيار الكل / إلغاء الكل' : 'Tout sélectionner / tout décocher'}
                      </button>
                      {Object.entries(unpricedCounts).map(([brand, count]) => (
                        <label key={brand} className="flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-slate-800/50 cursor-pointer">
                          <input type="checkbox" checked={selectedBrands.includes(brand)} onChange={() => toggleBrand(brand)}
                            className="accent-emerald-600" />
                          <span className="text-slate-200 flex-1">{brand}</span>
                          <span className="font-mono text-amber-400">{count}</span>
                        </label>
                      ))}
                    </>
                  )}
                </div>

                {/* Margin input + live example */}
                <div className="space-y-1">
                  <label className="text-slate-400 font-bold">{isAr ? 'نسبة الربح %:' : 'Marge bénéficiaire % :'}</label>
                  <input
                    type="number" min="1" max="99" value={marginPct}
                    onChange={e => setMarginPct(Math.min(99, Math.max(0, parseFloat(e.target.value) || 0)))}
                    disabled={importing}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 font-mono text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {marginPct > 0 && marginPct < 100 && (
                    <p className="text-[10px] text-slate-500">
                      {isAr
                        ? `مثال: شراء 100 د.ت وربح ${marginPct}% من البيع → ${computeSellPrice(100, marginPct)} د.ت (الربح ${Number((computeSellPrice(100, marginPct) - 100).toFixed(1))} د.ت)`
                        : `Exemple : coût 100 TND, bénéfice ${marginPct}% du prix de vente → ${computeSellPrice(100, marginPct)} TND (bénéfice ${Number((computeSellPrice(100, marginPct) - 100).toFixed(1))} TND)`}
                    </p>
                  )}
                </div>

                {/* Progress */}
                {importing && applyProgress && (
                  <div className="space-y-2">
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${applyProgress.total ? (applyProgress.done / applyProgress.total) * 100 : 0}%` }}
                      />
                    </div>
                    <p className="text-center text-slate-400 font-mono flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {applyProgress.done} / {applyProgress.total}
                    </p>
                  </div>
                )}

                {/* Done summary */}
                {applyDone !== null && (
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-center">
                    <p className="font-bold text-emerald-400">
                      {isAr ? `تم تحديد سعر ${applyDone} قطعة ✅` : `${applyDone} prix de vente générés ✅`}
                    </p>
                  </div>
                )}

                {/* Error */}
                {importError && (
                  <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-3 flex items-center gap-2 text-red-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}

                <div className="flex gap-2 pt-1 justify-end">
                  <button type="button" onClick={() => setShowImport(false)} disabled={importing}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-2 px-4 rounded-xl cursor-pointer transition text-xs disabled:opacity-50">
                    {isAr ? 'إغلاق' : 'Fermer'}
                  </button>
                  <button onClick={runMarginApply} disabled={importing || unpricedLoading || marginPct <= 0 || marginPct >= 100 || selectedBrands.length === 0}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-2 px-6 rounded-xl cursor-pointer transition flex items-center gap-1.5 text-xs shadow-lg shadow-emerald-600/20">
                    {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {isAr ? 'تطبيق الهامش' : 'Appliquer la marge'}
                  </button>
                </div>
              </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
