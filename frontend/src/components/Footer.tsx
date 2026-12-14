import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Mail, MapPin, Phone } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-white">Pakistan Property AI</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Centralized, AI-powered Pakistani real estate marketplace uniting verified direct
            listings, authorized partner feeds, DC/FBR valuations, and natural language search.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-white">Marketplace</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/buy" className="hover:text-white">Buy Property</Link></li>
            <li><Link to="/rent" className="hover:text-white">Rent Property</Link></li>
            <li><Link to="/list-property" className="hover:text-white">List Your Property</Link></li>
            <li><Link to="/assistant" className="hover:text-white">AI Property Assistant</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-white">Major Cities</h4>
          <ul className="mt-3 grid grid-cols-2 gap-1.5 text-sm">
            {['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta'].map(
              (city) => (
                <li key={city}>
                  <Link to={`/buy?city=${encodeURIComponent(city)}`} className="hover:text-white">
                    {city}
                  </Link>
                </li>
              )
            )}
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-white">Contact</h4>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand-500 shrink-0" />
              Gulberg III, Lahore & Blue Area, Islamabad
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-brand-500 shrink-0" />
              +92 (42) 111-772-724
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-brand-500 shrink-0" />
              support@pakistanpropertyai.pk
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 px-4 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Pakistan Property AI. Third-party listings retain full source attribution. Valuation figures are informational estimates.
      </div>
    </footer>
  );
};
