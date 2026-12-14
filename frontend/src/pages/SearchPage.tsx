import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, LayoutGrid, Map as MapIcon, Scale, X } from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import { PropertyMap } from '../components/PropertyMap';

interface SearchPageProps {
  defaultListingType?: 'buy' | 'rent';
}

const CITIES = [
  'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad',
  'Multan', 'Peshawar', 'Quetta', 'Gujranwala', 'Sialkot',
];

const CATEGORIES = [
  'Houses', 'Residential Plots', 'Commercial Plots', 'Apartments',
  'Flats', 'Shops', 'Offices', 'Commercial Buildings', 'Agricultural Land',
];

export const SearchPage: React.FC<SearchPageProps> = ({ defaultListingType }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [listingType, setListingType] = useState<'buy' | 'rent'>(
    defaultListingType || ((searchParams.get('listing_type') as 'buy' | 'rent') || 'buy')
  );
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [area, setArea] = useState(searchParams.get('area') || '');
  const [society, setSociety] = useState(searchParams.get('housing_society') || '');
  const [locationText, setLocationText] = useState(searchParams.get('location') || '');
  const [propertyType, setPropertyType] = useState(searchParams.get('property_type') || '');
  const [minBudget, setMinBudget] = useState(searchParams.get('min_budget') || '');
  const [maxBudget, setMaxBudget] = useState(searchParams.get('max_budget') || '');
  const [minSize, setMinSize] = useState('');
  const [maxSize, setMaxSize] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [furnished, setFurnished] = useState('');
  const [construction, setConstruction] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  const [properties, setProperties] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [compareList, setCompareList] = useState<Property[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  useEffect(() => {
    if (defaultListingType) {
      setListingType(defaultListingType);
    }
  }, [defaultListingType]);

  const fetchProperties = async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set('listing_type', listingType);
      if (city) p.set('city', city);
      if (area) p.set('area', area);
      if (society) p.set('housing_society', society);
      if (locationText) p.set('location', locationText);
      if (propertyType) p.set('property_type', propertyType);
      if (minBudget) p.set('min_budget', minBudget);
      if (maxBudget) p.set('max_budget', maxBudget);
      if (minSize) p.set('min_size_marla', minSize);
      if (maxSize) p.set('max_size_marla', maxSize);
      if (bedrooms) p.set('bedrooms', bedrooms);
      if (bathrooms) p.set('bathrooms', bathrooms);
      if (furnished !== '') p.set('is_furnished', furnished);
      if (construction) p.set('construction_status', construction);
      p.set('sort_by', sortBy);
      p.set('page_size', '24');

      const res = await apiRequest<{ items: Property[]; total: number }>(`/api/properties?${p.toString()}`);
      setProperties(res.items);
      setTotal(res.total);
    } catch {
      setProperties([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, [listingType, sortBy, city, propertyType]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProperties();
  };

  const handleReset = () => {
    setCity('');
    setArea('');
    setSociety('');
    setLocationText('');
    setPropertyType('');
    setMinBudget('');
    setMaxBudget('');
    setMinSize('');
    setMaxSize('');
    setBedrooms('');
    setBathrooms('');
    setFurnished('');
    setConstruction('');
    setSearchParams({});
  };

  const toggleCompare = (prop: Property) => {
    setCompareList((prev) => {
      if (prev.some((item) => item.id === prop.id)) {
        return prev.filter((item) => item.id !== prop.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), prop];
      }
      return [...prev, prop];
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {listingType === 'buy' ? 'Properties for Sale in Pakistan' : 'Properties for Rent in Pakistan'}
          </h1>
          <p className="text-sm text-slate-500">
            Showing <span className="font-bold text-slate-800">{total}</span> database-verified listings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setListingType('buy')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                listingType === 'buy' ? 'bg-brand-700 text-white' : 'text-slate-600'
              }`}
            >
              Buy
            </button>
            <button
              onClick={() => setListingType('rent')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                listingType === 'rent' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Rent
            </button>
          </div>

          <button
            onClick={() => setViewMode(viewMode === 'grid' ? 'map' : 'grid')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {viewMode === 'grid' ? <MapIcon className="h-4 w-4 text-brand-700" /> : <LayoutGrid className="h-4 w-4 text-brand-700" />}
            {viewMode === 'grid' ? 'Map View' : 'Grid View'}
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
          >
            <option value="recent">Sort: Recently Added</option>
            <option value="lowest_price">Sort: Lowest Price</option>
            <option value="highest_price">Sort: Highest Price</option>
            <option value="size_desc">Sort: Largest Size</option>
            <option value="location">Sort: Location</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-4">
        {/* Filters Sidebar */}
        <form
          onSubmit={handleApply}
          className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Filter className="h-4 w-4 text-brand-700" /> Search Filters
            </span>
            <button type="button" onClick={handleReset} className="text-xs font-semibold text-brand-700 hover:underline">
              Reset
            </button>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Pakistani Cities</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Area / Society / Keyword</label>
            <input
              type="text"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="e.g. Raiwind Road, DHA Phase 6"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Area</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Area"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Society</label>
              <input
                type="text"
                value={society}
                onChange={(e) => setSociety(e.target.value)}
                placeholder="Society"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Property Category</label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">
              {listingType === 'buy' ? 'Purchase Budget (PKR)' : 'Monthly Rent Budget (PKR)'}
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <input
                type="number"
                value={minBudget}
                onChange={(e) => setMinBudget(e.target.value)}
                placeholder={listingType === 'buy' ? 'Min (5000000)' : 'Min (20000)'}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
                placeholder={listingType === 'buy' ? 'Max (10000000)' : 'Max (100000)'}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Property Size (in Marla)</label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <input
                type="number"
                value={minSize}
                onChange={(e) => setMinSize(e.target.value)}
                placeholder="Min Marla"
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                value={maxSize}
                onChange={(e) => setMaxSize(e.target.value)}
                placeholder="Max Marla"
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Min Beds</label>
              <input
                type="number"
                min="0"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                placeholder="Any"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Min Baths</label>
              <input
                type="number"
                min="0"
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value)}
                placeholder="Any"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Furnishing</label>
              <select
                value={furnished}
                onChange={(e) => setFurnished(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
              >
                <option value="">Any</option>
                <option value="true">Furnished</option>
                <option value="false">Unfurnished</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Condition</label>
              <select
                value={construction}
                onChange={(e) => setConstruction(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
              >
                <option value="">Any</option>
                <option value="new">New Construction</option>
                <option value="old">Old Construction</option>
                <option value="under_construction">Under Construction</option>
                <option value="plot">Open Plot / Land</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white shadow hover:bg-brand-800"
          >
            Apply Filters
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading matching properties from database...
            </div>
          ) : viewMode === 'map' ? (
            <div className="space-y-4">
              <PropertyMap properties={properties} heightClass="h-[520px]" zoom={6} />
              <p className="text-xs text-slate-500">
                Green pins indicate verified exact coordinates; amber pins indicate approximate area centers.
              </p>
            </div>
          ) : properties.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-base font-bold text-slate-800">No properties matched these filters.</p>
              <p className="mt-1 text-sm text-slate-500">
                Try adjusting your PKR budget range, city, or asking our AI Property Assistant.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {properties.map((prop) => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  onCompareToggle={toggleCompare}
                  isCompared={compareList.some((c) => c.id === prop.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating Compare Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-2xl border border-slate-200 bg-slate-900 px-5 py-3 text-white shadow-2xl">
          <Scale className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-bold">{compareList.length} properties selected for comparison</span>
          <button
            onClick={() => setShowCompareModal(true)}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold hover:bg-brand-500"
          >
            Compare Prices
          </button>
          <button
            onClick={() => setCompareList([])}
            className="text-xs text-slate-300 hover:text-white"
          >
            Clear
          </button>
        </div>
      )}

      {/* Price Comparison Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Property Price Comparison</h3>
              <button onClick={() => setShowCompareModal(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {compareList.map((p) => {
                const val = p.listing_type === 'buy' ? p.asking_price : p.monthly_rent;
                const perMarla = val && p.size_marla ? val / p.size_marla : null;
                return (
                  <div key={p.id} className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                    <p className="font-bold text-slate-900 text-sm">{p.title}</p>
                    <p className="text-brand-700 font-extrabold text-base">{formatPKR(val)}</p>
                    <p><span className="font-semibold">Location:</span> {p.area}, {p.city}</p>
                    <p><span className="font-semibold">Size:</span> {p.size_value} {p.size_unit}</p>
                    <p><span className="font-semibold">Price / Marla:</span> {formatPKR(perMarla)}</p>
                    <p><span className="font-semibold">Beds / Baths:</span> {p.bedrooms} / {p.bathrooms}</p>
                    <p><span className="font-semibold">Furnished:</span> {p.is_furnished ? 'Yes' : 'No'}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
