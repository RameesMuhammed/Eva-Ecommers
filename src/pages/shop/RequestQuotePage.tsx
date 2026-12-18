import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileUp, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UAE_EMIRATES, buildWhatsAppUrl } from '../../utils/constants';

export const RequestQuotePage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emirate, setEmirate] = useState('Dubai');
  const [notes, setNotes] = useState('');
  const [artworkFile, setArtworkFile] = useState<any>(null);
  const [items, setItems] = useState([
    { product_id: '', product_name: 'Custom Printed Ceramic Mug (330ml)', quantity: 250, printing_method: 'sublimation' },
  ]);
  const [submittedQuote, setSubmittedQuote] = useState<any>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/api/products?page_size=50')
      .then((res) => setProducts(res.items))
      .catch(() => {});
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest('/api/artwork/upload', { method: 'POST', body: fd });
      setArtworkFile(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest('/api/quotes', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          company_name: companyName || null,
          email,
          phone,
          emirate,
          customer_notes: notes || null,
          items: items.map((it) => ({
            product_id: it.product_id ? Number(it.product_id) : null,
            product_name: it.product_name,
            quantity: Number(it.quantity),
            printing_method: it.printing_method,
            artwork_file_id: artworkFile?.id || null,
          })),
        }),
      });
      setSubmittedQuote(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedQuote) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
        <h1 className="text-3xl font-bold text-neutral-950">Quotation Request Received</h1>
        <p className="text-sm text-neutral-600">
          Reference Number: <strong className="text-neutral-950">{submittedQuote.quote_number}</strong>. Our UAE corporate sales team will review your specifications and send a formal AED quotation.
        </p>
        <div className="pt-2">
          <a
            href={buildWhatsAppUrl({
              customMessage: `Hello EVA Signage, I just submitted bulk quotation request ${submittedQuote.quote_number}. Please assist.`,
            })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            <MessageCircle className="w-4 h-4" /> Follow Up on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950">Bulk Order / Request Corporate Quote</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Need custom quantities, multi-item corporate kits, or special print finishes? Submit your brief for an official AED quotation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 border border-neutral-200 rounded-3xl p-6 sm:p-8 bg-white">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Full Name *</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Company / Organization</label>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Work Email *</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">UAE Mobile (+971 5X...) *</label>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971 50 123 4567" className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Delivery Emirate</label>
            <select value={emirate} onChange={(e) => setEmirate(e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl bg-white">
              {UAE_EMIRATES.map((em) => <option key={em} value={em}>{em}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1">Attach Logo / Brief (Optional)</label>
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-dashed border-neutral-300 rounded-xl text-xs font-medium cursor-pointer hover:border-neutral-950">
              <FileUp className="w-4 h-4" /> {artworkFile ? artworkFile.original_filename : 'Upload PNG/JPG/SVG/PDF'}
              <input type="file" accept=".png,.jpg,.jpeg,.svg,.pdf" onChange={handleUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Requested Products */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-950">Requested Items</h2>
            <button
              type="button"
              onClick={() => setItems([...items, { product_id: '', product_name: '', quantity: 100, printing_method: 'uv_print' }])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Item
            </button>
          </div>

          {items.map((it, idx) => (
            <div key={idx} className="grid sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 items-end">
              <div className="sm:col-span-5">
                <label className="block text-[11px] text-neutral-500 mb-1">Product</label>
                <select
                  value={it.product_id}
                  onChange={(e) => {
                    const p = products.find((x) => String(x.id) === e.target.value);
                    const next = [...items];
                    next[idx] = { ...it, product_id: e.target.value, product_name: p ? p.name : it.product_name };
                    setItems(next);
                  }}
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                >
                  <option value="">Custom / Select from catalog...</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-neutral-500 mb-1">Item Name</label>
                <input
                  required
                  value={it.product_name}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...it, product_name: e.target.value };
                    setItems(next);
                  }}
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-neutral-500 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={it.quantity}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...it, quantity: Number(e.target.value) };
                    setItems(next);
                  }}
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-lg bg-white"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-end gap-1">
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1">Specifications, Deadlines & Notes</label>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share branding colours, event date, packaging preferences, or delivery requirements..."
            className="w-full px-3.5 py-2.5 text-sm border border-neutral-200 rounded-xl"
          />
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Submitting Request...' : 'Submit Quotation Request'}
        </button>
      </form>
    </div>
  );
};
