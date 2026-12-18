import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Box,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileText,
  Mail,
  Plus,
  ShieldAlert,
  Tag,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatAED } from '../../utils/constants';

export const AdminDashboardPage: React.FC<{ defaultTab?: string }> = ({ defaultTab = 'dashboard' }) => {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState(defaultTab);
  const [dashboard, setDashboard] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [artwork, setArtwork] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [emails, setEmails] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [notice, setNotice] = useState('');

  const [newProd, setNewProd] = useState({
    sku: '',
    name: '',
    slug: '',
    category_id: 1,
    base_price: 25,
    min_order_qty: 50,
    material: '',
  });

  const loadAll = async () => {
    try {
      const [d, p, c, o, q, j, a, cu, cp, em, au] = await Promise.all([
        apiRequest('/api/admin/dashboard'),
        apiRequest('/api/admin/products'),
        apiRequest('/api/categories'),
        apiRequest('/api/admin/orders'),
        apiRequest('/api/admin/quotations'),
        apiRequest('/api/admin/production'),
        apiRequest('/api/admin/artwork'),
        apiRequest('/api/admin/customers'),
        apiRequest('/api/admin/coupons'),
        apiRequest('/api/admin/emails'),
        apiRequest('/api/admin/audit-logs'),
      ]);
      setDashboard(d);
      setProducts(p);
      setCategories(c);
      setOrders(o);
      setQuotes(q);
      setJobs(j);
      setArtwork(a);
      setCustomers(cu);
      setCoupons(cp);
      setEmails(em);
      setAudits(au);
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 mx-auto text-neutral-400" />
        <h1 className="text-2xl font-bold">Administrator Access Required</h1>
        <p className="text-sm text-neutral-600">Sign in with an EVA administrator account to manage catalog, orders, quotations, and production.</p>
        <Link to="/shop/login" className="inline-block px-6 py-3 rounded-full bg-neutral-950 text-white text-sm font-semibold">
          Admin Sign In
        </Link>
      </div>
    );
  }

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...newProd,
          category_id: Number(newProd.category_id),
          base_price: Number(newProd.base_price),
          min_order_qty: Number(newProd.min_order_qty),
          pricing_tiers: [{ min_qty: Number(newProd.min_order_qty), unit_price: Number(newProd.base_price) }],
        }),
      });
      setNotice('Product created.');
      setNewProd({ sku: '', name: '', slug: '', category_id: 1, base_price: 25, min_order_qty: 50, material: '' });
      loadAll();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const updateOrderStatus = async (orderId: number, status: string, extra: Record<string, any> = {}) => {
    setNotice('');
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...extra }),
      });
      setNotice(`Order #${orderId} updated to ${status}.`);
      loadAll();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const assignProduction = async (orderId: number) => {
    setNotice('');
    try {
      await apiRequest('/api/admin/production', {
        method: 'POST',
        body: JSON.stringify({ order_id: orderId, assigned_staff: 'RAK Print Team', printing_method: 'uv_print' }),
      });
      setNotice(`Production job created for Order #${orderId}.`);
      loadAll();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const advanceJob = async (jobId: number, stage: string) => {
    setNotice('');
    try {
      await apiRequest(`/api/admin/production/${jobId}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage, qc_passed: stage === 'packaging' || stage === 'ready_for_dispatch' }),
      });
      setNotice(`Production job #${jobId} moved to ${stage}.`);
      loadAll();
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const approveQuote = async (quoteId: number) => {
    await apiRequest(`/api/admin/quotations/${quoteId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ quoted_subtotal: 1500, admin_notes: 'Approved corporate AED quote' }),
    });
    setNotice(`Quotation #${quoteId} approved & customer notified.`);
    loadAll();
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'products', label: 'Products & Pricing', icon: Box },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'production', label: 'Production Queue', icon: Factory },
    { id: 'quotations', label: 'Quotations', icon: FileText },
    { id: 'artwork', label: 'Artwork Library', icon: CheckCircle2 },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'emails', label: 'Emails & Audit', icon: Mail },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950">EVA Signage Admin & Production Console</h1>
          <p className="text-xs text-neutral-500">Manage catalog, configurable AED pricing, orders, quotations, and UAE manufacturing.</p>
        </div>
        {notice && (
          <div className="px-4 py-2 rounded-xl bg-neutral-950 text-white text-xs font-medium">{notice}</div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 pb-6 border-b border-neutral-200 mb-6">
        {navItems.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setTab(n.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
              tab === n.id ? 'bg-neutral-950 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            <n.icon className="w-3.5 h-3.5" /> {n.label}
          </button>
        ))}
      </div>

      {/* Dashboard KPIs */}
      {tab === 'dashboard' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Paid Revenue', val: formatAED(dashboard.kpis.total_revenue) },
              { label: 'Monthly Sales', val: formatAED(dashboard.kpis.monthly_sales) },
              { label: 'Total Orders', val: dashboard.kpis.total_orders },
              { label: 'Pending Orders', val: dashboard.kpis.pending_orders },
              { label: 'In Production', val: dashboard.kpis.orders_in_production },
              { label: 'Completed Orders', val: dashboard.kpis.completed_orders },
              { label: 'Pending Quotations', val: dashboard.kpis.pending_quotations },
              { label: 'New Customers (Month)', val: dashboard.kpis.new_customers },
            ].map((k) => (
              <div key={k.label} className="border border-neutral-200 rounded-2xl p-5 bg-white">
                <div className="text-xs text-neutral-500">{k.label}</div>
                <div className="text-2xl font-bold text-neutral-950 mt-1">{k.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Products */}
      {tab === 'products' && (
        <div className="space-y-8">
          <form onSubmit={createProduct} className="border border-neutral-200 rounded-2xl p-5 grid sm:grid-cols-6 gap-3 bg-neutral-50">
            <div className="sm:col-span-6 text-sm font-semibold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Configurable Product
            </div>
            <input required placeholder="SKU" value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="px-3 py-2 text-xs border rounded-lg bg-white" />
            <input required placeholder="Product Name" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="sm:col-span-2 px-3 py-2 text-xs border rounded-lg bg-white" />
            <input required placeholder="slug-url" value={newProd.slug} onChange={(e) => setNewProd({ ...newProd, slug: e.target.value })} className="px-3 py-2 text-xs border rounded-lg bg-white" />
            <select value={newProd.category_id} onChange={(e) => setNewProd({ ...newProd, category_id: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded-lg bg-white">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input type="number" step="0.01" placeholder="Base AED" value={newProd.base_price} onChange={(e) => setNewProd({ ...newProd, base_price: Number(e.target.value) })} className="px-3 py-2 text-xs border rounded-lg bg-white" />
            <button type="submit" className="sm:col-span-2 py-2 rounded-lg bg-neutral-950 text-white text-xs font-semibold cursor-pointer">
              Save Product
            </button>
          </form>

          <div className="overflow-x-auto border border-neutral-200 rounded-2xl">
            <table className="w-full text-xs">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th className="text-start p-3">SKU</th>
                  <th className="text-start p-3">Name</th>
                  <th className="text-start p-3">Category</th>
                  <th className="text-end p-3">Base Price</th>
                  <th className="text-end p-3">MOQ</th>
                  <th className="text-start p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono">{p.sku}</td>
                    <td className="p-3 font-semibold">{p.name}</td>
                    <td className="p-3">{p.category_name}</td>
                    <td className="p-3 text-end font-semibold">{formatAED(p.base_price)}</td>
                    <td className="p-3 text-end">{p.min_order_qty}</td>
                    <td className="p-3 capitalize">{p.stock_status.replace('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Orders */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="border border-neutral-200 rounded-2xl p-5 space-y-3 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-neutral-950">{o.order_number} · {formatAED(o.grand_total)}</div>
                  <div className="text-xs text-neutral-500">
                    {o.customer_name} ({o.customer_email} · {o.customer_phone}) · Payment: <strong>{o.payment_status}</strong> · Artwork Approved: <strong>{o.artwork_approved ? 'Yes' : 'No'}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!o.artwork_approved && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(o.id, 'artwork_review', { artwork_approved: true })}
                      className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold cursor-pointer"
                    >
                      Approve Artwork
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => assignProduction(o.id)}
                    className="px-3 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                  >
                    Assign Production
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(o.id, 'shipped')}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-semibold cursor-pointer"
                  >
                    Mark Shipped
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(o.id, 'delivered')}
                    className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 text-xs font-semibold cursor-pointer"
                  >
                    Mark Delivered
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Production Queue */}
      {tab === 'production' && (
        <div className="space-y-4">
          {jobs.length === 0 ? (
            <p className="text-sm text-neutral-500">No active production jobs yet. Assign an approved & paid order from the Orders tab.</p>
          ) : (
            jobs.map((j) => (
              <div key={j.id} className="border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-bold">{j.job_number} — Order {j.order_number}</div>
                  <div className="text-xs text-neutral-500">Staff: {j.assigned_staff} · Stage: <strong className="capitalize">{j.stage.replace(/_/g, ' ')}</strong> · QC Passed: {j.qc_passed ? 'Yes' : 'Pending'}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['printing', 'quality_control', 'packaging', 'ready_for_dispatch', 'shipped', 'delivered'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => advanceJob(j.id, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                        j.stage === st ? 'bg-neutral-950 text-white' : 'border border-neutral-200 hover:bg-neutral-100'
                      }`}
                    >
                      {st.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Quotations */}
      {tab === 'quotations' && (
        <div className="space-y-4">
          {quotes.map((q) => (
            <div key={q.id} className="border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-bold">{q.quote_number} — {q.full_name} ({q.company_name || 'Individual'})</div>
                <div className="text-xs text-neutral-500">{q.email} · {q.phone} · Status: <strong>{q.status}</strong></div>
              </div>
              {q.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => approveQuote(q.id)}
                  className="px-4 py-2 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
                >
                  Approve & Send Quote
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'artwork' && (
        <div className="grid sm:grid-cols-3 gap-4">
          {artwork.map((a) => (
            <div key={a.id} className="border border-neutral-200 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="font-semibold truncate">{a.original_filename}</div>
              <div className="text-neutral-500">{a.mime_type} · {(a.file_size_bytes / 1024).toFixed(1)} KB</div>
              <div className="uppercase font-semibold">{a.print_readiness_status}</div>
              <a href={a.file_url} target="_blank" rel="noreferrer" className="text-neutral-950 underline inline-block">
                Download Original Print File
              </a>
            </div>
          ))}
        </div>
      )}

      {tab === 'customers' && (
        <div className="border border-neutral-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-neutral-50 border-b text-neutral-500">
              <tr><th className="text-start p-3">Name</th><th className="text-start p-3">Company</th><th className="text-start p-3">Email</th><th className="text-start p-3">Phone</th><th className="text-start p-3">Tier</th></tr>
            </thead>
            <tbody className="divide-y">
              {customers.map((c) => (
                <tr key={c.id}><td className="p-3 font-medium">{c.full_name}</td><td className="p-3">{c.company_name || '-'}</td><td className="p-3">{c.email}</td><td className="p-3">{c.phone || '-'}</td><td className="p-3 uppercase">{c.customer_tier}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="grid sm:grid-cols-3 gap-4">
          {coupons.map((c) => (
            <div key={c.id} className="border border-neutral-200 rounded-2xl p-4 text-xs space-y-1">
              <div className="font-bold text-base">{c.code}</div>
              <div className="text-neutral-600">{c.description}</div>
              <div>Value: {c.discount_value}{c.discount_type === 'percentage' ? '%' : ' AED'} · Used: {c.used_count}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'emails' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="border border-neutral-200 rounded-2xl p-4 space-y-2">
            <h3 className="font-semibold text-sm">Transactional Email Outbox ({emails.length})</h3>
            {emails.map((e) => (
              <div key={e.id} className="text-xs border-b border-neutral-100 pb-2">
                <div className="font-semibold">{e.subject}</div>
                <div className="text-neutral-500">{e.recipient_email} · {e.channel} · {e.status}</div>
              </div>
            ))}
          </div>
          <div className="border border-neutral-200 rounded-2xl p-4 space-y-2">
            <h3 className="font-semibold text-sm">Security Audit Log ({audits.length})</h3>
            {audits.map((a) => (
              <div key={a.id} className="text-xs border-b border-neutral-100 pb-2">
                <div className="font-semibold">{a.action} ({a.entity_type} #{a.entity_id})</div>
                <div className="text-neutral-500">{a.actor_email || 'Guest/System'} · {new Date(a.created_at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
