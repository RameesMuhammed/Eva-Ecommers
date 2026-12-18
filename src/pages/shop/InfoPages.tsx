import React, { useState } from 'react';
import { EVA_BUSINESS } from '../../utils/constants';
import { apiRequest } from '../../services/api';

export const AboutPage: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 py-12 space-y-6">
    <h1 className="text-3xl font-bold text-neutral-950">About EVA Signage</h1>
    <p className="text-neutral-600 leading-relaxed">
      EVA Signage (EVA Advertising & Printing) is an established UAE visual communication, signage, commercial printing, and corporate merchandise provider serving businesses, government entities, retailers, and event organizers from our Ras Al Khaimah flagship hub and Dubai Al Karama branch.
    </p>
    <div className="grid sm:grid-cols-3 gap-4 pt-2">
      {EVA_BUSINESS.branches.map((b) => (
        <div key={b.id} className="border border-neutral-200 rounded-2xl p-5 space-y-1.5">
          <div className="font-semibold text-sm text-neutral-950">{b.name}</div>
          <div className="text-xs text-neutral-600">{b.address}</div>
          <div className="text-xs font-medium text-neutral-900">{b.landline}</div>
        </div>
      ))}
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', company_name: '', subject: '', message: '' });
  const [sent, setSent] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ message: string }>('/api/contact', { method: 'POST', body: JSON.stringify(form) });
    setSent(res.message);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12 grid md:grid-cols-2 gap-10">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-neutral-950">Contact EVA Signage UAE</h1>
        <p className="text-sm text-neutral-600">Official Email: {EVA_BUSINESS.email} · WhatsApp: {EVA_BUSINESS.whatsappDisplay}</p>
        <div className="space-y-3 pt-2">
          {EVA_BUSINESS.branches.map((b) => (
            <div key={b.id} className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs space-y-1">
              <div className="font-semibold text-neutral-950 text-sm">{b.name}</div>
              <div>{b.address}</div>
              <div className="text-neutral-500">{b.landline}</div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="border border-neutral-200 rounded-2xl p-6 space-y-3">
        <h2 className="font-semibold">Send an Enquiry</h2>
        <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <input required placeholder="UAE Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <input placeholder="Company Name" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <textarea required rows={4} placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-xl" />
        {sent && <div className="text-xs text-emerald-700 font-medium">{sent}</div>}
        <button type="submit" className="w-full py-3 rounded-xl bg-neutral-950 text-white text-sm font-semibold cursor-pointer">
          Send Message
        </button>
      </form>
    </div>
  );
};

export const PolicyPage: React.FC<{ title: string; sections: { heading: string; body: string }[] }> = ({
  title,
  sections,
}) => (
  <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
    <h1 className="text-3xl font-bold text-neutral-950">{title}</h1>
    {sections.map((s, idx) => (
      <div key={idx} className="space-y-1.5 border-b border-neutral-100 pb-5">
        <h2 className="font-semibold text-neutral-950">{s.heading}</h2>
        <p className="text-sm text-neutral-600 leading-relaxed">{s.body}</p>
      </div>
    ))}
  </div>
);
