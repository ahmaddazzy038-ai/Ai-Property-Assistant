import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bath, BedDouble, ExternalLink, Heart, MapPin, Maximize2, CheckSquare, Square } from 'lucide-react';
import { Property } from '../types';
import { formatPKR } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const FALLBACK_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" fill="#e2e8f0"/><path d="M250 320 L400 180 L550 320 V420 H250 Z" fill="#047857" opacity="0.25"/><rect x="360" y="320" width="80" height="100" fill="#047857" opacity="0.45"/><text x="400" y="465" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#475569">Pakistan Property AI</text></svg>`
  );

interface PropertyCardProps {
  property: Property;
  onCompareToggle?: (property: Property) => void;
  isCompared?: boolean;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onCompareToggle,
  isCompared = false,
}) => {
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const isFav = favouriteIds.has(property.id);

  const primaryImg =
    property.images?.find((img) => img.is_primary)?.image_url ||
    property.images?.[0]?.image_url ||
    FALLBACK_IMAGE;

  const priceValue =
    property.listing_type === 'buy' ? property.asking_price : property.monthly_rent;

  const handleFavClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/auth');
      return;
    }
    await toggleFavourite(property.id);
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/properties/${property.id}`} className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={primaryImg}
          alt={property.title}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = FALLBACK_IMAGE;
          }}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm ${
              property.listing_type === 'buy' ? 'bg-brand-700' : 'bg-indigo-600'
            }`}
          >
            {property.listing_type === 'buy' ? 'For Sale' : 'For Rent'}
          </span>
          {property.is_featured && (
            <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              Featured
            </span>
          )}
          {property.is_demo && (
            <span className="rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
              Demo Data
            </span>
          )}
        </div>

        <button
          onClick={handleFavClick}
          title={isFav ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition ${
            isFav
              ? 'bg-rose-500 text-white'
              : 'bg-white/90 text-slate-700 hover:bg-white hover:text-rose-500'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
        </button>

        {property.is_third_party && property.original_source_name && (
          <div className="absolute bottom-2.5 left-3 rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            Source: {property.original_source_name}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-lg font-extrabold text-brand-800">
            {formatPKR(priceValue)}
            {property.listing_type === 'rent' && (
              <span className="text-xs font-medium text-slate-500"> / month</span>
            )}
          </p>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {property.property_type}
          </span>
        </div>

        <Link
          to={`/properties/${property.id}`}
          className="mt-1.5 line-clamp-1 text-sm font-bold text-slate-900 hover:text-brand-700"
        >
          {property.title}
        </Link>

        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 line-clamp-1">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" />
          {[property.housing_society, property.area, property.city].filter(Boolean).join(', ')}
        </p>

        <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
            {property.size_value} {property.size_unit}
          </span>
          {property.bedrooms > 0 && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="h-3.5 w-3.5 text-slate-400" />
              {property.bedrooms} Bed
            </span>
          )}
          {property.bathrooms > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bath className="h-3.5 w-3.5 text-slate-400" />
              {property.bathrooms} Bath
            </span>
          )}
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <Link
            to={`/properties/${property.id}`}
            className="inline-flex flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
          >
            View Details
          </Link>
          {property.original_listing_url && (
            <a
              href={property.original_listing_url}
              target="_blank"
              rel="noreferrer"
              title="Open original source listing"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {onCompareToggle && (
            <button
              onClick={() => onCompareToggle(property)}
              title="Compare price"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                isCompared
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isCompared ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
              Compare
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
