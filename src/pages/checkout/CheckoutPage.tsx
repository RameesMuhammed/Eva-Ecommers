import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, Truck, Store } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { EVA_BUSINESS, UAE_EMIRATES, formatAED } from '../../utils/constants';

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const { cart, refreshCart } = useCart();
  const { user } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [companyName, setCompanyName] = useState(user?.company_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');

  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'branch_pickup'>('delivery');
  const [pickupBranch, setPickupBranch] = useState(EVA_BUSINESS.branches[0].name);
  const [shippingCode, setShippingCode] = useState('uae_standard');
  const [emirate, setEmirate] = useState('Dubai');
  const [area, setArea] = useState('');
  const [building, setBuilding] = useState('');
  const [landmark, setLandmark] = useState('');
  const [instructions, setInstructions] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'online' | 'bank_transfer' | 'cod' | 'quotation'>('online');
  const [paymentProvider, setPaymentProvider] = useState<'stripe' | 'telr' | 'paytabs'>('stripe');

  const [shippingMethods, setShippingMethods] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<any[]>('/api/shipping-methods').then(setShippingMethods).catch(() => {});
  }, []);

  useEffect(() => {
    refreshCart({ fulfillment: fulfillmentType, shippingCode, emirate });
  }, [fulfillmentType, shippingCode, emirate, refreshCart]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<any>('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          company_name: companyName || null,
          email,
          phone,
          fulfillment_type: fulfillmentType,
          pickup_branch: fulfillmentType === 'branch_pickup' ? pickupBranch : null,
          shipping_method_code: fulfillmentType === 'delivery' ? shippingCode : null,
          shipping_address:
            fulfillmentType === 'delivery'
              ? { emirate, area, building: building || null, landmark: landmark || null }
              : null,
          delivery_instructions: instructions || null,
          payment_method: paymentMethod,
          payment_provider: paymentMethod === 'online' ? paymentProvider : null,
        }),
      });

      await refreshCart();

      if (res.type === 'quotation') {
        navigate(`/shop/order-confirmation/${res.quote_number}?type=quote`);
        return;
      }

      if (res.payment?.checkout_url) {
        if (res.payment.checkout_url.startsWith('/')) {
          navigate(res.payment.checkout_url);
        } else {
          const url = new URL(res.payment.checkout_url);
          navigate(`${url.pathname}${url.search}`);
        }
        return;
      }

      navigate(`/shop/order-confirmation/${res.order_number}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Link to="/shop/products" className="text-sm font-semibold underline">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const { totals } = cart;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Checkout</h1>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
          <Lock className="w-3.5 h-3.5" /> Server-Verified Pricing & Payment
        </span>
      </div>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Customer Details */}
          <div className="border border-neutral-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-neutral-950">1. Customer & Company Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Full Name *</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Company Name (Optional)</label>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Email Address *</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">UAE Mobile Number *</label>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971 50 123 4567" className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
              </div>
            </div>
          </div>

          {/* Fulfillment */}
          <div className="border border-neutral-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-neutral-950">2. UAE Delivery or Branch Pickup</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('delivery')}
                className={`p-4 rounded-xl border text-start flex items-start gap-3 cursor-pointer ${
                  fulfillmentType === 'delivery' ? 'border-neutral-950 bg-neutral-50' : 'border-neutral-200'
                }`}
              >
                <Truck className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold">UAE Courier Delivery</div>
                  <div className="text-xs text-neutral-500">All 7 Emirates doorstep delivery</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('branch_pickup')}
                className={`p-4 rounded-xl border text-start flex items-start gap-3 cursor-pointer ${
                  fulfillmentType === 'branch_pickup' ? 'border-neutral-950 bg-neutral-50' : 'border-neutral-200'
                }`}
              >
                <Store className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold">EVA Branch Pickup (Free)</div>
                  <div className="text-xs text-neutral-500">Ras Al Khaimah or Dubai</div>
                </div>
              </button>
            </div>

            {fulfillmentType === 'delivery' ? (
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Emirate *</label>
                  <select value={emirate} onChange={(e) => setEmirate(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white">
                    {UAE_EMIRATES.map((em) => <option key={em} value={em}>{em}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Shipping Speed</label>
                  <select value={shippingCode} onChange={(e) => setShippingCode(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white">
                    {shippingMethods
                      .filter((m) => m.method_type === 'delivery')
                      .map((m) => (
                        <option key={m.code} value={m.code}>{m.name} ({m.estimated_days})</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Area / District *</label>
                  <input required value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Al Karama, Business Bay, Al Nakheel" className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Building / Office / Villa</label>
                  <input value={building} onChange={(e) => setBuilding(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Landmark & Delivery Instructions</label>
                  <input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Nearest landmark, reception hours, etc." className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
                </div>
              </div>
            ) : (
              <div className="pt-2">
                <label className="block text-xs font-medium text-neutral-600 mb-1">Select Verified EVA Branch</label>
                <select value={pickupBranch} onChange={(e) => setPickupBranch(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white">
                  {EVA_BUSINESS.branches.map((b) => (
                    <option key={b.id} value={b.name}>{b.name} — {b.address}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Order / Artwork Notes</label>
              <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded-xl" />
            </div>
          </div>

          {/* Payment Options */}
          <div className="border border-neutral-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-neutral-950">3. Payment Option</h2>
            <div className="space-y-2.5">
              {[
                { id: 'online', label: 'Online Card Payment (UAE Payment Gateway)', desc: 'Pay securely via Stripe, Telr, or PayTabs. Card details are never stored by EVA.' },
                { id: 'bank_transfer', label: 'Corporate Bank Transfer (UAE IBAN)', desc: 'Receive tax invoice & IBAN details. Production starts after payment confirmation.' },
                { id: 'cod', label: 'Cash on Delivery / Branch Payment', desc: 'Available for approved orders within UAE.' },
                { id: 'quotation', label: 'Convert Cart to Formal Quotation (No Payment Now)', desc: 'Send your configured cart to EVA sales team for formal corporate quotation.' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                    paymentMethod === opt.id ? 'border-neutral-950 bg-neutral-50' : 'border-neutral-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === opt.id}
                    onChange={() => setPaymentMethod(opt.id as any)}
                    className="mt-1 accent-neutral-950"
                  />
                  <div>
                    <div className="text-sm font-semibold text-neutral-950">{opt.label}</div>
                    <div className="text-xs text-neutral-500">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {paymentMethod === 'online' && (
              <div className="pt-2">
                <label className="block text-xs font-semibold text-neutral-600 mb-2">
                  Select UAE Payment Gateway Adapter
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['stripe', 'telr', 'paytabs'] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setPaymentProvider(prov)}
                      className={`py-2.5 rounded-xl border text-xs font-semibold uppercase cursor-pointer ${
                        paymentProvider === prov
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      {prov}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-5">
          <div className="border border-neutral-200 rounded-2xl p-6 bg-neutral-50 space-y-5 sticky top-24">
            <h2 className="font-bold text-lg text-neutral-950">Order Summary ({cart.item_count} items)</h2>
            <div className="divide-y divide-neutral-200 max-h-64 overflow-y-auto">
              {cart.items.map((item) => (
                <div key={item.id} className="py-3 flex justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-neutral-950">{item.product_name}</div>
                    <div className="text-neutral-500">
                      Qty: {item.quantity} · {item.selected_color || 'Standard'} · {item.printing_method || 'No Print'}
                    </div>
                  </div>
                  <div className="font-semibold shrink-0">{formatAED(item.pricing.line_total)}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm border-t border-neutral-200 pt-4">
              <div className="flex justify-between text-neutral-600">
                <span>Products</span><span>{formatAED(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>Printing & Prep</span><span>{formatAED(totals.printing_total)}</span>
              </div>
              {totals.packaging_total > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <span>Packaging</span><span>{formatAED(totals.packaging_total)}</span>
                </div>
              )}
              {totals.discount_total > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span><span>-{formatAED(totals.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Delivery ({fulfillmentType === 'branch_pickup' ? 'Pickup' : emirate})</span>
                <span>{totals.shipping_total === 0 ? 'FREE' : formatAED(totals.shipping_total)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>UAE VAT (5%)</span><span>{formatAED(totals.vat_total)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-neutral-950 pt-3 border-t border-neutral-200">
                <span>Total Payable</span><span>{formatAED(totals.grand_total)}</span>
              </div>
            </div>

            {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-neutral-950 text-white font-semibold text-sm hover:bg-neutral-800 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting
                ? 'Processing...'
                : paymentMethod === 'quotation'
                ? 'Submit as Formal Quotation'
                : paymentMethod === 'online'
                ? `Continue to ${paymentProvider.toUpperCase()} Payment`
                : 'Place Order'}
            </button>

            <div className="flex items-center gap-2 text-[11px] text-neutral-500">
              <ShieldCheck className="w-4 h-4 shrink-0 text-neutral-700" />
              <span>Payment status is strictly verified via server-side gateway webhooks.</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
