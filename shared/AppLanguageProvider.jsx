import { createContext, useContext, useEffect, useState } from 'react';
import { resolveAppLanguage } from './appLanguage.js';
import spanish from './locales/es.js';

const STORAGE_KEY = 'heysolvely.appLanguage';
const AppLanguageContext = createContext(null);

function readBrowserLanguage() {
  return resolveAppLanguage(localStorage.getItem(STORAGE_KEY), navigator.languages);
}

export function AppLanguageProvider({ children }) {
  const [language, setLanguage] = useState(readBrowserLanguage);
  const settings = window.app?.settings;
  const overlayIpc = window.electron?.ipcRenderer;

  useEffect(() => {
    let active = true;
    let version = 0;
    const getLanguage = settings?.getAppLanguage
      ?? (overlayIpc ? () => overlayIpc.invoke('settings:get-app-language') : null);
    const applyLanguage = (next) => {
      if (!active || !next) return;
      version += 1;
      localStorage.setItem(STORAGE_KEY, next.preference);
      setLanguage(next);
    };
    const refresh = async () => {
      const requestVersion = version;
      try {
        const next = getLanguage ? await getLanguage() : readBrowserLanguage();
        if (requestVersion === version) applyLanguage(next);
      } catch (error) {
        console.warn('Could not read app language:', error);
      }
    };
    const unsubscribe = settings?.onAppLanguageChanged?.(applyLanguage)
      ?? overlayIpc?.on('settings:app-language-changed', applyLanguage);
    const onStorage = (event) => {
      if (!getLanguage && event.key === STORAGE_KEY) void refresh();
    };
    void refresh();
    window.addEventListener('languagechange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      unsubscribe?.();
      window.removeEventListener('languagechange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [settings, overlayIpc]);

  useEffect(() => {
    document.documentElement.lang = language.locale;
  }, [language.locale]);

  const selectLanguage = async (preference) => {
    if (settings?.setAppLanguage) {
      const saved = await settings.setAppLanguage(preference);
      if (!saved) throw new Error('Could not save the app language.');
      return;
    }
    const next = resolveAppLanguage(preference, navigator.languages);
    localStorage.setItem(STORAGE_KEY, next.preference);
    setLanguage(next);
  };
  const t = (text, values = {}) => {
    const translated = language.locale === 'es' && Object.hasOwn(spanish, text) ? spanish[text] : text;
    return translated.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
  };

  return (
    <AppLanguageContext.Provider value={{ ...language, selectLanguage, t }}>
      {children}
    </AppLanguageContext.Provider>
  );
}

export function useAppLanguage() {
  return useContext(AppLanguageContext);
}
