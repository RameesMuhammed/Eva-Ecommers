import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Printer, Search, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { formatAED } from '../../utils/constants';

const STAGES = [
  'order_received',
  'payment_pending',
  'artwork_review',
  'customer_artwork_approval',
  'production_queue',
  'printing',
  'quality_control',
  'packaging',
  'ready_for_dispatch',
  'shipped',
  'delivered',
  'completed',
];

export const TrackOrderPage: React.FC = () => {
  const [params] = useSearchParams();
  const [orderNum, setOrderNum] = useState(params.get('order') || '');
  const [order, setOrder] = useState<any>(null);
  const [invoice, setInvoice] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lookup = async (num: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setError('');
    setInvoice(null);
    try {
      const data = await apiRequest(`/api/orders/track/${encodeURIComponent(num.trim())}`);
      setOrder(data);
    } catch (err: any) {
      setOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = params.get('order');
    if (initial) lookup(initial);
  }, [params]);

  const handleApproveArtwork = async () => {
    if (!order) return;
    await apiRequest(`/api/orders/${order.order_number}/approve-artwork`, { method: 'POST' });
    lookup(order.order_number);
  };

  const handleLoadInvoice = async () => {
    if (!order) return;
    const inv = await apiRequest(`/api/orders/${order.order_number}/invoice`);
    setInvoice(inv);
  };

  const currentIdx = order ? STAGES.indexOf(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Track My Order & Production</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Enter your EVA Signage order number to view live artwork approval, production stage, and delivery updates.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(orderNum);
        }}
        className="flex gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute start-3.5 top-3.5" />
          <input
            value={orderNum}
            onChange={(e) => setOrderNum(e.target.value)}
            placeholder="e.g. EVA-20261218-AB12CD"
            className="w-full ps-10 pe-4 py-3 text-sm border border-neutral-300 rounded-xl"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 cursor-pointer"
        >
          {loading ? 'Searching...' : 'Track Order'}
        </button>
      </form>

      {error && <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>}

      {order && (
        <div className="space-y-6">
          <div className="border border-neutral-200 rounded-2xl p-6 bg-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 pb-4">
              <div>
                <div className="text-xs text-neutral-500">Order Number</div>
                <div className="text-xl font-bold text-neutral-950">{order.order_number}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full bg-neutral-950 text-white text-xs font-semibold capitalize">
                  {order.status.replace(/_/g, ' ')}
                </span>
                <span className="px-3 py-1 rounded-full bg-neutral-100 text-neutral-800 text-xs font-semibold uppercase">
                  Payment: {order.payment_status}
                </span>
                <button
                  type="button"
                  onClick={handleLoadInvoice}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-neutral-300 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> View UAE VAT Invoice
                </button>
              </div>
            </div>

            {/* Artwork Approval Gate */}
            {!order.artwork_approved && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-xs text-amber-950">
                  <strong>Action Required – Artwork Approval:</strong> Please confirm that your uploaded artwork & layout are approved so EVA Signage can proceed to manufacturing.
                </div>
                <button
                  type="button"
                  onClick={handleApproveArtwork}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Approve Artwork for Production
                </button>
              </div>
            )}

            {/* Production Progress Bar */}
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">
                Production & Fulfillment Pipeline
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STAGES.map((st, idx) => {
                  const done = currentIdx >= idx;
                  return (
                    <div
                      key={st}
                      className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                        done
                          ? 'bg-neutral-950 text-white border-neutral-950'
                          : 'bg-neutral-50 text-neutral-400 border-neutral-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="capitalize truncate">{st.replace(/_/g, ' ')}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Items */}
            <div className="pt-4 border-t border-neutral-100 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Order Items</div>
              {order.items.map((item: any) => (
                <div key={item.id} className="flex justify-between text-sm py-1.5 border-b border-neutral-100 last:border-0">
                  <div>
                    <div className="font-medium text-neutral-950">{item.product_name}</div>
                    <div className="text-xs text-neutral-500">
                      Qty: {item.quantity} · SKU: {item.product_sku}
                    </div>
                  </div>
                  <div className="font-semibold">{formatAED(item.line_total)}</div>
                </div>
              ))}
              <div className="flex justify-between font-bold text-base pt-2">
                <span>Grand Total (incl. 5% VAT)</span>
                <span>{formatAED(order.grand_total)}</span>
              </div>
            </div>
          </div>

          {/* Printable Tax Invoice */}
          {invoice && (
            <div className="border border-neutral-300 rounded-2xl p-6 bg-white space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-bold">{invoice.seller.name}</h2>
                  <p className="text-xs text-neutral-500">{invoice.seller.address}</p>
                  <p className="text-xs text-neutral-500">{invoice.seller.email} · {invoice.seller.phone}</p>
                </div>
                <div className="text-end">
                  <div className="text-xs uppercase text-neutral-500">Tax Invoice</div>
                  <div className="font-bold">{invoice.invoice_number}</div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="mt-2 px-3 py-1 rounded bg-neutral-950 text-white text-xs cursor-pointer"
                  >
                    Print Invoice
                  </button>
                </div>
              </div>
              <div className="text-xs border-t border-neutral-200 pt-3 flex justify-between">
                <span>Billed To: <strong>{invoice.buyer.name}</strong> {invoice.buyer.company ? `(${invoice.buyer.company})` : ''}</span>
                <span>VAT (5%): <strong>{formatAED(invoice.vat_total)}</strong> · Total: <strong>{formatAED(invoice.grand_total)}</strong></span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
