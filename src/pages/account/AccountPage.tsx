import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Package, MapPin, Heart, Palette, FileText, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../services/api';
import { UAE_EMIRATES, formatAED } from '../../utils/constants';

export const AccountPage: React.FC<{ initialTab?: string }> = ({ initialTab = 'orders' }) => {
  const { user, logout, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(initialTab);
  const [orders, setOrders] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [designs, setDesigns] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [profileForm, setProfileForm] = useState({ full_name: '', phone: '', company_name: '', trn_number: '' });
  const [addrForm, setAddrForm] = useState({ label: 'Office', recipient_name: '', phone: '', emirate: 'Dubai', area: '', building: '' });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      full_name: user.full_name || '',
      phone: user.phone || '',
      company_name: user.company_name || '',
      trn_number: user.trn_number || '',
    });
    apiRequest<any[]>('/api/customer/orders').then(setOrders).catch(() => {});
    apiRequest<any[]>('/api/customer/addresses').then(setAddresses).catch(() => {});
    apiRequest<any[]>('/api/customer/quotations').then(setQuotes).catch(() => {});
    apiRequest<any[]>('/api/customer/designs').then(setDesigns).catch(() => {});
    apiRequest<any[]>('/api/customer/wishlist').then(setWishlist).catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Please Sign In</h1>
        <p className="text-sm text-neutral-600">Sign in to access your orders, saved designs, and addresses.</p>
        <Link to="/shop/login" className="inline-block px-6 py-3 rounded-full bg-neutral-950 text-white text-sm font-semibold">
          Sign In / Register
        </Link>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/customer/profile', { method: 'PUT', body: JSON.stringify(profileForm) });
    await refreshProfile();
    setMsg('Profile updated.');
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/customer/addresses', { method: 'POST', body: JSON.stringify(addrForm) });
    const list = await apiRequest<any[]>('/api/customer/addresses');
    setAddresses(list);
    setAddrForm({ label: 'Office', recipient_name: '', phone: '', emirate: 'Dubai', area: '', building: '' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-neutral-950">My Account</h1>
          <p className="text-sm text-neutral-500">
            {user.full_name} · {user.email} {user.company_name ? `· ${user.company_name}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/shop');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-1.5">
          {[
            { id: 'orders', label: 'My Orders', icon: Package },
            { id: 'quotations', label: 'Quotations', icon: FileText },
            { id: 'designs', label: 'Saved Designs', icon: Palette },
            { id: 'wishlist', label: 'Wishlist', icon: Heart },
            { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
            { id: 'profile', label: 'Profile & TRN', icon: User },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer transition ${
                tab === item.id ? 'bg-neutral-950 text-white' : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              <item.icon className="w-4 h-4" /> {item.label}
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9">
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Order History ({orders.length})</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-neutral-500">No orders yet.</p>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="border border-neutral-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-bold text-neutral-950">{o.order_number}</div>
                      <div className="text-xs text-neutral-500">
                        {new Date(o.created_at).toLocaleDateString()} · {o.item_count} item(s) · Payment: {o.payment_status}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-full bg-neutral-100 text-xs font-semibold capitalize">
                        {o.status.replace(/_/g, ' ')}
                      </span>
                      <span className="font-bold text-sm">{formatAED(o.grand_total)}</span>
                      <Link
                        to={`/shop/track-order?order=${o.order_number}`}
                        className="px-3.5 py-2 rounded-xl bg-neutral-950 text-white text-xs font-semibold"
                      >
                        Track
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'quotations' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">My Quotations ({quotes.length})</h2>
              {quotes.map((q) => (
                <div key={q.id} className="border border-neutral-200 rounded-2xl p-5 flex justify-between items-center">
                  <div>
                    <div className="font-bold">{q.quote_number}</div>
                    <div className="text-xs text-neutral-500">{q.items.map((i: any) => `${i.product_name} (${i.quantity})`).join(', ')}</div>
                  </div>
                  <div className="text-end">
                    <div className="text-xs uppercase font-semibold">{q.status}</div>
                    {q.quoted_total && <div className="font-bold">{formatAED(q.quoted_total)}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'designs' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {designs.map((d) => (
                <div key={d.id} className="border border-neutral-200 rounded-2xl p-4 space-y-2">
                  {d.preview_image_url && <img src={d.preview_image_url} alt={d.name} className="aspect-square object-contain rounded-xl bg-neutral-50" />}
                  <div className="font-semibold text-sm">{d.name}</div>
                  <div className="text-xs text-neutral-500">{d.selected_color} · {d.printing_method}</div>
                  <Link to={`/shop/customize/${d.product_id}`} className="inline-block text-xs font-semibold underline">
                    Edit in Designer
                  </Link>
                </div>
              ))}
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {wishlist.map((w) => (
                <div key={w.product_id} className="border border-neutral-200 rounded-2xl p-4 space-y-2">
                  <img src={w.primary_image} alt={w.name} className="aspect-square object-contain bg-neutral-50 rounded-xl p-3" />
                  <Link to={`/shop/product/${w.slug}`} className="font-semibold text-sm block hover:underline">{w.name}</Link>
                  <div className="text-xs font-bold">{formatAED(w.base_price)} · MOQ {w.min_order_qty}</div>
                </div>
              ))}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-4">
                {addresses.map((a) => (
                  <div key={a.id} className="border border-neutral-200 rounded-2xl p-4 text-xs space-y-1">
                    <div className="font-bold text-sm">{a.label} — {a.emirate}</div>
                    <div>{a.recipient_name} · {a.phone}</div>
                    <div className="text-neutral-500">{a.area} {a.building}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={addAddress} className="border border-neutral-200 rounded-2xl p-5 grid sm:grid-cols-2 gap-3">
                <h3 className="sm:col-span-2 font-semibold text-sm">Add UAE Address</h3>
                <input required placeholder="Label (Office / Warehouse)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="px-3 py-2 text-xs border rounded-lg" />
                <input required placeholder="Recipient Name" value={addrForm.recipient_name} onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })} className="px-3 py-2 text-xs border rounded-lg" />
                <input required placeholder="UAE Phone (+971 5X...)" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="px-3 py-2 text-xs border rounded-lg" />
                <select value={addrForm.emirate} onChange={(e) => setAddrForm({ ...addrForm, emirate: e.target.value })} className="px-3 py-2 text-xs border rounded-lg bg-white">
                  {UAE_EMIRATES.map((em) => <option key={em} value={em}>{em}</option>)}
                </select>
                <input required placeholder="Area" value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} className="px-3 py-2 text-xs border rounded-lg" />
                <input placeholder="Building / Office" value={addrForm.building} onChange={(e) => setAddrForm({ ...addrForm, building: e.target.value })} className="px-3 py-2 text-xs border rounded-lg" />
                <button type="submit" className="sm:col-span-2 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer">
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="border border-neutral-200 rounded-2xl p-6 space-y-4 max-w-xl">
              <h2 className="font-bold">Profile & Corporate VAT Details</h2>
              <input value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} placeholder="Full Name" className="w-full px-3.5 py-2.5 text-sm border rounded-xl" />
              <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="UAE Phone" className="w-full px-3.5 py-2.5 text-sm border rounded-xl" />
              <input value={profileForm.company_name} onChange={(e) => setProfileForm({ ...profileForm, company_name: e.target.value })} placeholder="Company Name" className="w-full px-3.5 py-2.5 text-sm border rounded-xl" />
              <input value={profileForm.trn_number} onChange={(e) => setProfileForm({ ...profileForm, trn_number: e.target.value })} placeholder="UAE VAT TRN Number" className="w-full px-3.5 py-2.5 text-sm border rounded-xl" />
              {msg && <div className="text-xs text-emerald-700">{msg}</div>}
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer">
                Save Changes
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
