import { useState } from 'react';
import { Plane, Search, Trash2, UserPlus, X } from 'lucide-react';
import { api } from '../api';

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function BookingModal({
  beds,
  user,
  tripStart,
  tripEnd,
  initialBedId,
  initialDate,
  initialEndDate,
  editingBooking,
  onClose,
  onSaved,
}) {
  const bookableBeds = beds.filter((b) => !b.is_host_reserved);
  const isEditing = Boolean(editingBooking);

  const defaultStart = editingBooking?.check_in_date || initialDate || tripStart;
  const defaultEnd =
    editingBooking?.check_out_date ||
    initialEndDate ||
    (addDays(defaultStart, 4) <= tripEnd ? addDays(defaultStart, 4) : tripEnd);

  const [bedId, setBedId] = useState(editingBooking?.bed_id || initialBedId || bookableBeds[0]?.id || 2);
  const [occupantName, setOccupantName] = useState(editingBooking?.occupant_name || user.name);
  const [checkIn, setCheckIn] = useState(defaultStart);
  const [checkOut, setCheckOut] = useState(defaultEnd);

  // Additional guests (only when creating a new booking): [{ id, bedId, name }]
  const [guests, setGuests] = useState([]);

  const [arrFlight, setArrFlight] = useState(editingBooking?.arrival_flight || '');
  const [arrAirport, setArrAirport] = useState(editingBooking?.arrival_airport || '');
  const [arrTime, setArrTime] = useState(editingBooking?.arrival_time || '');
  const [depFlight, setDepFlight] = useState(editingBooking?.departure_flight || '');
  const [depAirport, setDepAirport] = useState(editingBooking?.departure_airport || '');
  const [depTime, setDepTime] = useState(editingBooking?.departure_time || '');
  const [notes, setNotes] = useState(editingBooking?.notes || '');

  const [flightMsg, setFlightMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleAddGuest() {
    const usedBedIds = new Set([Number(bedId), ...guests.map((g) => Number(g.bedId))]);
    const nextBed = bookableBeds.find((b) => !usedBedIds.has(b.id)) || bookableBeds[0];
    setGuests((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, bedId: nextBed?.id || 2, name: '' },
    ]);
  }

  function handleUpdateGuest(id, patch) {
    setGuests((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }

  function handleRemoveGuest(id) {
    setGuests((prev) => prev.filter((g) => g.id !== id));
  }

  async function handleFlightLookup(type) {
    setFlightMsg('');
    const flight = type === 'arrival' ? arrFlight : depFlight;
    const date = type === 'arrival' ? checkIn : checkOut;
    if (!flight.trim()) {
      setFlightMsg('Enter a flight number first (e.g. FR1234).');
      return;
    }
    try {
      const res = await api.lookupFlight(flight, date);
      if (res.found) {
        if (type === 'arrival') {
          setArrAirport(res.arrival_airport || '');
          setArrTime(res.arrival_time || '');
          setFlightMsg(`Found ${res.flight}: arrives ${res.arrival_airport} at ${res.arrival_time}`);
        } else {
          setDepAirport(res.departure_airport || '');
          setDepTime(res.departure_time || '');
          setFlightMsg(`Found ${res.flight}: departs ${res.departure_airport} at ${res.departure_time}`);
        }
      } else {
        setFlightMsg(res.message || 'Flight not found—enter times manually.');
      }
    } catch (e) {
      setFlightMsg(e.message);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const primary = {
        bed_id: Number(bedId),
        occupant_name: occupantName,
        check_in_date: checkIn,
        check_out_date: checkOut,
        arrival_flight: arrFlight,
        arrival_airport: arrAirport,
        arrival_time: arrTime,
        departure_flight: depFlight,
        departure_airport: depAirport,
        departure_time: depTime,
        notes,
      };

      if (isEditing) {
        await api.updateBooking(editingBooking.id, primary);
      } else {
        const payload = { primary };
        if (guests.length > 0) {
          payload.guests = guests.map((g) => ({
            bed_id: Number(g.bedId),
            occupant_name: g.name,
            check_in_date: checkIn,
            check_out_date: checkOut,
            arrival_flight: arrFlight,
            arrival_airport: arrAirport,
            arrival_time: arrTime,
            departure_flight: depFlight,
            departure_airport: depAirport,
            departure_time: depTime,
            notes: `Guest with ${occupantName}`,
          }));
        }
        await api.createBooking(payload);
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingBooking || !window.confirm('Cancel this booking?')) return;
    setSaving(true);
    try {
      await api.deleteBooking(editingBooking.id);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-villa-surface rounded-t-2xl sm:rounded-2xl shadow-xl border border-villa-border w-full max-w-xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-villa-border flex items-center justify-between shrink-0">
          <h3 className="text-lg font-semibold text-villa-ink">
            {isEditing ? 'Edit Booking' : 'Book a Bed or Room'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center min-w-11 min-h-11 -mr-2 rounded-xl hover:bg-villa-subtle text-villa-muted cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 sm:p-6 space-y-5 flex-1 overflow-y-auto">
            {/* Primary Bed + Occupant Name + Inline Guests */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-villa-ink mb-1.5">Bed</label>
                  <select
                    value={bedId}
                    onChange={(e) => setBedId(Number(e.target.value))}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm bg-white"
                  >
                    {bookableBeds.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.room_name} — {b.bed_label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-villa-ink mb-1.5">Occupant Name</label>
                  <input
                    type="text"
                    required
                    value={occupantName}
                    onChange={(e) => setOccupantName(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
                  />
                </div>
              </div>

              {!isEditing &&
                guests.map((guest, idx) => (
                  <div
                    key={guest.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end pt-3 border-t border-villa-border/70"
                  >
                    <div>
                      <label className="block text-xs font-medium text-villa-ink mb-1.5">
                        Guest {idx + 1} Bed
                      </label>
                      <select
                        value={guest.bedId}
                        onChange={(e) => handleUpdateGuest(guest.id, { bedId: Number(e.target.value) })}
                        className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm bg-white"
                      >
                        {bookableBeds.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.room_name} — {b.bed_label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-villa-ink mb-1.5">
                        Guest {idx + 1} Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Guest full name"
                        value={guest.name}
                        onChange={(e) => handleUpdateGuest(guest.id, { name: e.target.value })}
                        className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveGuest(guest.id)}
                      aria-label={`Remove guest ${idx + 1}`}
                      title="Remove guest"
                      className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl text-red-700 hover:bg-red-50 border border-villa-border cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}

              {!isEditing && guests.length < Math.max(1, bookableBeds.length - 1) && (
                <div>
                  <button
                    type="button"
                    onClick={handleAddGuest}
                    className="inline-flex items-center gap-1.5 px-3 min-h-10 rounded-xl text-xs font-semibold text-maroon-600 bg-maroon-50 hover:bg-maroon-600 hover:text-white transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    Add guest
                  </button>
                </div>
              )}
            </div>

            {/* Stay Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-villa-ink mb-1.5">Check-in Date</label>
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
                <label className="block text-xs font-medium text-villa-ink mb-1.5">Check-out Date</label>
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
            </div>

            {/* Flight Details */}
            <div className="rounded-xl border border-villa-border bg-villa-bg/80 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-villa-ink uppercase tracking-wider">
                <Plane className="w-4 h-4 text-saffron-600" aria-hidden="true" /> Flight Details (Optional)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Arrival Flight #</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. FR1234"
                      value={arrFlight}
                      onChange={(e) => setArrFlight(e.target.value)}
                      className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleFlightLookup('arrival')}
                      aria-label="Lookup arrival flight"
                      title="Lookup flight"
                      className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 shrink-0 cursor-pointer"
                    >
                      <Search className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Arrival Airport</label>
                  <input
                    type="text"
                    placeholder="GRO / BCN"
                    value={arrAirport}
                    onChange={(e) => setArrAirport(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Arrival Time</label>
                  <input
                    type="text"
                    placeholder="14:30"
                    value={arrTime}
                    onChange={(e) => setArrTime(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Departure Flight #</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. FR1235"
                      value={depFlight}
                      onChange={(e) => setDepFlight(e.target.value)}
                      className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleFlightLookup('departure')}
                      aria-label="Lookup departure flight"
                      title="Lookup flight"
                      className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 shrink-0 cursor-pointer"
                    >
                      <Search className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Departure Airport</label>
                  <input
                    type="text"
                    placeholder="GRO / BCN"
                    value={depAirport}
                    onChange={(e) => setDepAirport(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-villa-muted mb-1">Departure Time</label>
                  <input
                    type="text"
                    placeholder="19:15"
                    value={depTime}
                    onChange={(e) => setDepTime(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 rounded-xl border border-stone-300 bg-white text-base sm:text-sm"
                  />
                </div>
              </div>

              {flightMsg && <p className="text-xs text-saffron-900 bg-saffron-100 p-2.5 rounded-xl">{flightMsg}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-villa-ink mb-1.5">Notes (only visible to you &amp; host)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any arrival notes, dietary info, etc."
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base sm:text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-700 bg-red-50 p-3 rounded-xl">{error}</p>}
          </div>

          <div className="px-5 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-villa-border bg-villa-surface flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
            {isEditing ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-11 rounded-xl text-sm font-medium text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" /> Cancel Booking
              </button>
            ) : (
              <span className="hidden sm:inline" />
            )}
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-initial px-4 min-h-11 rounded-xl border border-stone-300 text-sm font-medium text-villa-ink hover:bg-villa-subtle cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-initial px-5 min-h-11 rounded-xl bg-maroon-600 text-white text-sm font-semibold hover:bg-maroon-700 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
