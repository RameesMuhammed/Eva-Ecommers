import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileUp,
  Layers,
  Palette,
  ShieldCheck,
  Truck,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import { ProductCard, ProductSummary } from '../../components/product/ProductCard';

interface CategoryItem {
  id: number;
  name: string;
  name_ar?: string;
  slug: string;
  description?: string;
  description_ar?: string;
  image_url?: string;
  product_count: number;
}

export const HomePage: React.FC = () => {
  const { t, localize } = useLanguage();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [featured, setFeatured] = useState<ProductSummary[]>([]);

  useEffect(() => {
    apiRequest<CategoryItem[]>('/api/categories').then(setCategories).catch(() => {});
    apiRequest<{ items: ProductSummary[] }>('/api/products?featured=true&page_size=8')
      .then((res) => setFeatured(res.items))
      .catch(() => {});
  }, []);

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="bg-neutral-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-neutral-200">
              <span>EVA Signage UAE</span>
              <span className="text-neutral-500">·</span>
              <span>Ras Al Khaimah & Dubai</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              {t('heroTitle')}
            </h1>
            <p className="text-base sm:text-lg text-neutral-300 max-w-2xl leading-relaxed">
              {t('heroSubtitle')}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/shop/products"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-neutral-950 font-semibold text-sm hover:bg-neutral-200 transition"
              >
                {t('browseCatalog')} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/shop/customize/1"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/10 border border-white/20 text-white font-semibold text-sm hover:bg-white/15 transition"
              >
                <Palette className="w-4 h-4" /> {t('startDesigning')}
              </Link>
              <Link
                to="/shop/request-quote"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-neutral-700 text-neutral-200 font-semibold text-sm hover:border-neutral-400 transition"
              >
                {t('requestBulkQuote')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-2">
              <Palette className="w-6 h-6 text-white" />
              <div className="font-semibold text-sm">Interactive Product Designer</div>
              <p className="text-xs text-neutral-400">
                Upload SVG, PDF, PNG or JPG logos, position artwork, and preview before ordering.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-2">
              <Layers className="w-6 h-6 text-white" />
              <div className="font-semibold text-sm">Smart Quantity Pricing</div>
              <p className="text-xs text-neutral-400">
                Automatic bulk tiers in AED with transparent printing, packaging & 5% UAE VAT.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-2">
              <ShieldCheck className="w-6 h-6 text-white" />
              <div className="font-semibold text-sm">Pre-Press Artwork Approval</div>
              <p className="text-xs text-neutral-400">
                Every custom print job undergoes EVA pre-press verification before manufacturing.
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-2">
              <Truck className="w-6 h-6 text-white" />
              <div className="font-semibold text-sm">All 7 UAE Emirates</div>
              <p className="text-xs text-neutral-400">
                Courier delivery across the UAE or pickup from Ras Al Khaimah & Dubai branches.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
              {t('shopByCategory')}
            </h2>
            <p className="text-sm text-neutral-500 mt-1">
              Commercial printing, promotional merchandise & executive corporate gifts.
            </p>
          </div>
          <Link to="/shop/categories" className="text-sm font-semibold text-neutral-900 hover:underline">
            View all →
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop/category/${cat.slug}`}
              className="group bg-neutral-50 border border-neutral-200 rounded-2xl p-5 hover:bg-white hover:border-neutral-400 hover:shadow-sm transition flex flex-col"
            >
              <div className="aspect-[4/3] mb-4 flex items-center justify-center">
                <img
                  src={cat.image_url || '/images/products/mug.svg'}
                  alt={localize(cat.name, cat.name_ar)}
                  loading="lazy"
                  className="max-h-32 object-contain group-hover:scale-105 transition"
                />
              </div>
              <div className="font-semibold text-neutral-950 text-sm sm:text-base">
                {localize(cat.name, cat.name_ar)}
              </div>
              <div className="text-xs text-neutral-500 mt-1">
                {cat.product_count} {cat.product_count === 1 ? 'product' : 'products'}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="bg-neutral-50 border-y border-neutral-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                {t('featuredProducts')}
              </h2>
              <p className="text-xs text-neutral-500 mt-1">{t('vatNote')}</p>
            </div>
            <Link to="/shop/products" className="text-sm font-semibold text-neutral-900 hover:underline">
              {t('allProducts')} →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* Corporate Bulk CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="bg-neutral-950 text-white rounded-3xl p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-neutral-400 font-semibold">
              <Building2 className="w-4 h-4" /> Corporate & Event Procurement
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Ordering 500+ units or custom exhibition kits?
            </h2>
            <p className="text-sm sm:text-base text-neutral-300">
              Submit your specifications and artwork to receive a formal AED quotation with corporate pricing, sample proofing, and UAE delivery scheduling.
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-neutral-300">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Dedicated Account Manager</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Tax Invoices (UAE VAT)</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Pre-Press Proof Approval</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/shop/request-quote"
              className="px-6 py-3.5 rounded-full bg-white text-neutral-950 font-semibold text-sm hover:bg-neutral-200 transition"
            >
              Request Bulk Quotation
            </Link>
            <Link
              to="/shop/upload-artwork"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-neutral-700 text-white font-semibold text-sm hover:border-neutral-400 transition"
            >
              <FileUp className="w-4 h-4" /> Upload Artwork
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
