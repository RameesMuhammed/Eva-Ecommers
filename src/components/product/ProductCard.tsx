import React from 'react';
import { Link } from 'react-router-dom';
import { Palette, Clock, Package } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatAED } from '../../utils/constants';

export interface ProductSummary {
  id: number;
  sku: string;
  name: string;
  name_ar?: string;
  slug: string;
  category_name?: string;
  category_name_ar?: string;
  short_description?: string;
  short_description_ar?: string;
  base_price: number;
  price_on_request?: boolean;
  min_order_qty: number;
  production_lead_time_days: number;
  is_customizable: boolean;
  primary_image: string;
  available_colors?: { name: string; hex: string }[];
  pricing_tiers?: { min_qty: number; max_qty: number | null; unit_price: number }[];
}

export const ProductCard: React.FC<{ product: ProductSummary }> = ({ product }) => {
  const { localize, t } = useLanguage();
  const lowestTier =
    product.pricing_tiers && product.pricing_tiers.length > 0
      ? Math.min(...product.pricing_tiers.map((r) => r.unit_price))
      : product.base_price;

  return (
    <div className="group bg-white border border-neutral-200 rounded-2xl overflow-hidden flex flex-col hover:border-neutral-400 hover:shadow-md transition duration-200">
      <Link to={`/shop/product/${product.slug}`} className="relative aspect-square bg-neutral-50 overflow-hidden">
        <img
          src={product.primary_image}
          alt={localize(product.name, product.name_ar)}
          loading="lazy"
          className="w-full h-full object-contain p-4 group-hover:scale-105 transition duration-300"
        />
        {product.is_customizable && (
          <span className="absolute top-3 start-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border border-neutral-200 text-[11px] font-medium text-neutral-800">
            <Palette className="w-3 h-3" /> Customizable
          </span>
        )}
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="text-xs text-neutral-500 mb-1">
          {localize(product.category_name, product.category_name_ar)} · {product.sku}
        </div>
        <Link
          to={`/shop/product/${product.slug}`}
          className="font-semibold text-neutral-950 text-base leading-snug group-hover:underline line-clamp-2 mb-2"
        >
          {localize(product.name, product.name_ar)}
        </Link>
        <p className="text-xs text-neutral-500 line-clamp-2 mb-4 flex-1">
          {localize(product.short_description, product.short_description_ar)}
        </p>

        {product.available_colors && product.available_colors.length > 0 && (
          <div className="flex items-center gap-1.5 mb-4">
            {product.available_colors.slice(0, 5).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-4 h-4 rounded-full border border-neutral-300"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-neutral-500 border-t border-neutral-100 pt-3 mb-4">
          <span className="inline-flex items-center gap-1">
            <Package className="w-3.5 h-3.5" /> {t('minQty')}: {product.min_order_qty}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {product.production_lead_time_days} {t('days')}
          </span>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div>
            {product.price_on_request ? (
              <div className="text-sm font-semibold text-neutral-900">Request Quote</div>
            ) : (
              <>
                <div className="text-[11px] text-neutral-500">From</div>
                <div className="text-lg font-bold text-neutral-950">
                  {formatAED(lowestTier)} <span className="text-xs font-normal text-neutral-500">/ unit</span>
                </div>
              </>
            )}
          </div>
          <Link
            to={`/shop/product/${product.slug}`}
            className="px-3.5 py-2 rounded-xl bg-neutral-950 text-white text-xs font-semibold hover:bg-neutral-800 transition"
          >
            {t('customizeNow')}
          </Link>
        </div>
      </div>
    </div>
  );
};
