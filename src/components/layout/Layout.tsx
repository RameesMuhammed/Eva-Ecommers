import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Globe,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  ShieldCheck,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { EVA_BUSINESS, buildWhatsAppUrl } from '../../utils/constants';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, toggleLang, t } = useLanguage();
  const { user, isAdmin } = useAuth();
  const { cart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setMobileOpen(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      {/* Top EVA Identity Strip */}
      <div className="bg-neutral-950 text-neutral-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 truncate">
            <a
              href={EVA_BUSINESS.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-white hover:text-neutral-300 font-medium"
            >
              {t('mainWebsite')} <ExternalLink className="w-3 h-3" />
            </a>
            <span className="hidden md:inline text-neutral-400">
              Ras Al Khaimah & Dubai, UAE · {EVA_BUSINESS.whatsappDisplay} · {EVA_BUSINESS.email}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/shop/track-order" className="hover:text-white transition">
              {t('trackOrder')}
            </Link>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 text-white hover:text-neutral-300 font-medium cursor-pointer"
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link to="/shop" className="flex items-center gap-3 shrink-0 group">
            <div className="w-9 h-9 rounded-lg bg-neutral-950 text-white flex items-center justify-center font-bold tracking-tight text-sm group-hover:bg-neutral-800 transition">
              EVA
            </div>
            <div className="leading-tight">
              <div className="font-bold tracking-tight text-neutral-950 text-base">EVA SIGNAGE</div>
              <div className="text-[11px] text-neutral-500 uppercase tracking-wider">Online Store · UAE</div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-neutral-700">
            <Link to="/shop/products" className="hover:text-neutral-950 transition">
              {t('allProducts')}
            </Link>
            <Link to="/shop/categories" className="hover:text-neutral-950 transition">
              {t('categories')}
            </Link>
            <Link to="/shop/customize/1" className="hover:text-neutral-950 transition">
              {t('customDesigner')}
            </Link>
            <Link to="/shop/request-quote" className="hover:text-neutral-950 transition">
              {t('requestQuote')}
            </Link>
            <Link to="/shop/about" className="hover:text-neutral-950 transition">
              {t('about')}
            </Link>
            <Link to="/shop/contact" className="hover:text-neutral-950 transition">
              {t('contact')}
            </Link>
          </nav>

          {/* Search & Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-neutral-400 absolute start-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-52 xl:w-64 ps-9 pe-3 py-1.5 text-sm bg-neutral-100 border border-transparent focus:border-neutral-300 focus:bg-white rounded-full outline-none transition"
              />
            </form>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {t('admin')}
              </Link>
            )}

            <Link
              to={user ? '/shop/account' : '/shop/login'}
              className="p-2 rounded-full hover:bg-neutral-100 text-neutral-700 transition inline-flex items-center gap-1.5"
              title={t('account')}
            >
              <User className="w-5 h-5" />
              <span className="hidden xl:inline text-sm font-medium">
                {user ? user.full_name.split(' ')[0] : t('account')}
              </span>
            </Link>

            <Link
              to="/shop/cart"
              className="relative p-2 rounded-full hover:bg-neutral-100 text-neutral-900 transition"
              aria-label={t('cart')}
            >
              <ShoppingBag className="w-5 h-5" />
              {cart && cart.item_count > 0 && (
                <span className="absolute -top-0.5 -end-0.5 min-w-5 h-5 px-1 rounded-full bg-neutral-950 text-white text-[11px] font-bold flex items-center justify-center">
                  {cart.item_count}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-neutral-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-neutral-200 bg-white px-4 py-4 space-y-3">
            <form onSubmit={handleSearch} className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute start-3 top-2.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full ps-9 pe-3 py-2 text-sm bg-neutral-100 rounded-lg outline-none"
              />
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link to="/shop" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('shopHome')}</Link>
              <Link to="/shop/products" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('allProducts')}</Link>
              <Link to="/shop/categories" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('categories')}</Link>
              <Link to="/shop/customize/1" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('customDesigner')}</Link>
              <Link to="/shop/request-quote" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('requestQuote')}</Link>
              <Link to="/shop/track-order" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('trackOrder')}</Link>
              <Link to="/shop/about" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('about')}</Link>
              <Link to="/shop/contact" onClick={() => setMobileOpen(false)} className="p-2 rounded hover:bg-neutral-50">{t('contact')}</Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="p-2 rounded bg-neutral-900 text-white text-center col-span-2">
                  Admin Dashboard
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-neutral-950 text-neutral-300 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded bg-white text-neutral-950 flex items-center justify-center font-bold text-xs">
                EVA
              </div>
              <span className="font-bold text-white tracking-tight">EVA SIGNAGE</span>
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed mb-4">
              Established UAE commercial printing, signage, corporate gifting, and custom merchandise production across Ras Al Khaimah & Dubai.
            </p>
            <div className="text-xs text-neutral-400 space-y-1">
              <div>Email: {EVA_BUSINESS.email}</div>
              <div>WhatsApp: {EVA_BUSINESS.whatsappDisplay}</div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Shop</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li><Link to="/shop/products" className="hover:text-white transition">All Products</Link></li>
              <li><Link to="/shop/categories" className="hover:text-white transition">Product Categories</Link></li>
              <li><Link to="/shop/customize/1" className="hover:text-white transition">Custom Product Designer</Link></li>
              <li><Link to="/shop/upload-artwork" className="hover:text-white transition">Upload Artwork</Link></li>
              <li><Link to="/shop/request-quote" className="hover:text-white transition">Bulk Order / Request Quote</Link></li>
              <li><Link to="/shop/track-order" className="hover:text-white transition">Track My Order</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Policies & Support</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li><Link to="/shop/about" className="hover:text-white transition">About EVA Signage</Link></li>
              <li><Link to="/shop/contact" className="hover:text-white transition">Contact & Branches</Link></li>
              <li><Link to="/shop/faq" className="hover:text-white transition">FAQ</Link></li>
              <li><Link to="/shop/shipping-policy" className="hover:text-white transition">Shipping & Delivery Policy</Link></li>
              <li><Link to="/shop/return-policy" className="hover:text-white transition">Return & Refund Policy</Link></li>
              <li><Link to="/shop/privacy-policy" className="hover:text-white transition">Privacy Policy</Link></li>
              <li><Link to="/shop/terms" className="hover:text-white transition">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">UAE Branches</h3>
            <ul className="space-y-3 text-xs text-neutral-400">
              {EVA_BUSINESS.branches.map((b) => (
                <li key={b.id}>
                  <div className="text-neutral-200 font-medium">{b.name}</div>
                  <div>{b.address}</div>
                  <div className="text-neutral-500">{b.landline}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between text-xs text-neutral-500 gap-2">
            <span>© {new Date().getFullYear()} EVA Signage / EVA Advertising & Printing UAE. All rights reserved.</span>
            <span>Currency: AED · 5% UAE VAT Applicable</span>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Support Button */}
      <a
        href={buildWhatsAppUrl({})}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 end-5 z-50 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 text-white shadow-lg hover:bg-emerald-700 transition font-medium text-sm"
        aria-label="WhatsApp EVA Signage"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">WhatsApp EVA</span>
      </a>
    </div>
  );
};
