import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'ar';

const TRANSLATIONS: Record<Lang, Record<string, string>> = {
  en: {
    brandTagline: 'UAE Commercial Printing & Corporate Merchandise',
    mainWebsite: 'EVA Main Website',
    shopHome: 'Shop',
    allProducts: 'All Products',
    categories: 'Categories',
    customDesigner: 'Custom Designer',
    requestQuote: 'Bulk Quote',
    trackOrder: 'Track Order',
    about: 'About EVA',
    contact: 'Contact',
    account: 'Account',
    admin: 'Admin',
    cart: 'Cart',
    searchPlaceholder: 'Search pens, mugs, notebooks, corporate gifts...',
    heroTitle: 'Custom Printed Corporate Merchandise, Crafted in the UAE.',
    heroSubtitle:
      'From branded executive pens and ceramic mugs to luxury corporate gift boxes and uniforms. Configure quantity pricing, upload artwork, and track production from our Ras Al Khaimah & Dubai studios.',
    browseCatalog: 'Explore Catalog',
    startDesigning: 'Open Custom Designer',
    requestBulkQuote: 'Request Corporate Quote',
    featuredProducts: 'Featured Customizable Products',
    shopByCategory: 'Shop by Category',
    customizeNow: 'Customize & Order',
    viewDetails: 'View Details',
    addToCart: 'Add to Cart',
    minQty: 'MOQ',
    units: 'units',
    leadTime: 'Production',
    days: 'business days',
    vatNote: 'Prices exclude 5% UAE VAT unless stated. Admin-configurable rates.',
    whatsappEnquiry: 'WhatsApp Enquiry',
    checkout: 'Proceed to Checkout',
    emptyCart: 'Your shopping cart is empty.',
    continueShopping: 'Continue Shopping',
  },
  ar: {
    brandTagline: 'الطباعة التجارية وهدايا الشركات في الإمارات',
    mainWebsite: 'موقع إيفا الرئيسي',
    shopHome: 'المتجر',
    allProducts: 'جميع المنتجات',
    categories: 'الفئات',
    customDesigner: 'مصمم المنتجات',
    requestQuote: 'طلب عرض سعر',
    trackOrder: 'تتبع الطلب',
    about: 'عن إيفا',
    contact: 'اتصل بنا',
    account: 'حسابي',
    admin: 'الإدارة',
    cart: 'السلة',
    searchPlaceholder: 'ابحث عن أقلام، أكواب، دفاتر، هدايا شركات...',
    heroTitle: 'منتجات وهدايا شركات مطبوعة باحترافية في الإمارات.',
    heroSubtitle:
      'من الأقلام التنفيذية والأكواب المطبوعة إلى صناديق الهدايا الفاخرة والزي الموحد. احسب أسعار الجملة، ارفع شعارك، وتابع مراحل الإنتاج من فروعنا في رأس الخيمة ودبي.',
    browseCatalog: 'تصفح المنتجات',
    startDesigning: 'افتح مصمم المنتجات',
    requestBulkQuote: 'طلب عرض سعر للشركات',
    featuredProducts: 'منتجات مميزة قابلة للتخصيص',
    shopByCategory: 'تصفح حسب الفئة',
    customizeNow: 'صمم واطلب الآن',
    viewDetails: 'عرض التفاصيل',
    addToCart: 'أضف إلى السلة',
    minQty: 'الحد الأدنى',
    units: 'قطعة',
    leadTime: 'مدة الإنتاج',
    days: 'أيام عمل',
    vatNote: 'الأسعار لا تشمل ضريبة القيمة المضافة 5% وقابلة للتحديث من الإدارة.',
    whatsappEnquiry: 'استفسار عبر واتساب',
    checkout: 'إتمام الطلب',
    emptyCart: 'سلة التسوق فارغة حالياً.',
    continueShopping: 'متابعة التسوق',
  },
};

interface LanguageContextValue {
  lang: Lang;
  isRtl: boolean;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (key: string) => string;
  localize: (en?: string | null, ar?: string | null) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('eva_lang');
    return saved === 'ar' ? 'ar' : 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('eva_lang', lang);
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'ar' : 'en'));
  const t = (key: string) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;
  const localize = (en?: string | null, ar?: string | null) =>
    lang === 'ar' ? ar || en || '' : en || ar || '';

  return (
    <LanguageContext.Provider value={{ lang, isRtl: lang === 'ar', setLang, toggleLang, t, localize }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
