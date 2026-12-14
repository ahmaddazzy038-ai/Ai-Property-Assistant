import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Heart, Home, Inbox, PlusCircle, Settings, Trash2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatPKR } from '../lib/api';
import { Property } from '../types';
import { PropertyCard } from '../components/PropertyCard';

type DashTab = 'listings' | 'favourites' | 'inquiries' | 'profile';

export const UserDashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<DashTab>('listings');
  const [myListings, setMyListings] = useState<Property[]>([]);
  const [favourites, setFavourites] = useState<Property[]>([]);
  const [inquiries, setInquiries] = useState<{
    buying_inquiries: Array<{ id: string; property_id: string; property_title: string; city: string; offered_price?: number; message: string; status: string; created_at: string }>;
    rental_inquiries: Array<{ id: string; property_id: string; property_title: string; city: string; offered_monthly_rent?: number; lease_duration_months: number; message: string; status: string; created_at: string }>;
  }>({ buying_inquiries: [], rental_inquiries: [] });

  // Profile form
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [agencyName, setAgencyName] = useState(user?.agency_name || '');
  const [profileMsg, setProfileMsg] = useState('');

  const loadAll = async () => {
    try {
      const [l, f, inq] = await Promise.all([
        apiRequest<Property[]>('/api/properties/my/listings'),
        apiRequest<Property[]>('/api/inquiries/favourites'),
        apiRequest<typeof inquiries>('/api/inquiries/my'),
      ]);
      setMyListings(l);
      setFavourites(f);
      setInquiries(inq);
    } catch {
      // ignore if unauthenticated
    }
  };

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone || '');
      setCity(user.city || '');
      setAgencyName(user.agency_name || '');
      loadAll();
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-lg font-bold text-slate-800">Please log in to access your dashboard.</p>
        <Link to="/auth" className="mt-4 inline-block rounded-xl bg-brand-700 px-6 py-3 text-sm font-bold text-white">
          Login / Register
        </Link>
      </div>
    );
  }

  const handleDeleteListing = async (id: string) => {
    if (!confirm('Delete this property listing permanently?')) return;
    await apiRequest(`/api/properties/${id}`, { method: 'DELETE' });
    setMyListings((prev) => prev.filter((p) => p.id !== id));
  };

  const handleMarkStatus = async (id: string, availability_status: string) => {
    const updated = await apiRequest<Property>(`/api/properties/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ availability_status }),
    });
    setMyListings((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify({ full_name: fullName, phone, city, agency_name: agencyName }),
    });
    await refreshUser();
    setProfileMsg('Profile and account settings updated.');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700 text-white">
            <UserIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{user.full_name}</h1>
            <p className="text-xs text-slate-500">
              {user.email} • Role: <span className="font-bold uppercase">{user.role}</span>
            </p>
          </div>
        </div>
        <Link
          to="/list-property"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-800"
        >
          <PlusCircle className="h-4 w-4" /> Post New Property
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'listings', label: `My Listed Properties (${myListings.length})`, icon: Home },
          { id: 'favourites', label: `Favourites (${favourites.length})`, icon: Heart },
          {
            id: 'inquiries',
            label: `My Inquiries (${inquiries.buying_inquiries.length + inquiries.rental_inquiries.length})`,
            icon: Inbox,
          },
          { id: 'profile', label: 'My Profile & Settings', icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as DashTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === 'listings' && (
          <div className="space-y-4">
            {myListings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                You haven’t posted any properties yet. Click “Post New Property” to submit your first listing.
              </div>
            ) : (
              myListings.map((p) => {
                const priceVal = p.listing_type === 'buy' ? p.asking_price : p.monthly_rent;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            p.approval_status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.approval_status === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.approval_status}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          {p.availability_status}
                        </span>
                      </div>
                      <Link to={`/properties/${p.id}`} className="mt-1.5 block text-base font-bold text-slate-900 hover:text-brand-700">
                        {p.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {p.area}, {p.city} • {formatPKR(priceVal)} • {p.size_value} {p.size_unit}
                      </p>
                      {p.rejection_reason && (
                        <p className="mt-1 text-xs font-semibold text-rose-600">Rejection reason: {p.rejection_reason}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={p.availability_status}
                        onChange={(e) => handleMarkStatus(p.id, e.target.value)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="available">Available</option>
                        <option value="sold">Sold</option>
                        <option value="rented">Rented</option>
                      </select>
                      <Link
                        to={`/edit-property/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </Link>
                      <button
                        onClick={() => handleDeleteListing(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'favourites' && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {favourites.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                No favourite properties saved yet.
              </p>
            ) : (
              favourites.map((p) => <PropertyCard key={p.id} property={p} />)
            )}
          </div>
        )}

        {tab === 'inquiries' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-extrabold text-slate-900">My Buying Inquiries</h3>
              <div className="mt-4 space-y-3">
                {inquiries.buying_inquiries.length === 0 ? (
                  <p className="text-xs text-slate-500">No buying inquiries submitted yet.</p>
                ) : (
                  inquiries.buying_inquiries.map((inq) => (
                    <div key={inq.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <Link to={`/properties/${inq.property_id}`} className="font-bold text-brand-700 hover:underline">
                        {inq.property_title}
                      </Link>
                      <p className="mt-1 text-slate-600">{inq.message}</p>
                      <p className="mt-1 font-semibold text-slate-500">
                        Status: {inq.status} {inq.offered_price ? `• Offer: ${formatPKR(inq.offered_price)}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-base font-extrabold text-slate-900">My Rental Inquiries</h3>
              <div className="mt-4 space-y-3">
                {inquiries.rental_inquiries.length === 0 ? (
                  <p className="text-xs text-slate-500">No rental inquiries submitted yet.</p>
                ) : (
                  inquiries.rental_inquiries.map((inq) => (
                    <div key={inq.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <Link to={`/properties/${inq.property_id}`} className="font-bold text-indigo-700 hover:underline">
                        {inq.property_title}
                      </Link>
                      <p className="mt-1 text-slate-600">{inq.message}</p>
                      <p className="mt-1 font-semibold text-slate-500">
                        Lease: {inq.lease_duration_months} mo • Status: {inq.status}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleProfileSave} className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">My Profile & Account Settings</h3>
            <div>
              <label className="text-xs font-bold text-slate-600">Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Agency Name (if Agent)</label>
              <input value={agencyName} onChange={(e) => setAgencyName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            {profileMsg && <p className="text-xs font-bold text-brand-700">{profileMsg}</p>}
            <button type="submit" className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white">
              Save Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
