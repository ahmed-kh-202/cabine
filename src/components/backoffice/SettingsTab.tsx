/**
 * SettingsTab — Shop configuration, pricing, SMS templates, warranty defaults
 */
import React, { useState } from 'react';
import { Settings, Save, Clock, MessageSquare, ShieldCheck, DollarSign, Loader2 } from 'lucide-react';
import { Language } from '../../types';
import { REPAIR_ISSUES } from '../../data';
import { usePricesStore } from '../../store/pricesStore';
import { SLOT_CHOICES, daySlots, normalizeSlotMinutes } from '../../lib/schedule';
import { useScheduleStore } from '../../store/scheduleStore';
import { ShopInfo, defaultSmsTemplates, defaultWarranty, fetchShopSettings, loadLocalShopSettings, saveShopSettings } from '../../lib/shop';

interface SettingsTabProps {
  language: Language;
}


const DAY_LABELS: Record<string, { ar: string; fr: string }> = {
  mon: { ar: 'الاثنين', fr: 'Lundi' },
  tue: { ar: 'الثلاثاء', fr: 'Mardi' },
  wed: { ar: 'الأربعاء', fr: 'Mercredi' },
  thu: { ar: 'الخميس', fr: 'Jeudi' },
  fri: { ar: 'الجمعة', fr: 'Vendredi' },
  sat: { ar: 'السبت', fr: 'Samedi' },
  sun: { ar: 'الأحد', fr: 'Dimanche' },
};

// Declared outside the component: a component created inside render is a new
// type on every keystroke, so React remounted the inputs and they lost focus.
function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
      <div className="flex items-center gap-2 px-6 py-4 border-b border-slate-800 bg-slate-900/40">
        {icon}
        <h3 className="font-bold text-slate-200 text-sm">{title}</h3>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

export default function SettingsTab({ language }: SettingsTabProps) {
  const isAr = language === 'ar';
  // Shop info is loaded from Firestore (settings/shop) with a localStorage cache.
  const initial = React.useMemo(() => loadLocalShopSettings(isAr), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [settings, setSettings] = useState<ShopInfo>(initial.settings);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // Prices come from Firestore via pricesStore
  const { prices: storedPrices, updatePrices, isSaving } = usePricesStore();
  const [prices, setPrices] = useState<Record<string, number>>(
    Object.fromEntries(REPAIR_ISSUES.map(i => [i.id, i.basePrice]))
  );

  // Sync local price inputs from store whenever store loads/updates
  React.useEffect(() => {
    setPrices({ ...storedPrices });
  }, [storedPrices]);

  const [warranty, setWarranty] = useState<Record<string, number>>(initial.warranty || defaultWarranty());
  const [smsTemplates, setSmsTemplates] = useState(initial.smsTemplates || defaultSmsTemplates(isAr));
  const [settingsSyncWarning, setSettingsSyncWarning] = useState(false);

  React.useEffect(() => {
    let alive = true;
    fetchShopSettings(isAr).then((s) => {
      if (!alive) return;
      setSettings(s.settings);
      setWarranty(s.warranty);
      setSmsTemplates(s.smsTemplates);
    });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    setSaveError(false);
    try {
      // Persist prices to Firestore
      await updatePrices(prices);
      // Shop info, warranty and message templates: Firestore settings/shop
      // (+ local cache). A Firestore failure still keeps the local copy.
      setSettingsSyncWarning(false);
      try {
        await saveShopSettings({ settings, warranty, smsTemplates });
        useScheduleStore.getState().setSlotMinutes(settings.slotMinutes);
      } catch (err) {
        console.warn('shop settings saved locally only:', err);
        setSettingsSyncWarning(true);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setSaveError(true);
      setTimeout(() => setSaveError(false), 3000);
    }
  };

  const toggleDay = (day: string) => {
    setSettings(s => ({
      ...s,
      workingDays: s.workingDays.includes(day) ? s.workingDays.filter(d => d !== day) : [...s.workingDays, day]
    }));
  };

  return (
    <div className="w-full space-y-5">
      {/* Shop Info */}
      <Section icon={<Settings className="w-4 h-4 text-blue-400" />} title={isAr ? 'معلومات الورشة' : 'Informations de l\'atelier'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {[
            { key: 'shopNameAr', label: isAr ? 'اسم الورشة (عربي):' : 'Nom (Arabe) :' },
            { key: 'shopNameFr', label: isAr ? 'اسم الورشة (فرنسي):' : 'Nom (Français) :' },
            { key: 'address', label: isAr ? 'العنوان (عربي):' : 'Adresse (Arabe) :' },
            { key: 'addressFr', label: isAr ? 'العنوان (فرنسي):' : 'Adresse (Français) :' },
            { key: 'phone', label: isAr ? 'الهاتف:' : 'Téléphone :' },
            { key: 'whatsapp', label: 'WhatsApp :' },
            { key: 'email', label: 'Email :' },
          ].map(f => (
            <div key={f.key} className="space-y-1">
              <label className="text-slate-400 font-bold">{f.label}</label>
              <input
                value={(settings as unknown as Record<string, string>)[f.key] ?? ''}
                onChange={e => setSettings(s => ({ ...s, [f.key]: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200 text-xs"
              />
            </div>
          ))}
        </div>
      </Section>

      {/* Working Hours */}
      <Section icon={<Clock className="w-4 h-4 text-amber-400" />} title={isAr ? 'أوقات العمل' : 'Horaires d\'ouverture'}>
        <div className="space-y-4 text-xs">
          <div className="flex gap-2 flex-wrap">
            {Object.entries(DAY_LABELS).map(([id, labels]) => (
              <button key={id} type="button" onClick={() => toggleDay(id)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                  settings.workingDays.includes(id)
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
                }`}>
                {isAr ? labels.ar : labels.fr}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-slate-400 font-bold">{isAr ? 'وقت الفتح:' : 'Ouverture :'}</label>
              <input type="time" value={settings.openTime} onChange={e => setSettings(s => ({ ...s, openTime: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200 font-mono" />
            </div>
            <div className="space-y-1">
              <label className="text-slate-400 font-bold">{isAr ? 'وقت الإغلاق:' : 'Fermeture :'}</label>
              <input type="time" value={settings.closeTime} onChange={e => setSettings(s => ({ ...s, closeTime: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-200 font-mono" />
            </div>
          </div>
        </div>
      </Section>

      {/* Appointments */}
      <Section icon={<Clock className="w-4 h-4 text-blue-400" />} title={isAr ? 'المواعيد' : 'Rendez-vous'}>
        <div className="space-y-3 text-xs">
          <p className="text-slate-400">
            {isAr
              ? 'المواعيد من 9:00 لـ 17:00، حريف واحد في كل وقت. الأحد راحة. اختار قدّاش يدوم كل موعد:'
              : 'Rendez-vous de 9h00 à 17h00, un seul client par créneau. Dimanche fermé. Durée de chaque créneau :'}
          </p>
          <div className="flex gap-2">
            {SLOT_CHOICES.map((minutes) => (
              <button key={minutes} type="button" aria-pressed={settings.slotMinutes === minutes}
                onClick={() => setSettings(s => ({ ...s, slotMinutes: minutes }))}
                className={`px-4 py-2 rounded-xl font-bold border transition cursor-pointer font-mono ${
                  settings.slotMinutes === minutes
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}>
                {minutes} {isAr ? 'دقيقة' : 'min'}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500">
            {isAr
              ? `يعني ${daySlots(normalizeSlotMinutes(settings.slotMinutes)).length} حريف في النهار. المواعيد القديمة تبقى في بلاصتها. اضغط «حفظ» باش يتبدّل في السيت.`
              : `Soit ${daySlots(normalizeSlotMinutes(settings.slotMinutes)).length} clients par jour. Les RDV existants restent en place. Cliquez « Enregistrer ».`}
          </p>
        </div>
      </Section>

      {/* Pricing Presets */}
      <Section icon={<DollarSign className="w-4 h-4 text-emerald-400" />} title={isAr ? 'أسعار الإصلاح الافتراضية (د.ت)' : 'Tarifs de réparation par défaut (TND)'}>
        <div className="space-y-3 text-xs">
          {REPAIR_ISSUES.map(issue => (
            <div key={issue.id} className="flex items-center gap-4 bg-slate-900 rounded-xl p-3 border border-slate-800">
              <span className="flex-1 text-slate-300 font-bold">{isAr ? issue.nameAr.split('(')[0].trim() : issue.nameFr.split('(')[0].trim()}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-slate-500">{isAr ? 'السعر:' : 'Prix :'}</span>
                <input type="number" min="0" value={prices[issue.id] || 0}
                  onChange={e => setPrices(p => ({ ...p, [issue.id]: parseInt(e.target.value) || 0 }))}
                  className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 font-mono text-emerald-400 text-center focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-slate-500 text-[10px]">د.ت</span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Warranty Defaults */}
      <Section icon={<ShieldCheck className="w-4 h-4 text-purple-400" />} title={isAr ? 'أيام الضمان الافتراضية' : 'Durée de garantie par défaut (jours)'}>
        <div className="space-y-3 text-xs">
          {REPAIR_ISSUES.map(issue => (
            <div key={issue.id} className="flex items-center gap-4 bg-slate-900 rounded-xl p-3 border border-slate-800">
              <span className="flex-1 text-slate-300 font-bold">{isAr ? issue.nameAr.split('(')[0].trim() : issue.nameFr.split('(')[0].trim()}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-slate-500">{isAr ? 'أيام:' : 'Jours :'}</span>
                <input type="number" min="0" value={warranty[issue.id] || 0}
                  onChange={e => setWarranty(w => ({ ...w, [issue.id]: parseInt(e.target.value) || 0 }))}
                  className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 font-mono text-purple-400 text-center focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <span className="text-slate-500 text-[10px]">{isAr ? 'يوم' : 'j'}</span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* SMS Templates */}
      <Section icon={<MessageSquare className="w-4 h-4 text-sky-400" />} title={isAr ? 'قوالب رسائل الحرفاء (واتساب / SMS)' : 'Modèles de messages clients (WhatsApp / SMS)'}>
        <p className="text-[10px] text-slate-500 mb-3">{isAr ? 'متغيرات: {name} {brand} {model} {price} {id}' : 'Variables disponibles : {name} {brand} {model} {price} {id}'}</p>
        <div className="space-y-4 text-xs">
          {([
            { key: 'diagnosing', label: isAr ? 'عند التشخيص:' : 'Lors du diagnostic :' },
            { key: 'repairing', label: isAr ? 'عند بدء الإصلاح:' : 'Lors de la réparation :' },
            { key: 'ready', label: isAr ? 'عند الجهوزية:' : 'Appareil prêt :' },
            { key: 'delivered', label: isAr ? 'عند التسليم:' : 'Lors de la livraison :' },
          ] as const).map(t => (
            <div key={t.key} className="space-y-1">
              <label className="text-slate-400 font-bold">{t.label}</label>
              <textarea rows={2} value={smsTemplates[t.key]}
                onChange={e => setSmsTemplates(s => ({ ...s, [t.key]: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-300 leading-relaxed text-xs" />
            </div>
          ))}
        </div>
      </Section>

      {/* Save Button */}
      <div className="flex justify-end gap-3 items-center">
        {settingsSyncWarning && !saveError && (
          <span className="text-amber-400 text-xs font-bold">
            {isAr ? '⚠️ تسجّلت على هذا الجهاز برك (Firestore ما وصلش)' : '⚠️ Enregistré sur cet appareil uniquement (Firestore indisponible)'}
          </span>
        )}
        {saveError && (
          <span className="text-red-400 text-xs font-bold">
            {isAr ? '⚠️ فشل الحفظ، تحقق من الاتصال' : '⚠️ Échec de la sauvegarde'}
          </span>
        )}
        <button onClick={handleSave} disabled={isSaving}
          className={`px-8 py-3 rounded-2xl font-bold text-sm cursor-pointer transition flex items-center gap-2 shadow-xl disabled:opacity-60 disabled:cursor-not-allowed ${
            saved ? 'bg-emerald-600 text-white shadow-emerald-600/20'
            : saveError ? 'bg-red-600 text-white shadow-red-600/20'
            : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20'
          }`}>
          {isSaving
            ? <Loader2 className="w-4 h-4 animate-spin" />
            : <Save className="w-4 h-4" />
          }
          {isSaving
            ? (isAr ? 'جاري الحفظ...' : 'Sauvegarde...')
            : saved
              ? (isAr ? '✅ تم الحفظ بنجاح!' : '✅ Paramètres sauvegardés !')
              : (isAr ? 'حفظ الإعدادات' : 'Sauvegarder les paramètres')
          }
        </button>
      </div>
    </div>
  );
}
