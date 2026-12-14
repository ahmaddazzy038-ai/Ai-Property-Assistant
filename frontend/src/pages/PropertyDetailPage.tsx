import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  CheckCircle2,
  ExternalLink,
  Heart,
  Hospital,
  MapPin,
  Maximize2,
  Phone,
  School,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { apiRequest, formatPKR } from '../lib/api';
import { Property, ValuationData } from '../types';
import { PropertyMap } from '../components/PropertyMap';
import { useAuth } from '../context/AuthContext';

export const PropertyDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const [property, setProperty] = useState<Property | null>(null);
  const [valuation, setValuation] = useState<ValuationData | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Inquiry form state
  const [name, setName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [offer, setOffer] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [leaseMonths, setLeaseMonths] = useState('12');
  const [message, setMessage] = useState('I am interested in this property and would like to schedule a visit.');
  const [inquiryFeedback, setInquiryFeedback] = useState('');

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('wrong_price');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSuccess, setReportSuccess] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      apiRequest<Property>(`/api/properties/${id}`),
      apiRequest<ValuationData>(`/api/properties/${id}/valuation`),
    ])
      .then(([propData, valData]) => {
        setProperty(propData);
        setValuation(valData);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (user) {
      setName((v) => v || user.full_name);
      setEmail((v) => v || user.email);
      setPhone((v) => v || user.phone || '');
    }
  }, [user]);

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-slate-500">Loading property details...</div>;
  }
  if (error || !property) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-lg font-bold text-rose-600">{error || 'Property not found.'}</p>
        <Link to="/buy" className="mt-4 inline-block text-sm font-bold text-brand-700 hover:underline">
          ← Back to Property Search
        </Link>
      </div>
    );
  }

  const images = property.images?.length ? property.images : [];
  const priceVal = property.listing_type === 'buy' ? property.asking_price : property.monthly_rent;
  const isFav = favouriteIds.has(property.id);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryFeedback('');
    try {
      if (property.listing_type === 'buy') {
        const res = await apiRequest<{ message: string }>('/api/inquiries/buying', {
          method: 'POST',
          body: JSON.stringify({
            property_id: property.id,
            buyer_name: name,
            buyer_email: email,
            buyer_phone: phone,
            offered_price: offer ? Number(offer) : null,
            message,
          }),
        });
        setInquiryFeedback(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/inquiries/rental', {
          method: 'POST',
          body: JSON.stringify({
            property_id: property.id,
            tenant_name: name,
            tenant_email: email,
            tenant_phone: phone,
            desired_move_in_date: moveInDate || null,
            lease_duration_months: Number(leaseMonths) || 12,
            offered_monthly_rent: offer ? Number(offer) : null,
            message,
          }),
        });
        setInquiryFeedback(res.message);
      }
    } catch (err: unknown) {
      setInquiryFeedback(err instanceof Error ? err.message : 'Failed to submit inquiry.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/properties/${property.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      setReportSuccess('Thank you. This listing has been flagged for administrator review.');
      setTimeout(() => setReportOpen(false), 1200);
    } catch {
      setReportSuccess('Could not submit report.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <Link to={`/${property.listing_type}`} className="text-brand-700 hover:underline">
            {property.listing_type === 'buy' ? 'Buy Property' : 'Rent Property'}
          </Link>
          <span className="text-slate-400">/</span>
          <span className="text-slate-600">{property.city}</span>
          <span className="text-slate-400">/</span>
          <span className="text-slate-900">{property.area}</span>
          {property.is_demo && (
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
              Demo Data
            </span>
          )}
          {property.is_third_party && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
              Third-Party Source: {property.original_source_name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {user && (
            <button
              onClick={() => toggleFavourite(property.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                isFav
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
              {isFav ? 'Saved' : 'Save'}
            </button>
          )}
          <button
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-rose-600"
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Report
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-8 lg:col-span-2">
          {/* Gallery */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="aspect-[16/9] w-full bg-slate-100">
              {images[activeImage] ? (
                <img
                  src={images[activeImage].image_url}
                  alt={property.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-400">No Image Provided</div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3">
                {images.map((img, i) => (
                  <button
                    key={img.id}
                    onClick={() => setActiveImage(i)}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 ${
                      i === activeImage ? 'border-brand-700' : 'border-transparent'
                    }`}
                  >
                    <img src={img.image_url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Core Details */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{property.title}</h1>
              <p className="text-2xl font-extrabold text-brand-800">
                {formatPKR(priceVal)}
                {property.listing_type === 'rent' && <span className="text-sm font-medium text-slate-500"> / month</span>}
              </p>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-brand-600" />
              {property.complete_address || `${property.housing_society || ''} ${property.area}, ${property.city}`}
            </p>

            {property.listing_type === 'rent' && property.security_deposit && (
              <p className="mt-2 inline-block rounded-lg bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                Security Deposit: {formatPKR(property.security_deposit)}
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Area Size</p>
                <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-900">
                  <Maximize2 className="h-4 w-4 text-brand-600" /> {property.size_value} {property.size_unit}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Bedrooms</p>
                <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-900">
                  <BedDouble className="h-4 w-4 text-brand-600" /> {property.bedrooms || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Bathrooms</p>
                <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-900">
                  <Bath className="h-4 w-4 text-brand-600" /> {property.bathrooms || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Condition</p>
                <p className="mt-0.5 text-sm font-bold capitalize text-slate-900">
                  {property.construction_status.replace('_', ' ')} • {property.is_furnished ? 'Furnished' : 'Unfurnished'}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-base font-bold text-slate-900">Description</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {property.description}
              </p>
            </div>

            {/* External Sources / Duplicate Grouped URLs */}
            {(property.original_listing_url || property.external_sources.length > 0) && (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-bold uppercase text-amber-900">Original Source Attribution</p>
                <div className="mt-2 space-y-1.5">
                  {property.original_listing_url && (
                    <a
                      href={property.original_listing_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 underline"
                    >
                      {property.original_source_name || 'External Portal'} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {property.external_sources.map((src) => (
                    <div key={src.id} className="text-xs text-amber-800">
                      <a href={src.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                        {src.source_name}: {src.external_url} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Property Price Estimation & Statutory Valuations */}
          {valuation && (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-brand-700" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Property Price Estimation & Statutory Valuations
                </h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-500">Advertised Asking / Rent</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">{valuation.advertised_price_formatted}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Price / Marla: <span className="font-bold">{formatPKR(valuation.price_per_marla)}</span> •
                    Price / Sq. Ft.: <span className="font-bold">{formatPKR(valuation.price_per_sqft)}</span>
                  </p>
                </div>

                <div className="rounded-2xl bg-brand-50 p-4 border border-brand-100">
                  <p className="text-xs font-bold text-brand-800">{valuation.market_valuation.category}</p>
                  <p className="mt-1 text-xl font-extrabold text-brand-900">
                    {valuation.market_valuation.estimated_total_formatted}
                  </p>
                  <p className="mt-1 text-[11px] text-brand-700">
                    Area Avg / Marla: {formatPKR(valuation.market_valuation.avg_area_price_per_marla)} ({valuation.market_valuation.comparable_count} comps)
                  </p>
                  <p className="mt-1 text-[10px] text-brand-700">Source: {valuation.market_valuation.source}</p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs font-bold text-slate-700">{valuation.dc_valuation.category}</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {valuation.dc_valuation.estimated_total_formatted}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Rate / Marla: {formatPKR(valuation.dc_valuation.rate_per_marla)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Source: {valuation.dc_valuation.source}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs font-bold text-slate-700">{valuation.fbr_valuation.category}</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {valuation.fbr_valuation.estimated_total_formatted}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Rate / Marla: {formatPKR(valuation.fbr_valuation.rate_per_marla)}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Source: {valuation.fbr_valuation.source}
                  </p>
                </div>
              </div>

              {valuation.historical_trends.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase text-slate-500">Recorded Price History</h3>
                  <div className="mt-2 space-y-1.5">
                    {valuation.historical_trends.map((h, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-700">{h.date} ({h.source})</span>
                        <span className="font-bold text-brand-800">{formatPKR(h.new_price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {valuation.similar_comparisons.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase text-slate-500">Similar Area Comparisons</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {valuation.similar_comparisons.map((comp) => (
                      <Link
                        key={comp.id}
                        to={`/properties/${comp.id}`}
                        className="rounded-xl border border-slate-200 p-3 text-xs hover:border-brand-600"
                      >
                        <p className="font-bold text-slate-900 line-clamp-1">{comp.title}</p>
                        <p className="text-brand-700 font-bold mt-0.5">{comp.price_formatted} • {comp.size_label}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-4 text-[11px] text-slate-500">{valuation.disclaimer}</p>
            </div>
          )}

          {/* Interactive Map & Nearby Amenities */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">Location Map & Nearby Amenities</h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  property.is_exact_location
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {property.is_exact_location ? 'Verified Exact Coordinates' : 'Approximate Area Location'}
              </span>
            </div>

            <div className="mt-4">
              <PropertyMap properties={[property]} heightClass="h-72" zoom={14} />
            </div>

            {property.nearby_amenities && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {property.nearby_amenities.schools && (
                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-slate-800">
                      <School className="h-4 w-4 text-brand-700" /> Nearby Schools
                    </p>
                    <ul className="mt-1.5 space-y-1 text-slate-600">
                      {property.nearby_amenities.schools.map((s) => <li key={s}>• {s}</li>)}
                    </ul>
                  </div>
                )}
                {property.nearby_amenities.hospitals && (
                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-slate-800">
                      <Hospital className="h-4 w-4 text-rose-600" /> Nearby Hospitals
                    </p>
                    <ul className="mt-1.5 space-y-1 text-slate-600">
                      {property.nearby_amenities.hospitals.map((h) => <li key={h}>• {h}</li>)}
                    </ul>
                  </div>
                )}
                {property.nearby_amenities.markets && (
                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-slate-800">
                      <ShoppingBag className="h-4 w-4 text-amber-600" /> Nearby Markets & Malls
                    </p>
                    <ul className="mt-1.5 space-y-1 text-slate-600">
                      {property.nearby_amenities.markets.map((m) => <li key={m}>• {m}</li>)}
                    </ul>
                  </div>
                )}
                {property.nearby_amenities.roads && (
                  <div className="rounded-xl bg-slate-50 p-3.5 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-slate-800">
                      <MapPin className="h-4 w-4 text-indigo-600" /> Major Roads & Access
                    </p>
                    <ul className="mt-1.5 space-y-1 text-slate-600">
                      {property.nearby_amenities.roads.map((r) => <li key={r}>• {r}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Owner Info & Buying/Rental Inquiry Form */}
        <div className="space-y-6">
          <div className="sticky top-20 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-extrabold text-slate-900">
              {property.listing_type === 'buy' ? 'Contact Seller / Submit Buying Inquiry' : 'Contact Owner / Rental Inquiry'}
            </h3>
            <div className="mt-3 rounded-2xl bg-slate-50 p-4 text-xs">
              <p className="font-bold text-slate-900">{property.owner_name || 'Verified Seller / Agent'}</p>
              {property.contact_phone && (
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-brand-700">
                  <Phone className="h-3.5 w-3.5" /> {property.contact_phone}
                </p>
              )}
            </div>

            <form onSubmit={handleInquirySubmit} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (+92 300 ...)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                type="number"
                value={offer}
                onChange={(e) => setOffer(e.target.value)}
                placeholder={property.listing_type === 'buy' ? 'Offered Price (PKR, optional)' : 'Offered Monthly Rent (PKR)'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              {property.listing_type === 'rent' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Move-in Date</label>
                    <input
                      type="date"
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Lease (Months)</label>
                    <input
                      type="number"
                      min="1"
                      value={leaseMonths}
                      onChange={(e) => setLeaseMonths(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              )}
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-brand-700 py-3 text-sm font-bold text-white shadow hover:bg-brand-800"
              >
                {property.listing_type === 'buy' ? 'Send Buying Inquiry' : 'Send Rental Inquiry'}
              </button>

              {inquiryFeedback && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {inquiryFeedback}
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleReportSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">Report This Listing</h3>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="wrong_price">Incorrect / Misleading Price</option>
              <option value="already_sold_rented">Already Sold or Rented</option>
              <option value="duplicate">Duplicate Listing</option>
              <option value="fake_listing">Suspected Fake Listing</option>
              <option value="spam">Spam</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide details for our moderation team..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            {reportSuccess && <p className="text-xs font-bold text-brand-700">{reportSuccess}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
