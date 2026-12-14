import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, ShieldCheck, Sparkles } from 'lucide-react';

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
    <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-3xl font-extrabold text-slate-900">About Pakistan Property AI</h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Pakistan Property AI is a full-stack, AI-powered real estate marketplace designed to centralize
        property discovery, transparent valuation, and verified transactions across Lahore, Karachi,
        Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, Quetta, Gujranwala, and Sialkot.
      </p>
      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        <div className="rounded-2xl bg-slate-50 p-5">
          <Sparkles className="h-6 w-6 text-brand-700" />
          <h3 className="mt-3 font-bold text-slate-900">Database-Grounded AI</h3>
          <p className="mt-1 text-xs text-slate-600">
            Our AI Assistant queries real database inventory using natural language and never fabricates prices or listings.
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-5">
          <ShieldCheck className="h-6 w-6 text-brand-700" />
          <h3 className="mt-3 font-bold text-slate-900">Authorized Data Sources</h3>
          <p className="mt-1 text-xs text-slate-600">
            Modular adapters connect only to official APIs and permitted feeds with clear third-party source attribution.
          </p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-5">
          <MapPin className="h-6 w-6 text-brand-700" />
          <h3 className="mt-3 font-bold text-slate-900">DC, FBR & Market Clarity</h3>
          <p className="mt-1 text-xs text-slate-600">
            We separate estimated market values from District Collector (DC) and FBR statutory rates for full clarity.
          </p>
        </div>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-slate-900">Contact Us</h1>
          <p className="mt-2 text-sm text-slate-600">
            Questions about partner property feeds, verified agency onboarding, or listing support? Reach out to our team.
          </p>
          <div className="mt-6 space-y-4 text-sm text-slate-700">
            <p className="flex items-center gap-2.5"><MapPin className="h-4 w-4 text-brand-700" /> Office 402, Tricon Corporate Centre, Gulberg III, Lahore</p>
            <p className="flex items-center gap-2.5"><Phone className="h-4 w-4 text-brand-700" /> +92 (42) 111-772-724</p>
            <p className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-brand-700" /> support@pakistanpropertyai.pk</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-extrabold text-slate-900">Send a Message</h2>
          <input required placeholder="Your Name" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <input required type="email" placeholder="Your Email" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <textarea required rows={4} placeholder="How can we help?" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
          <button type="submit" className="w-full rounded-xl bg-brand-700 py-3 text-sm font-bold text-white hover:bg-brand-800">
            Send Inquiry
          </button>
          {sent && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Message received! Our team will respond within 1 business day.
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
