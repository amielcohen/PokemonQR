import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';

import en from './locales/en.json';
import he from './locales/he.json';

export type Language = 'en' | 'he';
export const LANGUAGES: Language[] = ['en', 'he'];
const STORAGE_KEY = 'language';
const RELOAD_GUARD_KEY = 'rtlReloadFor';

// Expo Go does not keep a forced direction across reloads, so reloading there loops forever.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const DEFAULT_LANGUAGE: Language = 'en';

const isRtl = (lang: Language) => lang === 'he';

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, he: { translation: he } },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/**
 * Makes native layout direction match the language. Returns true if a reload was started.
 * Never reloads in Expo Go, and never reloads twice in a row for the same language, so a
 * direction that does not stick can't cause a reload loop.
 */
async function applyDirection(lang: Language): Promise<boolean> {
  const rtl = isRtl(lang);
  if (Platform.OS === 'web') return false;
  if (I18nManager.isRTL === rtl) {
    await AsyncStorage.removeItem(RELOAD_GUARD_KEY);
    return false;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  // In Expo Go the new direction applies only after closing and reopening the app.
  if (isExpoGo) return false;
  if ((await AsyncStorage.getItem(RELOAD_GUARD_KEY)) === lang) return false;
  await AsyncStorage.setItem(RELOAD_GUARD_KEY, lang);
  try {
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}

/** Call once at startup, before rendering screens. */
export async function loadLanguage(): Promise<Language> {
  const stored = (await AsyncStorage.getItem(STORAGE_KEY)) as Language | null;
  const lang = stored && LANGUAGES.includes(stored) ? stored : DEFAULT_LANGUAGE;
  await i18n.changeLanguage(lang);
  await applyDirection(lang);
  return lang;
}

/** Language is a per-user choice; the server copy is saved by the caller (profiles.language). */
export async function setLanguage(lang: Language): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, lang);
  await i18n.changeLanguage(lang);
  await applyDirection(lang);
}

export const currentLanguage = () => (i18n.language as Language) ?? DEFAULT_LANGUAGE;

export default i18n;
