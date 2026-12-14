export interface PropertyImage {
  id: string;
  image_url: string;
  caption?: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface PriceHistoryEntry {
  id: string;
  price_type: string;
  old_price?: number | null;
  new_price: number;
  change_source: string;
  recorded_at: string;
}

export interface ExternalSourceLink {
  id: string;
  source_id: string;
  source_name?: string | null;
  external_url: string;
  raw_price?: number | null;
  collected_at: string;
}

export interface Property {
  id: string;
  owner_id?: string | null;
  title: string;
  slug?: string | null;
  description: string;
  listing_type: 'buy' | 'rent';
  property_type: string;
  city: string;
  area: string;
  housing_society?: string | null;
  complete_address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_exact_location: boolean;
  asking_price?: number | null;
  monthly_rent?: number | null;
  security_deposit?: number | null;
  currency: string;
  size_value: number;
  size_unit: 'Marla' | 'Kanal' | 'Sq. Ft.' | 'Sq. Yds.' | 'Acre';
  size_sqft?: number | null;
  size_marla?: number | null;
  bedrooms: number;
  bathrooms: number;
  is_furnished: boolean;
  construction_status: string;
  owner_name?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  availability_status: string;
  is_featured: boolean;
  is_third_party: boolean;
  is_demo: boolean;
  original_source_name?: string | null;
  original_listing_url?: string | null;
  duplicate_group_id?: string | null;
  duplicate_review_status?: string | null;
  views_count: number;
  collected_at?: string | null;
  created_at: string;
  updated_at: string;
  images: PropertyImage[];
  price_history: PriceHistoryEntry[];
  external_sources: ExternalSourceLink[];
  nearby_amenities?: {
    schools?: string[];
    hospitals?: string[];
    markets?: string[];
    roads?: string[];
  };
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: 'user' | 'agent' | 'admin';
  avatar_url?: string | null;
  city?: string | null;
  agency_name?: string | null;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
}

export interface ValuationData {
  property_id: string;
  listing_type: string;
  currency: string;
  advertised_price: number;
  advertised_price_formatted: string;
  price_per_marla: number | null;
  price_per_sqft: number | null;
  market_valuation: {
    category: string;
    estimated_total: number | null;
    estimated_total_formatted: string;
    avg_area_price_per_marla: number | null;
    comparable_count: number;
    source: string;
    last_updated: string;
  };
  dc_valuation: {
    category: string;
    rate_per_marla: number | null;
    estimated_total: number | null;
    estimated_total_formatted: string;
    source: string;
    last_updated: string;
  };
  fbr_valuation: {
    category: string;
    rate_per_marla: number | null;
    estimated_total: number | null;
    estimated_total_formatted: string;
    source: string;
    last_updated: string;
  };
  similar_comparisons: Array<{
    id: string;
    title: string;
    city: string;
    area: string;
    housing_society?: string | null;
    size_label: string;
    price: number;
    price_formatted: string;
    price_per_marla: number;
    listing_type: string;
  }>;
  historical_trends: Array<{
    date: string;
    price_type: string;
    old_price: number | null;
    new_price: number;
    source: string;
  }>;
  disclaimer: string;
}
