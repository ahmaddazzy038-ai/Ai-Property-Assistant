import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { CheckCircle2, ImagePlus, MapPin, Upload } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Property } from '../types';
import { useAuth } from '../context/AuthContext';
import { PropertyMap } from '../components/PropertyMap';

const CITIES = [
  'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad',
  'Multan', 'Peshawar', 'Quetta', 'Gujranwala', 'Sialkot',
];

const CATEGORIES = [
  'Houses', 'Residential Plots', 'Commercial Plots', 'Apartments',
  'Flats', 'Shops', 'Offices', 'Commercial Buildings', 'Agricultural Land',
];

export const ListPropertyPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [listingType, setListingType] = useState<'buy' | 'rent'>('buy');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [propertyType, setPropertyType] = useState('Houses');
  const [city, setCity] = useState('Lahore');
  const [area, setArea] = useState('');
  const [housingSociety, setHousingSociety] = useState('');
  const [completeAddress, setCompleteAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>({ lat: 31.4697, lng: 74.4559 });
  const [isExactLocation, setIsExactLocation] = useState(true);
  const [sizeValue, setSizeValue] = useState('5');
  const [sizeUnit, setSizeUnit] = useState<'Marla' | 'Kanal' | 'Sq. Ft.' | 'Sq. Yds.' | 'Acre'>('Marla');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('3');
  const [isFurnished, setIsFurnished] = useState(false);
  const [constructionStatus, setConstructionStatus] = useState('new');
  const [askingPrice, setAskingPrice] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [securityDeposit, setSecurityDeposit] = useState('');
  const [ownerName, setOwnerName] = useState(user?.full_name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (user && !isEdit) {
      setOwnerName((v) => v || user.full_name);
      setContactPhone((v) => v || user.phone || '');
      setContactEmail((v) => v || user.email);
    }
  }, [user, isEdit]);

  useEffect(() => {
    if (!id) return;
    apiRequest<Property>(`/api/properties/${id}`)
      .then((p) => {
        setListingType(p.listing_type);
        setTitle(p.title);
        setDescription(p.description);
        setPropertyType(p.property_type);
        setCity(p.city);
        setArea(p.area);
        setHousingSociety(p.housing_society || '');
        setCompleteAddress(p.complete_address || '');
        if (p.latitude && p.longitude) setCoords({ lat: p.latitude, lng: p.longitude });
        setIsExactLocation(p.is_exact_location);
        setSizeValue(String(p.size_value));
        setSizeUnit(p.size_unit);
        setBedrooms(String(p.bedrooms));
        setBathrooms(String(p.bathrooms));
        setIsFurnished(p.is_furnished);
        setConstructionStatus(p.construction_status);
        setAskingPrice(p.asking_price ? String(p.asking_price) : '');
        setMonthlyRent(p.monthly_rent ? String(p.monthly_rent) : '');
        setSecurityDeposit(p.security_deposit ? String(p.security_deposit) : '');
        setOwnerName(p.owner_name || '');
        setContactPhone(p.contact_phone || '');
        setContactEmail(p.contact_email || '');
        setImageUrls(p.images.map((i) => i.image_url));
      })
      .catch((err: Error) => setError(err.message));
  }, [id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-extrabold text-slate-900">Sign In to List Your Property</h1>
          <p className="mt-2 text-sm text-slate-600">
            Registered sellers, homeowners, and real estate agents can upload listings, photos,
            and manage inquiries from their dashboard.
          </p>
          <Link
            to="/auth"
            className="mt-6 inline-block rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white hover:bg-brand-800"
          >
            Login / Register Now
          </Link>
        </div>
      </div>
    );
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append('files', f));
      const res = await apiRequest<{ images: Array<{ image_url: string }> }>('/api/uploads/images', {
        method: 'POST',
        body: formData,
      });
      setImageUrls((prev) => [...prev, ...res.images.map((i) => i.image_url)]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        title,
        description,
        listing_type: listingType,
        property_type: propertyType,
        city,
        area,
        housing_society: housingSociety || null,
        complete_address: completeAddress || null,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        is_exact_location: isExactLocation,
        asking_price: listingType === 'buy' ? Number(askingPrice) : null,
        monthly_rent: listingType === 'rent' ? Number(monthlyRent) : null,
        security_deposit: listingType === 'rent' && securityDeposit ? Number(securityDeposit) : null,
        size_value: Number(sizeValue),
        size_unit: sizeUnit,
        bedrooms: Number(bedrooms) || 0,
        bathrooms: Number(bathrooms) || 0,
        is_furnished: isFurnished,
        construction_status: constructionStatus,
        owner_name: ownerName,
        contact_phone: contactPhone,
        contact_email: contactEmail,
        image_urls: imageUrls,
      };

      if (isEdit && id) {
        await apiRequest(`/api/properties/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('Property listing updated successfully.');
      } else {
        await apiRequest('/api/properties', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccessMsg(
          'Property submitted successfully! It is now in Pending Admin Approval status and visible in your User Dashboard.'
        );
      }
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isEdit ? 'Edit Your Property Listing' : 'Sell or Rent Your Property'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          New submissions undergo quick administrator approval before appearing publicly in search results.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Listing Purpose */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setListingType('buy')}
              className={`flex-1 rounded-xl border py-3 text-sm font-bold ${
                listingType === 'buy'
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              For Sale
            </button>
            <button
              type="button"
              onClick={() => setListingType('rent')}
              className={`flex-1 rounded-xl border py-3 text-sm font-bold ${
                listingType === 'rent'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              For Rent
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">Property Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 5 Marla Brand New House in Bahria Town Lahore"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Property Category *</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">City *</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Area / Sector *</label>
              <input
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. DHA Defence, Raiwind Road, Sector F-10"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Housing Society</label>
              <input
                value={housingSociety}
                onChange={(e) => setHousingSociety(e.target.value)}
                placeholder="e.g. DHA Phase 6, Lake City"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">Complete Address</label>
              <input
                value={completeAddress}
                onChange={(e) => setCompleteAddress(e.target.value)}
                placeholder="House/Plot #, Street, Block, Phase"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Pricing */}
            {listingType === 'buy' ? (
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-600">Asking Price (PKR) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={askingPrice}
                  onChange={(e) => setAskingPrice(e.target.value)}
                  placeholder="e.g. 12500000 for 1.25 Crore"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="text-xs font-bold text-slate-600">Monthly Rent (PKR) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                    placeholder="e.g. 85000"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Security Deposit (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    value={securityDeposit}
                    onChange={(e) => setSecurityDeposit(e.target.value)}
                    placeholder="e.g. 170000"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            )}

            {/* Size & Specs */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-600">Size *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={sizeValue}
                  onChange={(e) => setSizeValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Unit</label>
                <select
                  value={sizeUnit}
                  onChange={(e) => setSizeUnit(e.target.value as typeof sizeUnit)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2.5 text-sm"
                >
                  <option value="Marla">Marla</option>
                  <option value="Kanal">Kanal</option>
                  <option value="Sq. Ft.">Sq. Ft.</option>
                  <option value="Sq. Yds.">Sq. Yds.</option>
                  <option value="Acre">Acre</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-600">Bedrooms</label>
                <input
                  type="number"
                  min="0"
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Bathrooms</label>
                <input
                  type="number"
                  min="0"
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600">Construction Status</label>
              <select
                value={constructionStatus}
                onChange={(e) => setConstructionStatus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="new">New Construction</option>
                <option value="old">Old Construction</option>
                <option value="under_construction">Under Construction</option>
                <option value="plot">Plot / Land</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="furnished-chk"
                type="checkbox"
                checked={isFurnished}
                onChange={(e) => setIsFurnished(e.target.checked)}
                className="h-4 w-4 accent-brand-700"
              />
              <label htmlFor="furnished-chk" className="text-sm font-semibold text-slate-700">
                Furnished Property
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-600">Property Description *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe features, floor plan, utilities, nearby landmarks..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            {/* Map Pin Picker */}
            <div className="sm:col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <MapPin className="h-4 w-4 text-brand-700" /> Map Location Pin ({coords?.lat}, {coords?.lng})
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={isExactLocation}
                    onChange={(e) => setIsExactLocation(e.target.checked)}
                    className="accent-brand-700"
                  />
                  Exact verified coordinates
                </label>
              </div>
              <PropertyMap
                interactivePick
                pickedCoords={coords}
                onPickCoords={(lat, lng) => setCoords({ lat, lng })}
                heightClass="h-64"
                zoom={12}
              />
            </div>

            {/* Real Image Upload */}
            <div className="sm:col-span-2 space-y-3">
              <label className="block text-xs font-bold text-slate-600">Property Photos (Real Multipart Upload)</label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-sm font-semibold text-slate-600 hover:border-brand-600 hover:text-brand-800">
                <Upload className="h-5 w-5" />
                {uploading ? 'Uploading images...' : 'Click to upload JPG / PNG / WebP property images'}
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              {imageUrls.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {imageUrls.map((url, idx) => (
                    <div key={idx} className="relative h-20 w-28 overflow-hidden rounded-xl border border-slate-200">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1 top-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contact Info */}
            <div>
              <label className="text-xs font-bold text-slate-600">Owner / Agent Name *</label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Contact Phone *</label>
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {error && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p>}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 py-3.5 text-sm font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50"
          >
            <ImagePlus className="h-4 w-4" />
            {submitting ? 'Saving Listing...' : isEdit ? 'Update Property' : 'Submit Property for Approval'}
          </button>
        </form>
      </div>
    </div>
  );
};
