import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Check,
  Database,
  GitMerge,
  Layers,
  Play,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatPKR } from '../lib/api';
import { Property } from '../types';

type AdminTab = 'moderation' | 'sources' | 'duplicates' | 'reports' | 'users' | 'categories';

interface OverviewStats {
  total_users: number;
  total_properties: number;
  properties_for_sale: number;
  properties_for_rent: number;
  pending_approvals: number;
  rejected_listings: number;
  approved_listings: number;
  duplicate_reviews_pending: number;
  open_reports: number;
  total_views: number;
  city_breakdown: Array<{ city: string; count: number }>;
}

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('moderation');
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [listings, setListings] = useState<Property[]>([]);
  const [sources, setSources] = useState<Array<{ id: string; name: string; slug: string; adapter_type: string; is_enabled: boolean; authorization_status: string; last_sync_at?: string; last_sync_status: string }>>([]);
  const [syncJobs, setSyncJobs] = useState<Array<{ id: string; source_name: string; job_type: string; status: string; records_collected: number; records_updated: number; duplicates_detected: number; error_message?: string; started_at: string }>>([]);
  const [agentLogs, setAgentLogs] = useState<Array<{ id: string; level: string; event_type: string; message: string; created_at: string }>>([]);
  const [duplicates, setDuplicates] = useState<Array<{ id: string; source_name: string; external_url: string; raw_title: string; raw_price?: number; raw_location?: string; raw_size?: string; duplicate_confidence?: number; duplicate_status: string; candidate_property?: { id: string; title: string; city: string; area: string; asking_price?: number; monthly_rent?: number } }>>([]);
  const [reports, setReports] = useState<Array<{ id: string; property_id: string; property_title: string; reason: string; details?: string; status: string }>>([]);
  const [usersList, setUsersList] = useState<Array<{ id: string; full_name: string; email: string; role: string; city?: string; is_active: boolean }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; slug: string; parent_group: string }>>([]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatGroup, setNewCatGroup] = useState('residential');
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [feedSourceSlug, setFeedSourceSlug] = useState('partner-json-feed');
  const [feedPayloadText, setFeedPayloadText] = useState(
    JSON.stringify(
      {
        listings: [
          {
            external_id: 'partner-import-101',
            external_url: 'https://partner-feed.example.pk/listings/partner-import-101',
            title: '10 Marla Designer House in DHA Phase 5 Lahore',
            description: 'Authorized partner feed import: 10 Marla modern house with 4 bedrooms and lawn.',
            listing_type: 'buy',
            property_type: 'Houses',
            city: 'Lahore',
            area: 'DHA Defence',
            housing_society: 'DHA Phase 5',
            price: '4.25 Crore',
            size: '10 Marla',
            bedrooms: 4,
            bathrooms: 5,
            images: ['/uploads/stock/9fe0e6e1b3b2.jpg'],
          },
        ],
      },
      null,
      2
    )
  );

  const loadAdminData = async () => {
    try {
      const [ov, lst, src, jobs, logs, dups, reps, usrs, catMeta] = await Promise.all([
        apiRequest<OverviewStats>('/api/admin/overview'),
        apiRequest<Property[]>('/api/admin/listings'),
        apiRequest<typeof sources>('/api/admin/sources'),
        apiRequest<typeof syncJobs>('/api/admin/agent/jobs'),
        apiRequest<typeof agentLogs>('/api/admin/agent/logs'),
        apiRequest<typeof duplicates>('/api/admin/duplicates'),
        apiRequest<typeof reports>('/api/admin/reports'),
        apiRequest<typeof usersList>('/api/admin/users'),
        apiRequest<{ categories: typeof categories }>('/api/properties/meta/catalog'),
      ]);
      setOverview(ov);
      setListings(lst);
      setSources(src);
      setSyncJobs(jobs);
      setAgentLogs(logs);
      setDuplicates(dups);
      setReports(reps);
      setUsersList(usrs);
      setCategories(catMeta.categories);
    } catch {
      // ignore if non-admin
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">Administrator Access Required</h1>
        <p className="mt-1 text-sm text-slate-500">
          Please log in with an administrator account to access moderation, duplicate review, and sync telemetry.
        </p>
        <Link to="/auth" className="mt-5 inline-block rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-bold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  const handleModerate = async (id: string, approval_status: 'approved' | 'rejected') => {
    const rejection_reason =
      approval_status === 'rejected' ? prompt('Reason for rejection (optional):') || 'Did not meet guidelines' : null;
    await apiRequest(`/api/admin/listings/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ approval_status, rejection_reason }),
    });
    await loadAdminData();
  };

  const handleToggleFeatured = async (p: Property) => {
    await apiRequest(`/api/admin/listings/${p.id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ approval_status: p.approval_status, is_featured: !p.is_featured }),
    });
    await loadAdminData();
  };

  const handleTriggerSync = async (jobType: 'incremental' | 'full_sync' = 'incremental') => {
    setSyncRunning(true);
    setSyncNotice('');
    try {
      const res = await apiRequest<{ results: Array<{ source: string; status: string }> }>(
        `/api/admin/agent/sync?job_type=${jobType}`,
        { method: 'POST' }
      );
      setSyncNotice(`Sync finished: ${JSON.stringify(res.results)}`);
      await loadAdminData();
    } catch (err: unknown) {
      setSyncNotice(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncRunning(false);
    }
  };

  const handleImportPartnerFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncRunning(true);
    setSyncNotice('');
    try {
      const res = await apiRequest<{ result: Record<string, unknown> }>('/api/admin/agent/import-feed', {
        method: 'POST',
        body: JSON.stringify({ source_slug: feedSourceSlug, raw_payload: feedPayloadText }),
      });
      setSyncNotice(`Partner feed imported cleanly: ${JSON.stringify(res.result)}`);
      await loadAdminData();
    } catch (err: unknown) {
      setSyncNotice(err instanceof Error ? err.message : 'Partner feed import failed.');
    } finally {
      setSyncRunning(false);
    }
  };

  const handleDuplicateResolve = async (extId: string, action: 'merge' | 'dismiss') => {
    await apiRequest(`/api/admin/duplicates/${extId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await loadAdminData();
  };

  const handleReportStatus = async (reportId: string, statusVal: string) => {
    await apiRequest(`/api/admin/reports/${reportId}?status_val=${statusVal}`, { method: 'PATCH' });
    await loadAdminData();
  };

  const handleToggleUser = async (uid: string) => {
    await apiRequest(`/api/admin/users/${uid}/toggle-active`, { method: 'PATCH' });
    await loadAdminData();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCatName, slug: newCatSlug, parent_group: newCatGroup }),
    });
    setNewCatName('');
    setNewCatSlug('');
    await loadAdminData();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Control Center</h1>
          <p className="text-sm text-slate-500">
            Moderation, autonomous collection agent telemetry, duplicate resolution & analytics
          </p>
        </div>
        <button
          onClick={() => handleTriggerSync('incremental')}
          disabled={syncRunning}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {syncRunning ? 'Running Collection Agent...' : 'Run Collection Agent Sync Now'}
        </button>
      </div>

      {syncNotice && (
        <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs font-semibold text-brand-900">
          {syncNotice}
        </div>
      )}

      {/* KPI Metrics */}
      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
          {[
            { label: 'Total Users', value: overview.total_users },
            { label: 'Total Properties', value: overview.total_properties },
            { label: 'For Sale / For Rent', value: `${overview.properties_for_sale} / ${overview.properties_for_rent}` },
            { label: 'Pending Approvals', value: overview.pending_approvals, alert: overview.pending_approvals > 0 },
            { label: 'Duplicates / Reports', value: `${overview.duplicate_reviews_pending} / ${overview.open_reports}` },
          ].map((k) => (
            <div
              key={k.label}
              className={`rounded-2xl border p-4 shadow-sm ${
                k.alert ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'
              }`}
            >
              <p className="text-[11px] font-bold uppercase text-slate-500">{k.label}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'moderation', label: 'Listings Moderation', icon: Layers },
          { id: 'sources', label: 'Sources & Sync Agent', icon: Activity },
          { id: 'duplicates', label: `Duplicate Queue (${duplicates.length})`, icon: GitMerge },
          { id: 'reports', label: `Reports (${reports.length})`, icon: AlertTriangle },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'categories', label: 'Categories', icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as AdminTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'moderation' && (
          <div className="space-y-3">
            {listings.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase">
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        p.approval_status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.approval_status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.approval_status}
                    </span>
                    <span className="text-slate-500">{p.listing_type} • {p.city}</span>
                    {p.is_demo && <span className="text-slate-400">DEMO</span>}
                  </div>
                  <Link to={`/properties/${p.id}`} className="mt-1 block text-sm font-bold text-slate-900 hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {formatPKR(p.listing_type === 'buy' ? p.asking_price : p.monthly_rent)} • {p.size_value} {p.size_unit}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleToggleFeatured(p)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      p.is_featured ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {p.is_featured ? 'Featured ★' : 'Feature'}
                  </button>
                  <button
                    onClick={() => handleModerate(p.id, 'approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleModerate(p.id, 'rejected')}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'sources' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900">External Property Data Sources</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleTriggerSync('incremental')}
                    disabled={syncRunning}
                    className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Incremental Sync (6h)
                  </button>
                  <button
                    onClick={() => handleTriggerSync('full_sync')}
                    disabled={syncRunning}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Full Sync (24h)
                  </button>
                </div>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-2 pr-3">Source</th>
                      <th className="py-2 pr-3">Adapter Type</th>
                      <th className="py-2 pr-3">Auth Status</th>
                      <th className="py-2 pr-3">Last Sync</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sources.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">{s.name}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{s.adapter_type}</td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold">{s.authorization_status}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-500">
                          {s.last_sync_at ? new Date(s.last_sync_at).toLocaleString() : 'Never'}
                        </td>
                        <td className="py-2.5 font-bold text-brand-700">{s.last_sync_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-extrabold text-slate-900">Sync Jobs History</h3>
                <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
                  {syncJobs.map((j) => (
                    <div key={j.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{j.source_name} ({j.job_type})</span>
                        <span className="uppercase text-brand-700">{j.status}</span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        Collected: {j.records_collected} • Updated: {j.records_updated} • Duplicates: {j.duplicates_detected}
                      </p>
                      {j.error_message && <p className="mt-1 text-amber-700">{j.error_message}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-extrabold text-slate-900">Background Agent Logs</h3>
                <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
                  {agentLogs.map((l) => (
                    <div key={l.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <span className="font-bold text-slate-800">[{l.level}] {l.event_type}:</span>{' '}
                      <span className="text-slate-600">{l.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Authorized Partner JSON / RSS Feed Importer */}
            <form onSubmit={handleImportPartnerFeed} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Ingest Authorized Partner Feed (JSON / RSS-XML)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Parses PKR Crore/Lakh prices & Marla/Kanal sizes, auto-geocodes missing locations, caches permitted images, and runs duplicate detection.
                  </p>
                </div>
                <select
                  value={feedSourceSlug}
                  onChange={(e) => setFeedSourceSlug(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold"
                >
                  {sources.filter((s) => s.slug !== 'direct-user').map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={7}
                value={feedPayloadText}
                onChange={(e) => setFeedPayloadText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={syncRunning}
                className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                {syncRunning ? 'Processing Feed...' : 'Run Agent Pipeline on Feed'}
              </button>
            </form>
          </div>
        )}

        {tab === 'duplicates' && (
          <div className="space-y-4">
            {duplicates.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No duplicate matches queued.
              </div>
            ) : (
              duplicates.map((d) => (
                <div key={d.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                      {d.duplicate_status} • Confidence: {d.duplicate_confidence ? `${(d.duplicate_confidence * 100).toFixed(0)}%` : 'N/A'}
                    </span>
                    <span className="text-xs text-slate-500">Source: {d.source_name}</span>
                  </div>
                  <div className="mt-3 grid gap-4 md:grid-cols-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="font-bold text-slate-500 uppercase">Incoming External Listing</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{d.raw_title}</p>
                      <p className="text-slate-600">{d.raw_location} • {d.raw_size} • {formatPKR(d.raw_price)}</p>
                    </div>
                    {d.candidate_property && (
                      <div className="rounded-xl bg-brand-50 p-3">
                        <p className="font-bold text-brand-800 uppercase">Matched Existing Record</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">{d.candidate_property.title}</p>
                        <p className="text-slate-600">
                          {d.candidate_property.area}, {d.candidate_property.city} •{' '}
                          {formatPKR(d.candidate_property.asking_price || d.candidate_property.monthly_rent)}
                        </p>
                      </div>
                    )}
                  </div>
                  {d.duplicate_status === 'pending_review' && (
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => handleDuplicateResolve(d.id, 'merge')}
                        className="rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Approve Merge & Preserve Source URL
                      </button>
                      <button
                        onClick={() => handleDuplicateResolve(d.id, 'dismiss')}
                        className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700"
                      >
                        Confirm Unique (Keep Separate)
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reports' && (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No reported listings.
              </div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{r.property_title}</p>
                    <p className="text-slate-600">Reason: {r.reason} — {r.details}</p>
                    <p className="mt-1 font-bold uppercase text-brand-700">Status: {r.status}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleReportStatus(r.id, 'resolved')} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white">
                      Resolve
                    </button>
                    <button onClick={() => handleReportStatus(r.id, 'dismissed')} className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold">
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'users' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">{u.full_name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                    <td className="py-2.5 pr-3 uppercase font-semibold">{u.role}</td>
                    <td className="py-2.5 pr-3 font-bold">{u.is_active ? 'Active' : 'Disabled'}</td>
                    <td className="py-2.5">
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => handleToggleUser(u.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold hover:bg-slate-50"
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'categories' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-extrabold text-slate-900">Active Property Categories</h3>
              <ul className="mt-3 space-y-2 text-xs">
                {categories.map((c) => (
                  <li key={c.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 font-semibold">
                    <span>{c.name}</span>
                    <span className="uppercase text-slate-500">{c.parent_group}</span>
                  </li>
                ))}
              </ul>
            </div>
            <form onSubmit={handleAddCategory} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
              <h3 className="text-sm font-extrabold text-slate-900">Add Property Category</h3>
              <input required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Category Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <input required value={newCatSlug} onChange={(e) => setNewCatSlug(e.target.value)} placeholder="slug-name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select value={newCatGroup} onChange={(e) => setNewCatGroup(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="plot">Plot</option>
                <option value="agricultural">Agricultural</option>
              </select>
              <button type="submit" className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white">
                Add Category
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
