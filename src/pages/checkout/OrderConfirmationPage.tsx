import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, MessageCircle, XCircle } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { buildWhatsAppUrl, formatAED } from '../../utils/constants';

export const OrderConfirmationPage: React.FC = () => {
  const { orderNumber } = useParams();
  const [params] = useSearchParams();
  const isQuote = params.get('type') === 'quote';
  const [order, setOrder] = useState<any>(null);

  useEffect(() => {
    if (!isQuote && orderNumber) {
      apiRequest(`/api/orders/track/${orderNumber}`).then(setOrder).catch(() => {});
    }
  }, [orderNumber, isQuote]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6">
      <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
      <h1 className="text-3xl font-bold text-neutral-950">
        {isQuote ? 'Quotation Request Confirmed' : 'Order Confirmed'}
      </h1>
      <p className="text-sm text-neutral-600">
        Reference Number: <strong className="text-neutral-950">{orderNumber}</strong>
      </p>

      {order && (
        <div className="text-start border border-neutral-200 rounded-2xl p-6 bg-neutral-50 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-500">Status</span>
            <span className="font-semibold capitalize">{order.status.replace(/_/g, ' ')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Payment Status</span>
            <span className="font-semibold uppercase">{order.payment_status}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Total Paid / Due</span>
            <span className="font-bold text-neutral-950">{formatAED(order.grand_total)}</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3 pt-2">
        {!isQuote && (
          <Link
            to={`/shop/track-order?order=${orderNumber}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800"
          >
            <FileText className="w-4 h-4" /> Track Order & Production
          </Link>
        )}
        <a
          href={buildWhatsAppUrl({ orderNumber })}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-emerald-600 text-emerald-700 text-sm font-semibold hover:bg-emerald-50"
        >
          <MessageCircle className="w-4 h-4" /> WhatsApp Support
        </a>
      </div>
    </div>
  );
};

export const PaymentResultPage: React.FC = () => {
  const [params] = useSearchParams();
  const status = params.get('status') || 'failed';
  const order = params.get('order') || '';

  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
      {status === 'paid' ? (
        <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
      ) : (
        <XCircle className="w-14 h-14 text-red-600 mx-auto" />
      )}
      <h1 className="text-2xl font-bold text-neutral-950">
        {status === 'paid' ? 'Payment Successful' : 'Payment Was Not Completed'}
      </h1>
      <p className="text-sm text-neutral-600">
        {status === 'paid'
          ? `Payment for order ${order} has been confirmed.`
          : `Payment for order ${order} failed or was cancelled. Your order has not entered production.`}
      </p>
      <div className="flex justify-center gap-3">
        <Link to="/shop/track-order" className="px-5 py-2.5 rounded-full bg-neutral-950 text-white text-xs font-semibold">
          Check Order Status
        </Link>
        <Link to="/shop/products" className="px-5 py-2.5 rounded-full border border-neutral-300 text-xs font-semibold">
          Back to Store
        </Link>
      </div>
    </div>
  );
};
