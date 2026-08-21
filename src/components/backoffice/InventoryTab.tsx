/**
 * InventoryTab — Spare parts stock manager
 */
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Package, Plus, Edit2, Trash2, AlertTriangle, Search, X, Save, ChevronDown } from 'lucide-react';
import { InventoryItem, Language } from '../../types';
import { PHONE_BRANDS } from '../../data';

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
  const [catFilter, setCatFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt'>>(EMPTY_ITEM);
  const [modelsInput, setModelsInput] = useState('');

  const filtered = useMemo(() => inventory.filter(item => {
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.nameFr || '').toLowerCase().includes(search.toLowerCase()) ||
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.brand.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'all' || item.category === catFilter;
    return matchSearch && matchCat;
  }), [inventory, search, catFilter]);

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
    <div className="space-y-6">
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
            onClick={openAdd}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة قطعة' : 'Ajouter'}
          </button>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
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
    </div>
  );
}
