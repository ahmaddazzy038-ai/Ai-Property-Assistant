-- Pakistan Property AI - Initial PostgreSQL + PostGIS Schema
-- Compatible with Supabase Managed PostgreSQL

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. users (synced with auth.users or standalone)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'agent', 'admin')),
    avatar_url TEXT,
    city TEXT,
    agency_name TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    reset_token TEXT,
    reset_token_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. admin_users
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    admin_level TEXT NOT NULL DEFAULT 'moderator' CHECK (admin_level IN ('super_admin', 'moderator', 'data_reviewer')),
    permissions JSONB NOT NULL DEFAULT '{"approve_listings": true, "manage_sources": true, "review_duplicates": true, "manage_users": true}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. property_categories
CREATE TABLE IF NOT EXISTS public.property_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    parent_group TEXT NOT NULL CHECK (parent_group IN ('residential', 'commercial', 'plot', 'agricultural')),
    description TEXT,
    icon_name TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. property_locations
CREATE TABLE IF NOT EXISTS public.property_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    housing_society TEXT,
    full_address TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    geom GEOGRAPHY(Point, 4326),
    is_exact_coordinates BOOLEAN NOT NULL DEFAULT FALSE,
    nearby_amenities JSONB NOT NULL DEFAULT '{}'::jsonb,
    dc_rate_per_marla NUMERIC(15, 2),
    fbr_rate_per_marla NUMERIC(15, 2),
    avg_market_rate_per_marla NUMERIC(15, 2),
    valuation_source TEXT DEFAULT 'District Collector & FBR Statutory Tables',
    valuation_updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. property_sources
CREATE TABLE IF NOT EXISTS public.property_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    base_url TEXT NOT NULL,
    adapter_type TEXT NOT NULL CHECK (adapter_type IN ('official_api', 'partner_feed', 'rss_feed', 'adapter_pending_auth', 'direct_user')),
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    requires_authorization BOOLEAN NOT NULL DEFAULT TRUE,
    authorization_status TEXT NOT NULL DEFAULT 'pending_permission' CHECK (authorization_status IN ('authorized', 'pending_permission', 'local_feed', 'internal')),
    sync_interval_hours INTEGER NOT NULL DEFAULT 6,
    last_sync_at TIMESTAMPTZ,
    last_sync_status TEXT DEFAULT 'idle',
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. properties
CREATE TABLE IF NOT EXISTS public.properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    category_id UUID REFERENCES public.property_categories(id) ON DELETE SET NULL,
    location_id UUID REFERENCES public.property_locations(id) ON DELETE SET NULL,
    source_id UUID REFERENCES public.property_sources(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    slug TEXT UNIQUE,
    description TEXT NOT NULL,
    listing_type TEXT NOT NULL CHECK (listing_type IN ('buy', 'rent')),
    property_type TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    housing_society TEXT,
    complete_address TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    geom GEOGRAPHY(Point, 4326),
    is_exact_location BOOLEAN NOT NULL DEFAULT FALSE,
    asking_price NUMERIC(18, 2),
    monthly_rent NUMERIC(18, 2),
    security_deposit NUMERIC(18, 2),
    currency TEXT NOT NULL DEFAULT 'PKR',
    size_value NUMERIC(12, 2) NOT NULL,
    size_unit TEXT NOT NULL CHECK (size_unit IN ('Marla', 'Kanal', 'Sq. Ft.', 'Sq. Yds.', 'Acre')),
    size_sqft NUMERIC(14, 2),
    size_marla NUMERIC(14, 4),
    bedrooms INTEGER DEFAULT 0,
    bathrooms INTEGER DEFAULT 0,
    is_furnished BOOLEAN DEFAULT FALSE,
    construction_status TEXT DEFAULT 'new' CHECK (construction_status IN ('new', 'old', 'under_construction', 'plot')),
    owner_name TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    availability_status TEXT NOT NULL DEFAULT 'available' CHECK (availability_status IN ('available', 'sold', 'rented', 'unavailable')),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_third_party BOOLEAN NOT NULL DEFAULT FALSE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    original_source_name TEXT,
    original_listing_url TEXT,
    duplicate_group_id UUID,
    duplicate_review_status TEXT DEFAULT 'clean' CHECK (duplicate_review_status IN ('clean', 'merged', 'pending_review', 'confirmed_unique')),
    views_count INTEGER NOT NULL DEFAULT 0,
    collected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. property_images
CREATE TABLE IF NOT EXISTS public.property_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    storage_path TEXT,
    caption TEXT,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. external_source_listings
CREATE TABLE IF NOT EXISTS public.external_source_listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
    source_id UUID NOT NULL REFERENCES public.property_sources(id) ON DELETE CASCADE,
    external_id TEXT NOT NULL,
    external_url TEXT NOT NULL,
    raw_title TEXT NOT NULL,
    raw_price NUMERIC(18, 2),
    raw_listing_type TEXT CHECK (raw_listing_type IN ('buy', 'rent')),
    raw_location TEXT,
    raw_size TEXT,
    raw_description TEXT,
    raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    content_hash TEXT,
    availability_status TEXT NOT NULL DEFAULT 'available',
    duplicate_confidence NUMERIC(5, 4),
    duplicate_candidate_property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
    duplicate_status TEXT NOT NULL DEFAULT 'unique' CHECK (duplicate_status IN ('unique', 'auto_grouped', 'pending_review', 'dismissed')),
    collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (source_id, external_id)
);

-- 9. property_inquiries (buying inquiries)
CREATE TABLE IF NOT EXISTS public.property_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    buyer_name TEXT NOT NULL,
    buyer_email TEXT NOT NULL,
    buyer_phone TEXT NOT NULL,
    offered_price NUMERIC(18, 2),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. rental_inquiries
CREATE TABLE IF NOT EXISTS public.rental_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    tenant_name TEXT NOT NULL,
    tenant_email TEXT NOT NULL,
    tenant_phone TEXT NOT NULL,
    desired_move_in_date DATE,
    lease_duration_months INTEGER DEFAULT 12,
    offered_monthly_rent NUMERIC(18, 2),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'closed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. favourites
CREATE TABLE IF NOT EXISTS public.favourites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, property_id)
);

-- 12. price_history
CREATE TABLE IF NOT EXISTS public.price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    price_type TEXT NOT NULL CHECK (price_type IN ('asking_price', 'monthly_rent', 'estimated_market')),
    old_price NUMERIC(18, 2),
    new_price NUMERIC(18, 2) NOT NULL,
    change_source TEXT NOT NULL DEFAULT 'manual',
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. chat_conversations
CREATE TABLE IF NOT EXISTS public.chat_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    session_token TEXT NOT NULL,
    title TEXT DEFAULT 'Pakistan Property AI Search',
    context_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. chat_messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool')),
    content TEXT NOT NULL,
    matched_property_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    extracted_filters JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. reports
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    reporter_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL CHECK (reason IN ('fake_listing', 'wrong_price', 'already_sold_rented', 'duplicate', 'spam', 'other')),
    details TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
    reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. sync_jobs
CREATE TABLE IF NOT EXISTS public.sync_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID REFERENCES public.property_sources(id) ON DELETE SET NULL,
    job_type TEXT NOT NULL CHECK (job_type IN ('incremental', 'full_sync', 'manual_trigger')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'skipped')),
    records_collected INTEGER NOT NULL DEFAULT 0,
    records_updated INTEGER NOT NULL DEFAULT 0,
    duplicates_detected INTEGER NOT NULL DEFAULT 0,
    unavailable_marked INTEGER NOT NULL DEFAULT 0,
    retry_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- 17. agent_logs
CREATE TABLE IF NOT EXISTS public.agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sync_job_id UUID REFERENCES public.sync_jobs(id) ON DELETE CASCADE,
    source_id UUID REFERENCES public.property_sources(id) ON DELETE SET NULL,
    level TEXT NOT NULL DEFAULT 'INFO' CHECK (level IN ('DEBUG', 'INFO', 'WARNING', 'ERROR')),
    event_type TEXT NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Spatial & Search Indexes
CREATE INDEX IF NOT EXISTS idx_properties_city_type_status ON public.properties (city, listing_type, approval_status, availability_status);
CREATE INDEX IF NOT EXISTS idx_properties_asking_price ON public.properties (asking_price) WHERE listing_type = 'buy';
CREATE INDEX IF NOT EXISTS idx_properties_monthly_rent ON public.properties (monthly_rent) WHERE listing_type = 'rent';
CREATE INDEX IF NOT EXISTS idx_properties_size_marla ON public.properties (size_marla);
CREATE INDEX IF NOT EXISTS idx_properties_geom ON public.properties USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_locations_city_area ON public.property_locations (city, area, housing_society);
CREATE INDEX IF NOT EXISTS idx_locations_geom ON public.property_locations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_ext_listings_source_ext ON public.external_source_listings (source_id, external_id);
CREATE INDEX IF NOT EXISTS idx_price_history_prop ON public.price_history (property_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_agent_logs_job ON public.agent_logs (sync_job_id, created_at DESC);

-- Helper Trigger to keep PostGIS geom synced with lat/lng
CREATE OR REPLACE FUNCTION public.sync_property_geom()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_property_geom ON public.properties;
CREATE TRIGGER trg_sync_property_geom
BEFORE INSERT OR UPDATE ON public.properties
FOR EACH ROW EXECUTE FUNCTION public.sync_property_geom();
