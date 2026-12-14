import { Calendar, Edit3, Plane } from 'lucide-react';

export default function MyBookingsPanel({ beds, bookings, onEdit }) {
  const mine = bookings.filter((b) => b.is_mine);
  const bedMap = Object.fromEntries(beds.map((b) => [b.id, b]));

  return (
    <div className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base sm:text-lg font-semibold text-villa-ink">Your Bookings</h2>
        <span className="text-xs font-medium text-villa-muted">{mine.length} active</span>
      </div>

      {mine.length === 0 ? (
        <p className="text-sm text-villa-muted">
          You haven’t booked a bed yet. Tap any open slot in the calendar above or use “Book a Bed or Room”.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {mine.map((b) => {
            const bed = bedMap[b.bed_id];
            return (
              <div
                key={b.id}
                className="rounded-xl border border-villa-border p-4 flex items-start justify-between gap-3 bg-villa-bg/60"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-villa-ink">{b.occupant_name}</span>
                    {b.is_guest && (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-maroon-50 text-maroon-700">
                        Guest
                      </span>
                    )}
                    {b.is_admin_hold && (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-violet-100 text-violet-800">
                        Admin Hold
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-villa-muted">
                    {bed ? `${bed.room_name} — ${bed.bed_label}` : `Bed #${b.bed_id}`}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-villa-ink">
                    <Calendar className="w-3.5 h-3.5 text-villa-muted shrink-0" aria-hidden="true" />
                    <span>{b.check_in_date} → {b.check_out_date}</span>
                  </div>
                  {(b.arrival_flight || b.departure_flight) && (
                    <div className="flex items-start gap-1.5 text-xs text-villa-muted">
                      <Plane className="w-3.5 h-3.5 text-saffron-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="break-words">
                        {b.arrival_flight ? `Arr: ${b.arrival_flight} (${b.arrival_airport || '?'} ${b.arrival_time || ''})` : ''}
                        {b.arrival_flight && b.departure_flight ? ' · ' : ''}
                        {b.departure_flight ? `Dep: ${b.departure_flight} (${b.departure_airport || '?'} ${b.departure_time || ''})` : ''}
                      </span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onEdit(b)}
                  aria-label={`Edit booking for ${b.occupant_name}`}
                  title="Edit or cancel"
                  className="inline-flex items-center justify-center min-w-11 min-h-11 -mr-1.5 -mt-1.5 rounded-xl hover:bg-villa-subtle text-villa-muted hover:text-villa-ink shrink-0 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
