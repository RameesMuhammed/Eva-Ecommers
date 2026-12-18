import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CreditCard, ShieldCheck, XCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { formatAED } from '../../utils/constants';

export const PaymentSandboxPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const provider = params.get('provider') || 'stripe';
  const ref = params.get('ref') || '';
  const orderNumber = params.get('order') || '';
  const amount = Number(params.get('amount') || 0);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const triggerSandboxWebhook = async (outcome: 'paid' | 'failed') => {
    setProcessing(true);
    setError('');
    try {
      await apiRequest('/api/payments/sandbox/complete', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          provider_reference: ref,
          outcome,
        }),
      });
      if (outcome === 'paid') {
        navigate(`/shop/order-confirmation/${orderNumber}`);
      } else {
        navigate(`/shop/payment-result?order=${orderNumber}&status=failed`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <div className="border border-neutral-200 rounded-3xl p-8 bg-white shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase">
            {provider} Sandbox Gateway
          </span>
          <CreditCard className="w-5 h-5 text-neutral-500" />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-neutral-950">Authorize Test Payment</h1>
          <p className="text-xs text-neutral-500 mt-1">
            Order <strong>{orderNumber}</strong> · Ref: <code>{ref}</code>
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex justify-between items-center">
          <span className="text-sm text-neutral-600">Amount Due (incl. 5% UAE VAT)</span>
          <span className="text-xl font-bold text-neutral-950">{formatAED(amount)}</span>
        </div>

        <div className="text-xs text-neutral-600 flex gap-2 bg-neutral-50 p-3 rounded-xl">
          <ShieldCheck className="w-4 h-4 shrink-0 text-neutral-800 mt-0.5" />
          <span>
            Clicking below dispatches a signed HMAC webhook callback to the backend to verify and update payment status server-side. Disabled automatically when <code>PAYMENT_MODE=production</code>.
          </span>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 text-xs text-red-800">{error}</div>}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => triggerSandboxWebhook('paid')}
            className="inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" /> Authorize & Pay
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => triggerSandboxWebhook('failed')}
            className="inline-flex items-center justify-center gap-2 py-3.5 rounded-xl border border-red-300 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
          >
            <XCircle className="w-4 h-4" /> Simulate Failure
          </button>
        </div>
      </div>
    </div>
  );
};
