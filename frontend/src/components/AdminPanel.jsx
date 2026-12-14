import { useState } from 'react';
import { ShieldCheck, Lock, Edit3 } from 'lucide-react';
import { api } from '../api';

export default function AdminPanel({ beds, bookings, tripStart, tripEnd, onRefresh, onEditBooking }) {
  const bookableBeds = beds.filter((b) => !b.is_host_reserved);
  const bedMap = Object.fromEntries(beds.map((b) => [b.id, b]));

  const [selectedBeds, setSelectedBeds] = useState([]);
  const [label, setLabel] = useState('Reserved');
  const [checkIn, setCheckIn] = useState(tripStart);
  const [checkOut, setCheckOut] = useState(tripEnd);
  const [notes, setNotes] = useState('');
  const [isHold, setIsHold] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function toggleBed(id) {
    setSelectedBeds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleReserve(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (selectedBeds.length === 0) {
      setError('Select at least one bed to reserve.');
      return;
    }
    setSaving(true);
    try {
      await api.adminReserve({
        bed_ids: selectedBeds,
        occupant_name: label || 'Admin Hold',
        check_in_date: checkIn,
        check_out_date: checkOut,
        is_admin_hold: isHold,
        notes,
      });
      setSelectedBeds([]);
      setNotes('');
      setSuccess('Reservation created.');
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Reserve / Hold Beds Form */}
      <div className="bg-villa-surface rounded-2xl border border-violet-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-violet-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-villa-ink">Admin: Reserve or Hold Beds</h2>
            <p className="text-xs text-villa-muted">
              Block beds for offline guests or hold a room. Other users only see these dates as “Taken”.
            </p>
          </div>
        </div>

        <form onSubmit={handleReserve} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {bookableBeds.map((b) => {
              const active = selectedBeds.includes(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggleBed(b.id)}
                  className={`px-3 min-h-11 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-700 text-white border-violet-700'
                      : 'bg-villa-bg text-villa-ink border-villa-border hover:bg-villa-subtle'
                  }`}
                >
                  {b.room_name} — {b.bed_label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-villa-ink mb-1">Occupant / Hold Label</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Reserved for Sarah"
                className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-villa-ink mb-1">Check-in</label>
              <input
                type="date"
                required
                min={tripStart}
                max={tripEnd}
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-villa-ink mb-1">Check-out</label>
              <input
                type="date"
                required
                min={tripStart}
                max={tripEnd}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-villa-ink mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional internal note"
                className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-villa-ink min-h-10 cursor-pointer">
              <input
                type="checkbox"
                checked={isHold}
                onChange={(e) => setIsHold(e.target.checked)}
                className="w-4 h-4"
              />
              Mark as Admin Hold (purple badge in admin view)
            </label>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-11 rounded-xl bg-violet-700 text-white text-sm font-medium hover:bg-violet-800 disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Reserving...' : 'Reserve Selected Beds'}
            </button>
          </div>

          {error && <p className="text-xs text-red-700 bg-red-50 p-2.5 rounded-xl">{error}</p>}
          {success && <p className="text-xs text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">{success}</p>}
        </form>
      </div>

      {/* Full Roster */}
      <div className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-villa-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-villa-ink">Admin: All Bookings &amp; Flight Roster</h2>
            <p className="text-xs text-villa-muted">Only you can see this full breakdown.</p>
          </div>
          <span className="text-xs font-medium text-villa-muted shrink-0 whitespace-nowrap">{bookings.length} total</span>
        </div>

        {/* Mobile Roster Cards (< md) */}
        <div className="md:hidden divide-y divide-villa-border">
          {bookings.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-villa-muted">No bookings yet.</p>
          ) : (
            bookings.map((b) => {
              const bed = bedMap[b.bed_id];
              return (
                <div key={b.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-sm text-villa-ink">{b.occupant_name}</span>
                      {b.is_guest && (
                        <span className="px-1.5 py-0.5 rounded bg-maroon-50 text-maroon-700 text-[10px] font-medium">
                          Guest
                        </span>
                      )}
                      {b.is_admin_hold && (
                        <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px] font-medium">
                          Hold
                        </span>
                      )}
                    </div>
                    <div className="text-villa-muted">
                      {bed ? `${bed.room_name} (${bed.bed_label})` : `#${b.bed_id}`} · {b.check_in_date} → {b.check_out_date}
                    </div>
                    <div className="text-villa-muted">
                      Booked by {b.user_name}{b.user_email ? ` (${b.user_email})` : ''}
                    </div>
                    {(b.arrival_flight || b.departure_flight) && (
                      <div className="text-villa-ink">
                        {b.arrival_flight ? `Arr: ${b.arrival_flight} (${b.arrival_airport || '?'} ${b.arrival_time || ''})` : ''}
                        {b.arrival_flight && b.departure_flight ? ' · ' : ''}
                        {b.departure_flight ? `Dep: ${b.departure_flight} (${b.departure_airport || '?'} ${b.departure_time || ''})` : ''}
                      </div>
                    )}
                    {b.notes && <div className="text-villa-muted italic">{b.notes}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditBooking(b)}
                    aria-label={`Edit booking for ${b.occupant_name}`}
                    className="inline-flex items-center justify-center min-w-11 min-h-11 -mr-1.5 -mt-1.5 rounded-xl hover:bg-villa-subtle text-villa-muted shrink-0 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-villa-subtle/70 border-b border-villa-border text-villa-muted">
                <th className="px-4 py-3 font-semibold">Occupant</th>
                <th className="px-4 py-3 font-semibold">Booked By</th>
                <th className="px-4 py-3 font-semibold">Bed</th>
                <th className="px-4 py-3 font-semibold">Dates</th>
                <th className="px-4 py-3 font-semibold">Arrival Flight</th>
                <th className="px-4 py-3 font-semibold">Departure Flight</th>
                <th className="px-4 py-3 font-semibold">Notes</th>
                <th className="px-4 py-3 font-semibold text-right">Edit</th>
              </tr>
            </thead>
            <tbody>
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-villa-muted">
                    No bookings yet.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const bed = bedMap[b.bed_id];
                  return (
                    <tr key={b.id} className="border-b border-villa-border/60 hover:bg-villa-bg/70">
                      <td className="px-4 py-3 font-medium text-villa-ink">
                        <div className="flex items-center gap-1.5">
                          {b.occupant_name}
                          {b.is_guest && (
                            <span className="px-1.5 py-0.5 rounded bg-maroon-50 text-maroon-700 text-[10px]">
                              Guest
                            </span>
                          )}
                          {b.is_admin_hold && (
                            <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 text-[10px]">
                              Hold
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-villa-muted">
                        <div>{b.user_name}</div>
                        {b.user_email && <div className="text-[11px] text-villa-muted">{b.user_email}</div>}
                      </td>
                      <td className="px-4 py-3 text-villa-ink">
                        {bed ? `${bed.room_name} (${bed.bed_label})` : `#${b.bed_id}`}
                      </td>
                      <td className="px-4 py-3 text-villa-ink whitespace-nowrap">
                        {b.check_in_date} → {b.check_out_date}
                      </td>
                      <td className="px-4 py-3 text-villa-ink">
                        {b.arrival_flight ? (
                          <span>
                            {b.arrival_flight} ({b.arrival_airport || '?'} {b.arrival_time || ''})
                          </span>
                        ) : (
                          <span className="text-villa-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-villa-ink">
                        {b.departure_flight ? (
                          <span>
                            {b.departure_flight} ({b.departure_airport || '?'} {b.departure_time || ''})
                          </span>
                        ) : (
                          <span className="text-villa-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-villa-muted max-w-[180px] truncate" title={b.notes || ''}>
                        {b.notes || <span className="text-villa-muted">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onEditBooking(b)}
                          aria-label={`Edit booking for ${b.occupant_name}`}
                          className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl hover:bg-villa-subtle text-villa-muted cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
