-- Pakistan Property AI - Row Level Security (RLS) & Supabase Storage Configuration

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_source_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: is current auth user an admin?
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.users u
        JOIN public.admin_users a ON a.user_id = u.id
        WHERE u.auth_user_id = auth.uid() AND u.role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Public read access for approved, available listings and catalog tables
CREATE POLICY "Public can read categories" ON public.property_categories FOR SELECT USING (TRUE);
CREATE POLICY "Public can read locations" ON public.property_locations FOR SELECT USING (TRUE);
CREATE POLICY "Public can read enabled sources" ON public.property_sources FOR SELECT USING (TRUE);
CREATE POLICY "Public can read approved properties" ON public.properties
    FOR SELECT USING (approval_status = 'approved' OR owner_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()) OR public.is_admin());
CREATE POLICY "Public can read property images" ON public.property_images FOR SELECT USING (TRUE);
CREATE POLICY "Public can read price history" ON public.price_history FOR SELECT USING (TRUE);

-- Users policies
CREATE POLICY "Users read own profile" ON public.users
    FOR SELECT USING (auth_user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.users
    FOR UPDATE USING (auth_user_id = auth.uid() OR public.is_admin());

-- Properties write policies
CREATE POLICY "Authenticated users insert properties" ON public.properties
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Owners or admins update properties" ON public.properties
    FOR UPDATE USING (owner_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()) OR public.is_admin());
CREATE POLICY "Owners or admins delete properties" ON public.properties
    FOR DELETE USING (owner_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()) OR public.is_admin());

-- Favourites policies
CREATE POLICY "Users manage own favourites" ON public.favourites
    FOR ALL USING (user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()));

-- Inquiries policies
CREATE POLICY "Users read own buying inquiries" ON public.property_inquiries
    FOR SELECT USING (
        user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())
        OR property_id IN (SELECT id FROM public.properties WHERE owner_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()))
        OR public.is_admin()
    );
CREATE POLICY "Anyone can create buying inquiry" ON public.property_inquiries FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "Users read own rental inquiries" ON public.rental_inquiries
    FOR SELECT USING (
        user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())
        OR property_id IN (SELECT id FROM public.properties WHERE owner_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()))
        OR public.is_admin()
    );
CREATE POLICY "Anyone can create rental inquiry" ON public.rental_inquiries FOR INSERT WITH CHECK (TRUE);

-- Reports policies
CREATE POLICY "Users can submit reports" ON public.reports FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admins read/manage reports" ON public.reports FOR ALL USING (public.is_admin());

-- Admin-only tables
CREATE POLICY "Admins manage admin_users" ON public.admin_users FOR ALL USING (public.is_admin());
CREATE POLICY "Admins manage sources" ON public.property_sources FOR ALL USING (public.is_admin());
CREATE POLICY "Admins manage external listings" ON public.external_source_listings FOR ALL USING (public.is_admin());
CREATE POLICY "Admins manage sync jobs" ON public.sync_jobs FOR ALL USING (public.is_admin());
CREATE POLICY "Admins read agent logs" ON public.agent_logs FOR SELECT USING (public.is_admin());

-- Supabase Storage Bucket for Property Images
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read property images storage" ON storage.objects
    FOR SELECT USING (bucket_id = 'property-images');
CREATE POLICY "Authenticated upload property images storage" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'property-images' AND auth.role() = 'authenticated');
