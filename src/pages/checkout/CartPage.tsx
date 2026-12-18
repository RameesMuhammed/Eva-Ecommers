import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatAED } from '../../utils/constants';

export const CartPage: React.FC = () => {
  const { cart, updateItemQuantity, removeItem, applyCoupon } = useCart();
  const { localize, t } = useLanguage();
  const [couponInput, setCouponInput] = useState('');
  const [error, setError] = useState('');

  const handleQty = async (id: number, qty: number) => {
    setError('');
    try {
      await updateItemQuantity(id, qty);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    await applyCoupon(couponInput.trim() || null);
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <ShoppingBag className="w-12 h-12 mx-auto text-neutral-300" />
        <h1 className="text-2xl font-bold text-neutral-950">{t('emptyCart')}</h1>
        <p className="text-sm text-neutral-500">
          Browse our UAE custom printing catalog or open the interactive product designer to create your first branded item.
        </p>
        <Link
          to="/shop/products"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800"
        >
          {t('continueShopping')}
        </Link>
      </div>
    );
  }

  const { totals } = cart;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-neutral-950 mb-8">Shopping Cart</h1>

      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>
      )}

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="border border-neutral-200 rounded-2xl p-5 flex flex-col sm:flex-row gap-5 bg-white"
            >
              <div className="w-28 h-28 rounded-xl bg-neutral-50 border border-neutral-200 shrink-0 flex items-center justify-center overflow-hidden p-2">
                <img
                  src={item.preview_image_url || item.product_image}
                  alt={item.product_name}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/shop/product/${item.product_slug}`}
                    className="font-semibold text-neutral-950 hover:underline"
                  >
                    {localize(item.product_name, item.product_name_ar)}
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="text-neutral-400 hover:text-red-600 p-1 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-neutral-500 flex flex-wrap gap-x-3 gap-y-1">
                  <span>SKU: {item.product_sku}</span>
                  {item.selected_color && <span>Color: {item.selected_color}</span>}
                  {item.selected_size && <span>Size: {item.selected_size}</span>}
                  {item.printing_method && <span>Print: {item.printing_method}</span>}
                  {item.artwork_filename && <span className="text-emerald-700 font-medium">Artwork: {item.artwork_filename}</span>}
                  {item.preview_image_url && <span className="text-neutral-900 font-medium">Custom Design Saved</span>}
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-neutral-500">Qty (MOQ {item.min_order_qty}):</label>
                    <input
                      type="number"
                      min={item.min_order_qty}
                      defaultValue={item.quantity}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== item.quantity) handleQty(item.id, val);
                      }}
                      className="w-24 px-2.5 py-1.5 text-sm font-semibold border border-neutral-300 rounded-lg"
                    />
                  </div>
                  <div className="text-end">
                    <div className="text-base font-bold text-neutral-950">{formatAED(item.pricing.line_total)}</div>
                    <div className="text-[11px] text-neutral-500">
                      {formatAED(item.pricing.effective_unit_price)} / unit (incl. print)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-4">
          <div className="border border-neutral-200 rounded-2xl p-6 space-y-5 sticky top-24 bg-neutral-50">
            <h2 className="font-bold text-lg text-neutral-950">Order Summary</h2>

            <form onSubmit={handleCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-neutral-400 absolute start-3 top-3" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. EVA10)"
                  className="w-full ps-8 pe-3 py-2 text-xs border border-neutral-200 rounded-xl bg-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                Apply
              </button>
            </form>
            {totals.coupon_error && <div className="text-xs text-red-600">{totals.coupon_error}</div>}
            {totals.coupon_code && (
              <div className="text-xs text-emerald-700 font-medium">
                Coupon {totals.coupon_code} applied!
              </div>
            )}

            <div className="space-y-2.5 text-sm border-t border-neutral-200 pt-4">
              <div className="flex justify-between text-neutral-600">
                <span>Products Subtotal</span>
                <span>{formatAED(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Printing & Setup</span>
                <span>{formatAED(totals.printing_total)}</span>
              </div>
              {totals.packaging_total > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <span>Packaging & Finishing</span>
                  <span>{formatAED(totals.packaging_total)}</span>
                </div>
              )}
              {totals.discount_total > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount</span>
                  <span>-{formatAED(totals.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Estimated UAE Delivery</span>
                <span>{totals.shipping_total === 0 ? 'FREE' : formatAED(totals.shipping_total)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>UAE VAT (5%)</span>
                <span>{formatAED(totals.vat_total)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-neutral-950 pt-3 border-t border-neutral-200">
                <span>Grand Total</span>
                <span>{formatAED(totals.grand_total)}</span>
              </div>
            </div>

            <Link
              to="/shop/checkout"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-neutral-950 text-white font-semibold text-sm hover:bg-neutral-800 transition"
            >
              {t('checkout')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
