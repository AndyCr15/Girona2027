import { useEffect, useMemo, useState } from 'react';
import { BedDouble, BedSingle, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';

function generateDays(startStr, endStr) {
  const days = [];
  const cur = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  while (cur <= end) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function isWeekendDay(dayStr) {
  const d = new Date(`${dayStr}T00:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
}

function formatShortDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function getBookingBg(booking, isAdmin) {
  if (booking.is_mine) return 'bg-maroon-600 text-white';
  if (isAdmin && booking.is_admin_hold) return 'bg-violet-600 text-white';
  return 'bg-amber-200 text-saffron-900';
}

function getBookingLabel(booking, isAdmin) {
  if (isAdmin || booking.is_mine) {
    return `${booking.occupant_name}${booking.is_guest ? ' (Guest)' : ''}`;
  }
  return 'Taken';
}

export default function CalendarGrid({ beds, bookings, tripStart, tripEnd, isAdmin, onSelectSlot, onSelectBooking }) {
  const days = useMemo(() => generateDays(tripStart, tripEnd), [tripStart, tripEnd]);
  const [weekIdx, setWeekIdx] = useState(0);

  // Desktop mouse drag-to-select state: { bedId, anchor, current }
  const [dragState, setDragState] = useState(null);
  // Mobile / touch two-tap state: { bedId, startDate }
  const [pendingStart, setPendingStart] = useState(null);
  const [rangeError, setRangeError] = useState('');

  const weeks = useMemo(() => {
    const daySet = new Set(days);
    const cur = new Date(`${tripStart}T00:00:00Z`);
    const end = new Date(`${tripEnd}T00:00:00Z`);
    // Rewind to Sunday of the first week
    cur.setUTCDate(cur.getUTCDate() - cur.getUTCDay());

    const chunks = [];
    while (cur <= end) {
      const weekDays = [];
      for (let i = 0; i < 7; i++) {
        const dateStr = cur.toISOString().slice(0, 10);
        weekDays.push({ dateStr, inRange: daySet.has(dateStr) });
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      const activeDays = weekDays.filter((d) => d.inRange);
      if (activeDays.length > 0) {
        chunks.push({
          label: `${formatShortDate(activeDays[0].dateStr)}–${formatShortDate(activeDays[activeDays.length - 1].dateStr)}`,
          days: weekDays,
        });
      }
    }
    return chunks;
  }, [days, tripStart, tripEnd]);

  const activeWeek = weeks[weekIdx] || weeks[0];

  function getDayBookings(bedId, dayStr) {
    const bedBookings = bookings.filter((b) => b.bed_id === bedId);
    const staying = bedBookings.find((b) => b.check_in_date < dayStr && b.check_out_date > dayStr);
    const leaving = bedBookings.find((b) => b.check_out_date === dayStr);
    const arriving = bedBookings.find((b) => b.check_in_date === dayStr);
    return { staying, leaving, arriving };
  }

  function hasOverlap(bedId, start, end) {
    return bookings.some(
      (b) => b.bed_id === bedId && b.check_in_date < end && b.check_out_date > start
    );
  }

  // Finalize mouse drag on pointerup anywhere in window
  useEffect(() => {
    if (!dragState) return;
    function handlePointerUp() {
      const { bedId, anchor, current } = dragState;
      const [start, end] = anchor <= current ? [anchor, current] : [current, anchor];
      setDragState(null);

      if (start === end) {
        // Simple click
        const { staying, arriving, leaving } = getDayBookings(bedId, start);
        const target = staying || arriving || leaving;
        if (target && (isAdmin || target.is_mine) && (staying || arriving)) {
          onSelectBooking(target);
          return;
        }
        if (start < tripEnd && !staying && !arriving) {
          setRangeError('');
          onSelectSlot(bedId, start, null);
        }
        return;
      }

      if (hasOverlap(bedId, start, end)) {
        setRangeError('Selected dates overlap an existing booking on that bed.');
        return;
      }
      setRangeError('');
      onSelectSlot(bedId, start, end);
    }

    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  });

  function isInDragRange(bedId, dayStr) {
    if (!dragState || dragState.bedId !== bedId) return false;
    const [start, end] =
      dragState.anchor <= dragState.current
        ? [dragState.anchor, dragState.current]
        : [dragState.current, dragState.anchor];
    return dayStr >= start && dayStr <= end;
  }

  function handleMousePointerDown(e, bedId, dayStr) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    setRangeError('');
    setPendingStart(null);
    const { staying, arriving } = getDayBookings(bedId, dayStr);
    // Allow starting a drag from any day that isn't a full middle night or already-checked-in afternoon,
    // OR allow starting a simple click on an inspectable booking.
    if (staying || arriving) {
      if (isAdmin || (staying || arriving).is_mine) {
        setDragState({ bedId, anchor: dayStr, current: dayStr });
      }
      return;
    }
    if (dayStr >= tripEnd) return;
    setDragState({ bedId, anchor: dayStr, current: dayStr });
  }

  function handleMousePointerEnter(e, bedId, dayStr) {
    if (e.pointerType !== 'mouse' || !dragState || dragState.bedId !== bedId) return;
    setDragState((prev) => (prev ? { ...prev, current: dayStr } : null));
  }

  function handleTap(e, bedId, dayStr) {
    // Mouse clicks are handled by pointerup above
    if (e.nativeEvent?.pointerType === 'mouse') return;
    setRangeError('');

    const { staying, arriving, leaving } = getDayBookings(bedId, dayStr);

    // If user is currently picking a check-out day on this bed
    if (pendingStart && pendingStart.bedId === bedId) {
      if (dayStr > pendingStart.startDate) {
        if (hasOverlap(bedId, pendingStart.startDate, dayStr)) {
          setRangeError('That range overlaps an existing booking. Pick an earlier check-out day.');
          return;
        }
        const start = pendingStart.startDate;
        setPendingStart(null);
        onSelectSlot(bedId, start, dayStr);
        return;
      }
      // Tapped same or earlier day: move start date if open
      if (!staying && !arriving && dayStr < tripEnd) {
        setPendingStart({ bedId, startDate: dayStr });
      }
      return;
    }

    // Not currently picking a range (or tapped a different bed)
    const inspectTarget = staying || arriving || leaving;
    if ((staying || arriving) && inspectTarget && (isAdmin || inspectTarget.is_mine)) {
      setPendingStart(null);
      onSelectBooking(inspectTarget);
      return;
    }

    if (!staying && !arriving && dayStr < tripEnd) {
      setPendingStart({ bedId, startDate: dayStr });
    }
  }

  function renderCellVisual(bedId, dayStr, compactLabel = false) {
    const { staying, leaving, arriving } = getDayBookings(bedId, dayStr);
    const inDrag = isInDragRange(bedId, dayStr);
    const isPendingStart = pendingStart?.bedId === bedId && pendingStart?.startDate === dayStr;
    const openBg = isWeekendDay(dayStr) ? 'bg-saffron-100/75' : 'bg-villa-bg';

    if (staying) {
      const canInspect = isAdmin || staying.is_mine;
      return {
        bgNode: <span className={`absolute inset-0 rounded ${getBookingBg(staying, isAdmin)}`} />,
        text: canInspect ? staying.occupant_name.slice(0, 2) : '',
        textClass: staying.is_mine || (isAdmin && staying.is_admin_hold) ? 'text-white' : 'text-saffron-900',
        title: getBookingLabel(staying, isAdmin),
        interactive: canInspect || Boolean(dragState),
        inDrag,
        isPendingStart,
      };
    }

    if (leaving && arriving) {
      const canInspectArr = isAdmin || arriving.is_mine;
      const canInspectDep = isAdmin || leaving.is_mine;
      return {
        bgNode: (
          <>
            <span
              className={`absolute inset-0 rounded ${getBookingBg(leaving, isAdmin)}`}
              style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
            />
            <span
              className={`absolute inset-0 rounded ${getBookingBg(arriving, isAdmin)}`}
              style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
            />
          </>
        ),
        text: compactLabel ? '' : '',
        textClass: 'text-villa-ink',
        title: `Out: ${getBookingLabel(leaving, isAdmin)} · In: ${getBookingLabel(arriving, isAdmin)}`,
        interactive: canInspectArr || canInspectDep || Boolean(dragState),
        inDrag,
        isPendingStart,
      };
    }

    if (leaving) {
      return {
        bgNode: (
          <>
            <span className={`absolute inset-0 rounded ${openBg}`} />
            <span
              className={`absolute inset-0 rounded ${getBookingBg(leaving, isAdmin)}`}
              style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
            />
          </>
        ),
        text: '',
        textClass: 'text-villa-ink',
        title: `Check-out: ${getBookingLabel(leaving, isAdmin)} (Afternoon open)`,
        interactive: dayStr < tripEnd || Boolean(dragState) || Boolean(pendingStart),
        inDrag,
        isPendingStart,
      };
    }

    if (arriving) {
      const canInspect = isAdmin || arriving.is_mine;
      return {
        bgNode: (
          <>
            <span className={`absolute inset-0 rounded ${openBg}`} />
            <span
              className={`absolute inset-0 rounded ${getBookingBg(arriving, isAdmin)}`}
              style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
            />
          </>
        ),
        text: '',
        textClass: 'text-villa-ink',
        title: `Check-in: ${getBookingLabel(arriving, isAdmin)} (Morning open for checkout)`,
        interactive: canInspect || Boolean(dragState) || Boolean(pendingStart),
        inDrag,
        isPendingStart,
      };
    }

    return {
      bgNode: (
        <span className={`absolute inset-0 rounded ${openBg} group-hover:bg-maroon-50 transition-colors`} />
      ),
      text: '',
      textClass: 'text-villa-ink',
      title: dayStr < tripEnd ? `Available starting ${dayStr}` : `Check-out day (${dayStr})`,
      interactive: dayStr < tripEnd || Boolean(dragState) || Boolean(pendingStart),
      inDrag,
      isPendingStart,
    };
  }

  const pendingBed = pendingStart ? beds.find((b) => b.id === pendingStart.bedId) : null;

  return (
    <div className="bg-villa-surface rounded-2xl border border-villa-border shadow-sm overflow-hidden select-none">
      <div className="px-4 sm:px-6 py-4 border-b border-villa-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-villa-ink">
            {days.length - 1}-Night Bed Availability
          </h2>
          <p className="text-xs text-villa-muted mt-0.5">
            <span className="hidden md:inline">Click &amp; drag across days to book a stay. </span>
            <span className="md:hidden">Tap check-in day, then tap check-out day. </span>
            {!isAdmin && 'Other guests’ details are hidden for privacy.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-villa-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-villa-subtle border border-villa-border" /> Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-maroon-600" /> Your Booking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-200" /> Taken / Reserved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-stone-400" /> Host (Master)
          </span>
        </div>
      </div>

      {/* Mobile Two-Tap Guidance Banner */}
      {pendingStart && (
        <div className="px-4 py-2.5 bg-maroon-50 border-b border-maroon-600/20 flex items-center justify-between gap-2 text-xs text-maroon-700">
          <span>
            Check-in: <strong>{formatShortDate(pendingStart.startDate)}</strong> ({pendingBed?.bed_label}) — tap your check-out day
          </span>
          <button
            type="button"
            onClick={() => setPendingStart(null)}
            aria-label="Cancel date selection"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-maroon-600/30 text-maroon-700 font-medium shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel
          </button>
        </div>
      )}

      {rangeError && (
        <div className="px-4 py-2 bg-red-50 border-b border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{rangeError}</span>
          <button type="button" onClick={() => setRangeError('')} className="underline font-medium cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile Week-by-Week View (< md) */}
      <div className="md:hidden p-4 space-y-4">
        {weeks.length > 0 && activeWeek && (
          <>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={weekIdx === 0}
                onClick={() => setWeekIdx((i) => Math.max(0, i - 1))}
                aria-label="Previous week"
                className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl border border-villa-border bg-villa-surface text-villa-ink disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="text-center">
                <div className="text-[11px] font-medium uppercase tracking-wider text-villa-muted">
                  Week {weekIdx + 1} of {weeks.length}
                </div>
                <div className="text-sm font-semibold text-villa-ink">{activeWeek.label}</div>
              </div>

              <button
                type="button"
                disabled={weekIdx === weeks.length - 1}
                onClick={() => setWeekIdx((i) => Math.min(weeks.length - 1, i + 1))}
                aria-label="Next week"
                className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-xl border border-villa-border bg-villa-surface text-villa-ink disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {weeks.map((w, idx) => (
                <button
                  key={w.label}
                  type="button"
                  onClick={() => setWeekIdx(idx)}
                  className={`min-h-9 px-1.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    idx === weekIdx
                      ? 'bg-maroon-600 text-white'
                      : 'bg-villa-subtle text-villa-muted hover:text-villa-ink'
                  }`}
                >
                  Wk {idx + 1}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {beds.map((bed) => (
                <div
                  key={bed.id}
                  className="rounded-xl border border-villa-border bg-villa-bg/50 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {bed.bed_type === 'master' ? (
                        <BedDouble className="w-4 h-4 text-villa-muted shrink-0" aria-hidden="true" />
                      ) : (
                        <BedSingle className="w-4 h-4 text-maroon-600 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-villa-ink truncate">{bed.bed_label}</div>
                        <div className="text-xs text-villa-muted truncate">{bed.room_name}</div>
                      </div>
                    </div>
                    {bed.is_host_reserved && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-stone-200 text-stone-700 shrink-0">
                        <Lock className="w-3 h-3" aria-hidden="true" /> Host
                      </span>
                    )}
                  </div>

                  {!bed.is_host_reserved && (
                    <div className="grid grid-cols-7 gap-1.5">
                      {activeWeek.days.map(({ dateStr: n, inRange }) => {
                        if (!inRange) {
                          return (
                            <div
                              key={n}
                              aria-hidden="true"
                              className="min-h-12 rounded-lg bg-villa-subtle/30 border border-dashed border-villa-border/40"
                            />
                          );
                        }

                        const d = new Date(`${n}T00:00:00Z`);
                        const dayNum = d.getUTCDate();
                        const weekday = d.toLocaleString('en-US', { weekday: 'narrow', timeZone: 'UTC' });
                        const cell = renderCellVisual(bed.id, n, true);

                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={(e) => handleTap(e, bed.id, n)}
                            aria-label={`${bed.bed_label} on ${formatShortDate(n)}: ${cell.title}`}
                            className={`group relative overflow-hidden min-h-12 rounded-lg border flex flex-col items-center justify-center transition-all ${
                              cell.isPendingStart
                                ? 'border-maroon-600 ring-2 ring-maroon-600'
                                : 'border-villa-border'
                            } ${cell.interactive ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            {cell.bgNode}
                            <span className={`relative z-10 text-[10px] opacity-85 leading-none ${cell.textClass}`}>
                              {weekday}
                            </span>
                            <span className={`relative z-10 text-xs font-bold mt-1 leading-none ${cell.textClass}`}>
                              {cell.text || dayNum}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Desktop / Tablet Matrix (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-villa-subtle/70 border-b border-villa-border">
              <th className="sticky left-0 z-10 bg-villa-subtle text-left px-4 py-3 font-semibold text-villa-ink min-w-[175px] border-r border-villa-border">
                Room / Bed
              </th>
              {days.map((n) => {
                const d = new Date(`${n}T00:00:00Z`);
                const dayNum = d.getUTCDate();
                const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
                const isWeekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
                return (
                  <th
                    key={n}
                    className={`px-1 py-2 text-center font-medium min-w-[36px] border-r border-villa-border/60 ${
                      isWeekend ? 'bg-saffron-100/80 text-saffron-900' : 'text-villa-muted'
                    }`}
                  >
                    <div className="text-[10px] uppercase leading-tight">{mon}</div>
                    <div className="font-semibold">{dayNum}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {beds.map((bed) => (
              <tr key={bed.id} className="border-b border-villa-border/60 last:border-b-0">
                <td className="sticky left-0 z-10 bg-villa-surface px-4 py-3 border-r border-villa-border">
                  <div className="flex items-center gap-2">
                    {bed.bed_type === 'master' ? (
                      <BedDouble className="w-4 h-4 text-villa-muted shrink-0" aria-hidden="true" />
                    ) : (
                      <BedSingle className="w-4 h-4 text-maroon-600 shrink-0" aria-hidden="true" />
                    )}
                    <div>
                      <div className="font-medium text-villa-ink">{bed.bed_label}</div>
                      <div className="text-[11px] text-villa-muted">{bed.room_name}</div>
                    </div>
                  </div>
                </td>

                {days.map((n) => {
                  if (bed.is_host_reserved) {
                    return (
                      <td
                        key={n}
                        title="Master Bedroom — Host Occupied"
                        className="bg-stone-300/80 border-r border-villa-border/60 text-center"
                      >
                        <Lock className="w-3 h-3 text-stone-600 mx-auto opacity-70" aria-hidden="true" />
                      </td>
                    );
                  }

                  const cell = renderCellVisual(bed.id, n);
                  const isWeekend = isWeekendDay(n);
                  return (
                    <td
                      key={n}
                      className={`p-0.5 border-r border-villa-border/60 ${isWeekend ? 'bg-saffron-100/50' : ''}`}
                    >
                      <button
                        type="button"
                        onPointerDown={(e) => handleMousePointerDown(e, bed.id, n)}
                        onPointerEnter={(e) => handleMousePointerEnter(e, bed.id, n)}
                        onClick={(e) => handleTap(e, bed.id, n)}
                        aria-label={`${bed.bed_label} on ${n}: ${cell.title}`}
                        title={cell.title}
                        className={`group relative overflow-hidden w-full h-10 rounded flex items-center justify-center text-[10px] font-semibold transition-all ${
                          cell.inDrag ? 'ring-2 ring-maroon-600 bg-maroon-50' : ''
                        } ${cell.interactive ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {cell.bgNode}
                        {cell.text && (
                          <span className={`relative z-10 truncate px-0.5 ${cell.textClass}`}>
                            {cell.text}
                          </span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
