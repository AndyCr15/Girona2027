const TRIP_START = '2027-08-04';
const TRIP_END = '2027-09-01';

// Local demo store used ONLY in `vite dev` when no PHP backend is running
const DEMO_KEY = 'girona_2027_demo_v1';

const DEFAULT_BEDS = [
  { id: 1, room_name: 'Master Bedroom', bed_label: 'Master Bed (Host)', bed_type: 'master', is_host_reserved: true },
  { id: 2, room_name: 'Room 2 (Twin)', bed_label: 'Bed 2A', bed_type: 'twin', is_host_reserved: false },
  { id: 3, room_name: 'Room 2 (Twin)', bed_label: 'Bed 2B', bed_type: 'twin', is_host_reserved: false },
  { id: 4, room_name: 'Room 3 (Twin)', bed_label: 'Bed 3A', bed_type: 'twin', is_host_reserved: false },
  { id: 5, room_name: 'Room 3 (Twin)', bed_label: 'Bed 3B', bed_type: 'twin', is_host_reserved: false },
];

function loadDemo() {
  const raw = localStorage.getItem(DEMO_KEY);
  if (raw) return JSON.parse(raw);
  const initial = {
    currentUser: null,
    nextId: 3,
    bookings: [
      {
        id: 1,
        user_id: 99,
        user_name: 'Samira Patel',
        user_email: 'samira@example.com',
        bed_id: 2,
        occupant_name: 'Samira Patel',
        is_guest: false,
        is_admin_hold: false,
        check_in_date: '2027-08-06',
        check_out_date: '2027-08-13',
        arrival_flight: 'VY8012',
        arrival_airport: 'BCN',
        arrival_time: '11:40',
        departure_flight: 'VY8015',
        departure_airport: 'BCN',
        departure_time: '18:20',
        notes: 'Taking the train up to Girona!',
      },
      {
        id: 2,
        user_id: 99,
        user_name: 'Samira Patel',
        user_email: 'samira@example.com',
        bed_id: 3,
        occupant_name: 'Liam Chen',
        is_guest: true,
        is_admin_hold: false,
        check_in_date: '2027-08-06',
        check_out_date: '2027-08-13',
        arrival_flight: 'VY8012',
        arrival_airport: 'BCN',
        arrival_time: '11:40',
        departure_flight: 'VY8015',
        departure_airport: 'BCN',
        departure_time: '18:20',
        notes: 'Guest with Samira',
      },
    ],
  };
  localStorage.setItem(DEMO_KEY, JSON.stringify(initial));
  return initial;
}

function saveDemo(state) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(state));
}

function overlaps(aIn, aOut, bIn, bOut) {
  return aIn < bOut && aOut > bIn;
}

let isDemoMode = false;
export function getIsDemoMode() {
  return isDemoMode;
}

async function req(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('NO_PHP_BACKEND');
  }
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  async getMe() {
    try {
      return await req('/api/auth.php?action=me');
    } catch (e) {
      if (import.meta.env.DEV && (e.message === 'NO_PHP_BACKEND' || e.name === 'TypeError')) {
        isDemoMode = true;
        const state = loadDemo();
        return {
          user: state.currentUser,
          google_client_id: '',
          invite_required: false,
          trip_start: TRIP_START,
          trip_end: TRIP_END,
        };
      }
      throw e;
    }
  },

  async demoSignIn(asAdmin) {
    const state = loadDemo();
    state.currentUser = asAdmin
      ? { id: 1, name: 'Andy (Host Admin)', email: 'admin@example.com', is_admin: true }
      : { id: 2, name: 'Alex Guest', email: 'alex@example.com', is_admin: false };
    saveDemo(state);
    return { user: state.currentUser };
  },

  async loginGoogle(credential, inviteCode = '') {
    return req('/api/auth.php?action=google', {
      method: 'POST',
      body: JSON.stringify({ credential, invite_code: inviteCode }),
    });
  },

  async requestOtp(email, inviteCode = '') {
    return req('/api/auth.php?action=request_otp', {
      method: 'POST',
      body: JSON.stringify({ email, invite_code: inviteCode }),
    });
  },

  async verifyOtp(email, code, name = '') {
    return req('/api/auth.php?action=verify_otp', {
      method: 'POST',
      body: JSON.stringify({ email, code, name }),
    });
  },

  async logout() {
    if (isDemoMode) {
      const state = loadDemo();
      state.currentUser = null;
      saveDemo(state);
      return { ok: true };
    }
    return req('/api/auth.php?action=logout', { method: 'POST' });
  },

  async getAvailability() {
    if (isDemoMode) {
      const state = loadDemo();
      const u = state.currentUser;
      const bookings = state.bookings.map((b) => {
        const isMine = b.user_id === u.id;
        if (u.is_admin || isMine) {
          return {
            ...b,
            is_mine: isMine,
            status: b.is_admin_hold ? 'reserved' : 'booked',
            user_email: u.is_admin ? b.user_email : null,
          };
        }
        return {
          id: null,
          bed_id: b.bed_id,
          check_in_date: b.check_in_date,
          check_out_date: b.check_out_date,
          is_mine: false,
          status: 'taken',
        };
      });
      return { beds: DEFAULT_BEDS, bookings };
    }
    return req('/api/availability.php');
  },

  async createBooking(payload) {
    if (isDemoMode) {
      const state = loadDemo();
      const u = state.currentUser;
      const guestList = Array.isArray(payload.guests)
        ? payload.guests
        : payload.guest
        ? [payload.guest]
        : [];
      const items = [
        { ...payload.primary, is_guest: false },
        ...guestList.map((g) => ({ ...g, is_guest: true })),
      ];
      for (const item of items) {
        const conflict = state.bookings.some(
          (b) => b.bed_id === Number(item.bed_id) && overlaps(b.check_in_date, b.check_out_date, item.check_in_date, item.check_out_date)
        );
        if (conflict) throw new Error('One of the selected beds is already taken for those dates');
      }
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (
            Number(items[i].bed_id) === Number(items[j].bed_id) &&
            overlaps(items[i].check_in_date, items[i].check_out_date, items[j].check_in_date, items[j].check_out_date)
          ) {
            throw new Error('Two guests in the same booking cannot use the same bed on overlapping dates');
          }
        }
      }
      for (const item of items) {
        state.bookings.push({
          id: state.nextId++,
          user_id: u.id,
          user_name: u.name,
          user_email: u.email,
          bed_id: Number(item.bed_id),
          occupant_name: item.occupant_name || u.name,
          is_guest: item.is_guest,
          is_admin_hold: false,
          check_in_date: item.check_in_date,
          check_out_date: item.check_out_date,
          arrival_flight: item.arrival_flight || null,
          arrival_airport: item.arrival_airport || null,
          arrival_time: item.arrival_time || null,
          departure_flight: item.departure_flight || null,
          departure_airport: item.departure_airport || null,
          departure_time: item.departure_time || null,
          notes: item.notes || null,
        });
      }
      saveDemo(state);
      return { ok: true };
    }
    return req('/api/bookings.php', { method: 'POST', body: JSON.stringify(payload) });
  },

  async updateBooking(id, payload) {
    if (isDemoMode) {
      const state = loadDemo();
      const idx = state.bookings.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error('Booking not found');
      const conflict = state.bookings.some(
        (b) => b.id !== id && b.bed_id === Number(payload.bed_id) && overlaps(b.check_in_date, b.check_out_date, payload.check_in_date, payload.check_out_date)
      );
      if (conflict) throw new Error('That bed is already taken for those dates');
      state.bookings[idx] = { ...state.bookings[idx], ...payload, bed_id: Number(payload.bed_id) };
      saveDemo(state);
      return { ok: true };
    }
    return req(`/api/bookings.php?id=${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },

  async deleteBooking(id) {
    if (isDemoMode) {
      const state = loadDemo();
      state.bookings = state.bookings.filter((b) => b.id !== id);
      saveDemo(state);
      return { ok: true };
    }
    return req(`/api/bookings.php?id=${id}`, { method: 'DELETE' });
  },

  async adminReserve(payload) {
    if (isDemoMode) {
      const state = loadDemo();
      const u = state.currentUser;
      for (const bedId of payload.bed_ids) {
        const conflict = state.bookings.some(
          (b) => b.bed_id === Number(bedId) && overlaps(b.check_in_date, b.check_out_date, payload.check_in_date, payload.check_out_date)
        );
        if (conflict) throw new Error(`Bed #${bedId} is already taken for those dates`);
      }
      for (const bedId of payload.bed_ids) {
        state.bookings.push({
          id: state.nextId++,
          user_id: u.id,
          user_name: u.name,
          user_email: u.email,
          bed_id: Number(bedId),
          occupant_name: payload.occupant_name || 'Admin Hold',
          is_guest: false,
          is_admin_hold: Boolean(payload.is_admin_hold),
          check_in_date: payload.check_in_date,
          check_out_date: payload.check_out_date,
          arrival_flight: payload.arrival_flight || null,
          arrival_airport: payload.arrival_airport || null,
          arrival_time: payload.arrival_time || null,
          departure_flight: payload.departure_flight || null,
          departure_airport: payload.departure_airport || null,
          departure_time: payload.departure_time || null,
          notes: payload.notes || null,
        });
      }
      saveDemo(state);
      return { ok: true };
    }
    return req('/api/admin.php', { method: 'POST', body: JSON.stringify(payload) });
  },

  async lookupFlight(flight, date) {
    if (isDemoMode) {
      return {
        found: false,
        message: 'Flight API runs on cPanel in production—enter times manually in demo mode.',
      };
    }
    return req(`/api/flights.php?flight=${encodeURIComponent(flight)}&date=${encodeURIComponent(date)}`);
  },
};
