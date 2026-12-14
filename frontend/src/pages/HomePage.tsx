import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calculator,
  Compass,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';

interface CatalogData {
  categories: Array<{ id: string; name: string; slug: string; parent_group: string }>;
  cities: Array<{ name: string; count: number }>;
  locations: Array<{
    id: string;
    city: string;
    area: string;
    housing_society?: string;
    avg_market_rate_per_marla?: number;
    dc_rate_per_marla?: number;
    fbr_rate_per_marla?: number;
  }>;
}

const BUY_BUDGET_PRESETS = [
  { label: 'Up to 50 Lakh', max: 5_000_000 },
  { label: '50 Lakh – 1 Crore', min: 5_000_000, max: 10_000_000 },
  { label: '1 – 2.5 Crore', min: 10_000_000, max: 25_000_000 },
  { label: '2.5 – 5 Crore', min: 25_000_000, max: 50_000_000 },
  { label: '5 Crore+', min: 50_000_000 },
];

const RENT_BUDGET_PRESETS = [
  { label: 'Up to 40k/mo', max: 40_000 },
  { label: '40k – 80k/mo', min: 40_000, max: 80_000 },
  { label: '80k – 1.5 Lakh/mo', min: 80_000, max: 150_000 },
  { label: '1.5 Lakh+/mo', min: 150_000 },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [heroTab, setHeroTab] = useState<'buy' | 'rent' | 'sell'>('buy');
  const [heroCity, setHeroCity] = useState('');
  const [heroType, setHeroType] = useState('');
  const [heroMaxBudget, setHeroMaxBudget] = useState('');

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [featured, setFeatured] = useState<Property[]>([]);
  const [recent, setRecent] = useState<Property[]>([]);

  // PakWheels-style Budget Finder state
  const [bfMode, setBfMode] = useState<'buy' | 'rent'>('buy');
  const [bfCity, setBfCity] = useState('');
  const [bfType, setBfType] = useState('');
  const [bfMin, setBfMin] = useState('5000000');
  const [bfMax, setBfMax] = useState('25000000');
  const [bfSort, setBfSort] = useState('lowest_price');
  const [bfResults, setBfResults] = useState<Property[]>([]);
  const [bfLoading, setBfLoading] = useState(false);

  useEffect(() => {
    apiRequest<CatalogData>('/api/properties/meta/catalog').then(setCatalog).catch(() => {});
    apiRequest<{ items: Property[] }>('/api/properties?featured_only=true&page_size=6')
      .then((res) => setFeatured(res.items))
      .catch(() => {});
    apiRequest<{ items: Property[] }>('/api/properties?sort_by=recent&page_size=6')
      .then((res) => setRecent(res.items))
      .catch(() => {});
  }, []);

  const runBudgetFinder = async (
    mode = bfMode,
    city = bfCity,
    type = bfType,
    minB = bfMin,
    maxB = bfMax,
    sort = bfSort
  ) => {
    setBfLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('listing_type', mode);
      if (city) params.set('city', city);
      if (type) params.set('property_type', type);
      if (minB) params.set('min_budget', minB);
      if (maxB) params.set('max_budget', maxB);
      params.set('sort_by', sort);
      params.set('page_size', '6');
      const res = await apiRequest<{ items: Property[] }>(`/api/properties?${params.toString()}`);
      setBfResults(res.items);
    } catch {
      setBfResults([]);
    } finally {
      setBfLoading(false);
    }
  };

  useEffect(() => {
    runBudgetFinder();
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroTab === 'sell') {
      navigate('/list-property');
      return;
    }
    const params = new URLSearchParams();
    if (heroCity) params.set('city', heroCity);
    if (heroType) params.set('property_type', heroType);
    if (heroMaxBudget) params.set('max_budget', heroMaxBudget);
    navigate(`/${heroTab}?${params.toString()}`);
  };

  const handleModeSwitch = (mode: 'buy' | 'rent') => {
    setBfMode(mode);
    const nextMin = mode === 'buy' ? '5000000' : '20000';
    const nextMax = mode === 'buy' ? '25000000' : '150000';
    setBfMin(nextMin);
    setBfMax(nextMax);
    runBudgetFinder(mode, bfCity, bfType, nextMin, nextMax, bfSort);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 py-16 text-white sm:py-20">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top_right,#10b981,transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              AI-Powered Real Estate Platform for Pakistan
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Discover, Value & Trade Property Across Pakistan — Intelligently.
            </h1>
            <p className="mt-4 text-base text-slate-300 sm:text-lg">
              Search verified listings across Lahore, Karachi, Islamabad, and 10+ cities with
              real-time PKR budget matching, DC & FBR rate transparency, and our AI Assistant.
            </p>
          </div>

          {/* Main Search Box */}
          <div className="mt-8 rounded-2xl bg-white p-4 text-slate-900 shadow-2xl sm:p-6">
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4">
              {(['buy', 'rent', 'sell'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHeroTab(tab)}
                  className={`rounded-lg px-4 py-2 text-sm font-bold capitalize transition ${
                    heroTab === tab
                      ? 'bg-brand-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab === 'sell' ? 'Sell / List Property' : `${tab} Property`}
                </button>
              ))}
              <Link
                to="/assistant"
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <Sparkles className="h-4 w-4 text-amber-600" />
                Ask Pakistan Property AI
              </Link>
            </div>

            {heroTab === 'sell' ? (
              <div className="mt-4 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Ready to sell or rent out your house, flat, or plot?
                  </h3>
                  <p className="text-sm text-slate-600">
                    Upload real photos, pin exact map coordinates, and reach verified buyers & tenants.
                  </p>
                </div>
                <Link
                  to="/list-property"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white hover:bg-brand-800"
                >
                  List Your Property <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleHeroSearch} className="mt-4 grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">City</label>
                  <select
                    value={heroCity}
                    onChange={(e) => setHeroCity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-brand-600 focus:outline-none"
                  >
                    <option value="">All Cities of Pakistan</option>
                    {catalog?.cities.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name} ({c.count})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    Property Type
                  </label>
                  <select
                    value={heroType}
                    onChange={(e) => setHeroType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-brand-600 focus:outline-none"
                  >
                    <option value="">All Property Categories</option>
                    {catalog?.categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500">
                    {heroTab === 'buy' ? 'Max Budget (PKR)' : 'Max Monthly Rent (PKR)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder={heroTab === 'buy' ? 'e.g. 15000000 (1.5 Cr)' : 'e.g. 100000'}
                    value={heroMaxBudget}
                    onChange={(e) => setHeroMaxBudget(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-brand-600 focus:outline-none"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-brand-800"
                  >
                    <Search className="h-4 w-4" />
                    Search Properties
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Budget-Based Property Finder (PakWheels-inspired) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-700">
                <Calculator className="h-4 w-4" /> Budget-Based Property Finder
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                Find Properties Matching Your Exact PKR Budget
              </h2>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => handleModeSwitch('buy')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  bfMode === 'buy' ? 'bg-brand-700 text-white shadow' : 'text-slate-600'
                }`}
              >
                Buy Budget
              </button>
              <button
                onClick={() => handleModeSwitch('rent')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  bfMode === 'rent' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600'
                }`}
              >
                Monthly Rent Budget
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="mt-4 flex flex-wrap gap-2">
            {(bfMode === 'buy' ? BUY_BUDGET_PRESETS : RENT_BUDGET_PRESETS).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  const minV = preset.min ? String(preset.min) : '0';
                  const maxV = preset.max ? String(preset.max) : '';
                  setBfMin(minV);
                  setBfMax(maxV);
                  runBudgetFinder(bfMode, bfCity, bfType, minV, maxV, bfSort);
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-5">
            <select
              value={bfCity}
              onChange={(e) => setBfCity(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Any City</option>
              {catalog?.cities.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={bfType}
              onChange={(e) => setBfType(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Any Category</option>
              {catalog?.categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={bfMin}
              onChange={(e) => setBfMin(e.target.value)}
              placeholder={bfMode === 'buy' ? 'Min Price (PKR)' : 'Min Rent (PKR)'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={bfMax}
              onChange={(e) => setBfMax(e.target.value)}
              placeholder={bfMode === 'buy' ? 'Max Price (PKR)' : 'Max Rent (PKR)'}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={bfSort}
                onChange={(e) => setBfSort(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-2 py-2 text-xs font-semibold"
              >
                <option value="lowest_price">Lowest Price</option>
                <option value="highest_price">Highest Price</option>
                <option value="recent">Recently Added</option>
                <option value="size_desc">Property Size</option>
                <option value="location">Location</option>
              </select>
              <button
                type="button"
                onClick={() => runBudgetFinder()}
                className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                Find
              </button>
            </div>
          </div>

          <div className="mt-6">
            {bfLoading ? (
              <p className="py-8 text-center text-sm text-slate-500">Searching database records...</p>
            ) : bfResults.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No properties matched this exact budget range. Try widening your PKR range or clearing city filters.
              </p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {bfResults.map((prop) => (
                  <PropertyCard key={prop.id} property={prop} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* AI Assistant Spotlight */}
      <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-brand-800 to-emerald-700 p-8 text-white shadow-lg">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Pakistan Property AI Assistant
              </span>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                Search in Natural English — Backed by Live Database Records
              </h2>
              <p className="mt-2 text-sm text-emerald-100">
                Tell our AI Assistant what you need in plain language. It extracts city, housing
                society, Marla/Kanal size, and Lakh/Crore budget, remembers your context, and returns
                real verified listings—never invented prices.
              </p>
              <Link
                to="/assistant"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-900 shadow hover:bg-emerald-50"
              >
                Launch AI Property Assistant <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {[
                'I want to buy a 5 Marla house near Raiwind Road, Lahore, with a budget of 1 Crore.',
                'Find a 3 bedroom flat for rent in F-10 Islamabad under 1 Lakh per month.',
                'Show me 10 Marla residential plots in DHA Multan.',
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => navigate(`/assistant?q=${encodeURIComponent(prompt)}`)}
                  className="flex w-full items-center justify-between rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-left text-xs font-medium text-white backdrop-blur transition hover:bg-white/20"
                >
                  <span>“{prompt}”</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Properties */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Featured Properties</h2>
            <p className="text-sm text-slate-500">Handpicked listings across Pakistan’s top societies</p>
          </div>
          <Link to="/buy" className="text-sm font-bold text-brand-700 hover:underline">
            Explore all →
          </Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((prop) => (
            <PropertyCard key={prop.id} property={prop} />
          ))}
        </div>
      </section>

      {/* Popular Cities */}
      <section className="bg-white py-12 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold text-slate-900">Browse by Major Pakistani Cities</h2>
          <p className="text-sm text-slate-500">Live inventory across metropolitan and emerging markets</p>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {catalog?.cities.map((c) => (
              <Link
                key={c.name}
                to={`/buy?city=${encodeURIComponent(c.name)}`}
                className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:border-brand-600 hover:bg-brand-50"
              >
                <div>
                  <p className="font-bold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.count} active listings</p>
                </div>
                <Compass className="h-5 w-5 text-brand-700" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Recently Added Properties */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Recently Added Properties</h2>
            <p className="text-sm text-slate-500">Freshly approved direct & partner-feed listings</p>
          </div>
          <Link to="/rent" className="text-sm font-bold text-brand-700 hover:underline">
            Browse rentals →
          </Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((prop) => (
            <PropertyCard key={prop.id} property={prop} />
          ))}
        </div>
      </section>

      {/* Popular Locations & Property Price Trends (Market vs DC vs FBR) */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-700">
                <TrendingUp className="h-4 w-4" /> Pakistan Property Price Benchmarks
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                Popular Societies: Market vs Government DC & FBR Rates
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              <ShieldCheck className="h-4 w-4 text-brand-700" />
              Indicative Rates per Marla
            </span>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">City & Area</th>
                  <th className="py-3 pr-4">Housing Society</th>
                  <th className="py-3 pr-4">Avg Market / Marla</th>
                  <th className="py-3 pr-4">DC Rate / Marla</th>
                  <th className="py-3 pr-4">FBR Rate / Marla</th>
                  <th className="py-3">Explore</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalog?.locations.slice(0, 8).map((loc) => (
                  <tr key={loc.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-brand-600" />
                        {loc.area}, {loc.city}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{loc.housing_society || loc.area}</td>
                    <td className="py-3 pr-4 font-bold text-brand-800">
                      {formatPKR(loc.avg_market_rate_per_marla)}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{formatPKR(loc.dc_rate_per_marla)}</td>
                    <td className="py-3 pr-4 text-slate-700">{formatPKR(loc.fbr_rate_per_marla)}</td>
                    <td className="py-3">
                      <Link
                        to={`/buy?city=${encodeURIComponent(loc.city)}&location=${encodeURIComponent(loc.area)}`}
                        className="text-xs font-bold text-brand-700 hover:underline"
                      >
                        View Listings →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Note: Market Price Estimates, District Collector (DC) rates, and FBR statutory valuations
            are maintained separately for transparency and are not guaranteed transaction prices.
          </p>
        </div>
      </section>
    </div>
  );
};
