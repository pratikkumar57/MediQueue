import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppLang = 'en' | 'hi';
const STORAGE_KEY = 'mediqueue_lang_v1';

export type Labels = {
  tabHome: string;
  tabHospitals: string;
  tabTokens: string;
  tabProfile: string;
  myTokens: string;
  bookToken: string;
  prescriptionVault: string;
  prescriptionVaultSub: string;
  clearServed: string;
  clearAll: string;
  shareSlip: string;
  cancelToken: string;
  nextPatient: string;
  refresh: string;
  verifyUpi: string;
  reject: string;
  analyticsTitle: string;
  totalTokens: string;
  served: string;
  pendingUpi: string;
  avgWait: string;
  languageLabel: string;
  switchToHindi: string;
  switchToEnglish: string;
  aboutTitle: string;
};

const LABELS: Record<AppLang, Labels> = {
  en: {
    tabHome: 'Home',
    tabHospitals: 'Hospitals',
    tabTokens: 'My Tokens',
    tabProfile: 'Profile',
    myTokens: 'My Tokens',
    bookToken: 'Book Token',
    prescriptionVault: 'AI Prescription Scanner & Vault',
    prescriptionVaultSub: 'Scan notes, edit medicine drafts, and save to digital vault.',
    clearServed: 'Clear Served',
    clearAll: 'Clear All',
    shareSlip: 'Share Slip',
    cancelToken: 'Cancel Token',
    nextPatient: 'Next Patient',
    refresh: 'Refresh',
    verifyUpi: 'Verify UPI',
    reject: 'Reject',
    analyticsTitle: "Today's Hospital Analytics",
    totalTokens: 'Total Tokens',
    served: 'Served',
    pendingUpi: 'Pending UPI',
    avgWait: 'Avg Wait',
    languageLabel: 'Language: English',
    switchToHindi: 'Switch to Hindi',
    switchToEnglish: 'Switch to English',
    aboutTitle: 'About MediQueue',
  },
  hi: {
    tabHome: '\u0939\u094b\u092e',
    tabHospitals: 'हॉस्पिटल',
    tabTokens: 'मेरे टोकन',
    tabProfile: 'प्रोफाइल',
    myTokens: 'मेरे टोकन',
    bookToken: 'टोकन बुक करें',
    prescriptionVault: 'प्रिस्क्रिप्शन स्कैनर और वॉल्ट',
    prescriptionVaultSub: 'नोट्स स्कैन करें, ड्राफ्ट बदलें और वॉल्ट में सेव करें।',
    clearServed: 'पूर्ण हटाएं',
    clearAll: 'सभी हटाएं',
    shareSlip: 'स्लिप शेयर करें',
    cancelToken: 'टोकन रद्द करें',
    nextPatient: 'अगला मरीज',
    refresh: 'रिफ्रेश',
    verifyUpi: 'UPI सत्यापित करें',
    reject: 'अस्वीकार',
    analyticsTitle: 'आज का हॉस्पिटल एनालिटिक्स',
    totalTokens: 'कुल टोकन',
    served: 'पूर्ण',
    pendingUpi: 'पेंडिंग UPI',
    avgWait: 'औसत प्रतीक्षा',
    languageLabel: 'भाषा: हिंदी',
    switchToHindi: 'हिंदी में देखें',
    switchToEnglish: 'Switch to English',
    aboutTitle: 'MediQueue के बारे में',
  },
};

type LanguageContextValue = {
  lang: AppLang;
  isHydrated: boolean;
  setLang: (l: AppLang) => void;
  toggleLang: () => void;
  t: Labels;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  isHydrated: false,
  setLang: () => {},
  toggleLang: () => {},
  t: LABELS.en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>('en');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'hi') setLangState(saved);
      })
      .finally(() => setIsHydrated(true))
      .catch(() => {});
  }, []);

  const setLang = (next: AppLang) => {
    setLangState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const toggleLang = () => setLang(lang === 'en' ? 'hi' : 'en');

  return (
    <LanguageContext.Provider value={{ lang, isHydrated, setLang, toggleLang, t: LABELS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
