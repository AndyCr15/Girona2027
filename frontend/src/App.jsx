import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Home, LogOut, Plus, ShieldCheck, Sun } from 'lucide-react';
import { api, getIsDemoMode } from './api';
import AuthModal from './components/AuthModal';
import CalendarGrid from './components/CalendarGrid';
import BookingModal from './components/BookingModal';
import MyBookingsPanel from './components/MyBookingsPanel';
import AdminPanel from './components/AdminPanel';
import AccommodationPage from './components/AccommodationPage';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState({
    google_client_id: '',
    invite_required: false,
    trip_start: '2027-08-04',
    trip_end: '2027-09-01',
  });
  const [beds, setBeds] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [modalState, setModalState] = useState(null); // { initialBedId, initialDate, initialEndDate, editingBooking }
  const [activeTab, setActiveTab] = useState('planner'); // 'planner' | 'accommodation'

  const refreshAvailability = useCallback(async () => {
    const data = await api.getAvailability();
    setBeds(data.beds);
    setBookings(data.bookings);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await api.getMe();
        setMeta({
          google_client_id: me.google_client_id,
          invite_required: me.invite_required,
          trip_start: me.trip_start,
          trip_end: me.trip_end,
        });
        setUser(me.user);
        if (me.user) {
          await refreshAvailability();
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshAvailability]);

  async function handleAuthenticated(u) {
    setUser(u);
    await refreshAvailability();
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setBookings([]);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500 text-sm">
        Loading Girona 2027 Planner...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthModal
        googleClientId={meta.google_client_id}
        inviteRequired={meta.invite_required}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const demo = getIsDemoMode();

  return (
    <div className="min-h-screen bg-villa-bg text-villa-ink">
      <header className="bg-maroon-600 text-white border-b-4 border-amber-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-200 text-maroon-700 flex items-center justify-center shrink-0">
              <Sun className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-lg font-bold text-white truncate">Girona 2027</h1>
                {demo && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-200 text-maroon-700 shrink-0">
                    DEMO
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-rose-100 truncate">
                <span className="sm:hidden">Aug 4 – Sep 1 · 4 Beds</span>
                <span className="hidden sm:inline">Aug 4 – Sept 1, 2027 · 2 Twin Guest Rooms (4 Beds)</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setModalState({ initialBedId: null, initialDate: meta.trip_start, editingBooking: null })}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 min-h-11 rounded-xl bg-amber-200 text-maroon-700 text-sm font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" /> Book a Bed
            </button>

            <div className="flex items-center gap-1.5 text-xs text-white bg-maroon-700 px-3 min-h-11 rounded-xl max-w-[110px] sm:max-w-none">
              {user.is_admin && <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-200 shrink-0" aria-hidden="true" />}
              <span className="font-medium text-white truncate">{user.name}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center min-w-11 min-h-11 -mr-2 sm:mr-0 rounded-xl text-rose-100 hover:bg-maroon-700 hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-32 sm:pb-8 space-y-5 sm:space-y-6">
        {/* Page Switcher */}
        <div className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-villa-subtle border border-villa-border">
          <button
            type="button"
            onClick={() => setActiveTab('planner')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'planner'
                ? 'bg-maroon-600 text-white shadow-sm'
                : 'text-villa-muted hover:text-villa-ink'
            }`}
          >
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
            Bed Planner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('accommodation')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 min-h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'accommodation'
                ? 'bg-maroon-600 text-white shadow-sm'
                : 'text-villa-muted hover:text-villa-ink'
            }`}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            Accommodation
          </button>
        </div>

        {activeTab === 'accommodation' ? (
          <AccommodationPage />
        ) : (
          <>
            <CalendarGrid
              beds={beds}
              bookings={bookings}
              tripStart={meta.trip_start}
              tripEnd={meta.trip_end}
              isAdmin={user.is_admin}
              onSelectSlot={(bedId, date, endDate = null) =>
                setModalState({ initialBedId: bedId, initialDate: date, initialEndDate: endDate, editingBooking: null })
              }
              onSelectBooking={(booking) =>
                setModalState({ initialBedId: null, initialDate: null, editingBooking: booking })
              }
            />

            <MyBookingsPanel
              beds={beds}
              bookings={bookings}
              onEdit={(booking) =>
                setModalState({ initialBedId: null, initialDate: null, editingBooking: booking })
              }
            />

            {user.is_admin && (
              <AdminPanel
                beds={beds}
                bookings={bookings}
                tripStart={meta.trip_start}
                tripEnd={meta.trip_end}
                onRefresh={refreshAvailability}
                onEditBooking={(booking) =>
                  setModalState({ initialBedId: null, initialDate: null, editingBooking: booking })
                }
              />
            )}
          </>
        )}
      </main>

      {/* Mobile sticky bottom CTA */}
      <div className="sm:hidden fixed inset-x-0 bottom-0 z-20 bg-villa-surface/95 backdrop-blur-sm border-t border-villa-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setModalState({ initialBedId: null, initialDate: meta.trip_start, editingBooking: null })}
          className="w-full inline-flex items-center justify-center gap-2 min-h-12 rounded-xl bg-maroon-600 text-white text-base font-semibold hover:bg-maroon-700 active:scale-[0.99] transition-all shadow-sm cursor-pointer"
        >
          <Plus className="w-5 h-5" aria-hidden="true" /> Book a Bed or Room
        </button>
      </div>

      {modalState && (
        <BookingModal
          beds={beds}
          user={user}
          tripStart={meta.trip_start}
          tripEnd={meta.trip_end}
          initialBedId={modalState.initialBedId}
          initialDate={modalState.initialDate}
          initialEndDate={modalState.initialEndDate}
          editingBooking={modalState.editingBooking}
          onClose={() => setModalState(null)}
          onSaved={async () => {
            setModalState(null);
            await refreshAvailability();
          }}
        />
      )}
    </div>
  );
}
