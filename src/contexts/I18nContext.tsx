import React, { createContext, useContext, useState, useMemo } from 'react';
import { Language } from '../types';
import arTranslations from '../i18n/ar.json';
import frTranslations from '../i18n/fr.json';

interface I18nContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  isAr: boolean;
  t: (key: string, fallback?: string) => string;
}

const translations: Record<Language, Record<string, unknown>> = {
  ar: arTranslations as Record<string, unknown>,
  fr: frTranslations as Record<string, unknown>,
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  defaultLanguage = 'ar',
}: {
  children: React.ReactNode;
  defaultLanguage?: Language;
}) {
  const [language, setLanguage] = useState<Language>(defaultLanguage);

  const t = useMemo(() => {
    return (path: string, fallback?: string): string => {
      const keys = path.split('.');
      let current: unknown = translations[language];

      for (const k of keys) {
        if (current && typeof current === 'object' && k in (current as Record<string, unknown>)) {
          current = (current as Record<string, unknown>)[k];
        } else {
          return fallback || path;
        }
      }

      return typeof current === 'string' ? current : fallback || path;
    };
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      isAr: language === 'ar',
      t,
    }),
    [language, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within an I18nProvider');
  }
  return ctx;
}
