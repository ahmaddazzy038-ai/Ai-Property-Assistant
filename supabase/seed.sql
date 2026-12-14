-- Pakistan Property AI - Initial Catalog & Source Seed for Supabase PostgreSQL

INSERT INTO public.property_categories (name, slug, parent_group, description, icon_name, sort_order) VALUES
('Houses', 'houses', 'residential', 'Independent houses, villas, and bungalows across Pakistan', 'Home', 1),
('Residential Plots', 'residential-plots', 'plot', 'Residential plots in approved housing societies', 'MapPin', 2),
('Commercial Plots', 'commercial-plots', 'plot', 'Prime commercial plots on main boulevards', 'Building', 3),
('Apartments', 'apartments', 'residential', 'Modern high-rise and luxury apartments', 'Building2', 4),
('Flats', 'flats', 'residential', 'Residential flats and upper/lower portions', 'Layers', 5),
('Shops', 'shops', 'commercial', 'Retail shops in plazas and commercial markets', 'Store', 6),
('Offices', 'offices', 'commercial', 'Corporate and IT office spaces', 'Briefcase', 7),
('Commercial Buildings', 'commercial-buildings', 'commercial', 'Full commercial plazas and buildings', 'Landmark', 8),
('Agricultural Land', 'agricultural-land', 'agricultural', 'Fertile farm and agricultural land', 'Trees', 9)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.property_sources (name, slug, base_url, adapter_type, is_enabled, requires_authorization, authorization_status, sync_interval_hours, config) VALUES
('Pakistan Property AI Direct', 'direct-user', 'https://pakistanpropertyai.pk', 'direct_user', TRUE, FALSE, 'internal', 6, '{"description": "Direct user & verified agent submissions"}'),
('Authorized Partner JSON Feed', 'partner-json-feed', 'http://localhost:8000/api/sources/sample-partner-feed', 'partner_feed', TRUE, FALSE, 'local_feed', 6, '{"description": "Modular authorized partner XML/JSON feed demonstrating live autonomous sync"}'),
('Zameen.com', 'zameen', 'https://www.zameen.com', 'adapter_pending_auth', FALSE, TRUE, 'pending_permission', 6, '{"requires": "ZAMEEN_API_KEY or ZAMEEN_FEED_URL", "compliance": "No anti-bot bypass; activates automatically when authorized API/feed is configured"}'),
('Graana.com', 'graana', 'https://www.graana.com', 'adapter_pending_auth', FALSE, TRUE, 'pending_permission', 6, '{"requires": "GRAANA_API_KEY or GRAANA_FEED_URL", "compliance": "Official partner feed required"}'),
('OLX Pakistan', 'olx-pk', 'https://www.olx.com.pk', 'adapter_pending_auth', FALSE, TRUE, 'pending_permission', 6, '{"requires": "OLX_PK_PARTNER_TOKEN", "compliance": "Authorized partner API required"}'),
('Ilaan.com', 'ilaan', 'https://www.ilaan.com', 'adapter_pending_auth', FALSE, TRUE, 'pending_permission', 6, '{"requires": "ILAAN_FEED_URL", "compliance": "Authorized feed URL required"}'),
('JagahOnline.com', 'jagahonline', 'https://www.jagahonline.com', 'adapter_pending_auth', FALSE, TRUE, 'pending_permission', 6, '{"requires": "JAGAHONLINE_FEED_URL", "compliance": "Authorized feed URL required"}')
ON CONFLICT (slug) DO NOTHING;
