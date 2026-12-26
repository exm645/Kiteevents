import { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  CalendarRange,
  Users,
  Plus,
  Download,
  Check,
  Edit3,
  Trash2,
  Sparkles,
  Search,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  buildGuestCsv,
  computeOrganizerMetrics,
  formatCategoryLabel,
  formatINR,
  formatShortDate,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { BookingRecord, EventDraftInput, EventRecord, TicketTier } from '../types';
import { EventEditorModal } from './EventEditorModal';

type ConsoleTab = 'overview' | 'events' | 'guests';

interface OrganizerConsoleViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  events: EventRecord[];
  bookings: BookingRecord[];
  loading: boolean;
  programAlreadySeeded: boolean;
  seeding: boolean;
  onSignIn: () => void;
  onSeedSampleProgram: () => Promise<void>;
  onSaveEvent: (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => Promise<void>;
  onFetchEventTiers: (eventId: string) => Promise<TicketTier[]>;
  onDeleteEvent: (event: EventRecord) => Promise<void>;
  onCheckIn: (bookingId: string) => Promise<void>;
  onPreviewEvent: (event: EventRecord) => void;
}

export function OrganizerConsoleView({
  user,
  authReady,
  signingIn,
  events,
  bookings,
  loading,
  programAlreadySeeded,
  seeding,
  onSignIn,
  onSeedSampleProgram,
  onSaveEvent,
  onFetchEventTiers,
  onDeleteEvent,
  onCheckIn,
  onPreviewEvent,
}: OrganizerConsoleViewProps) {
  const [tab, setTab] = useState<ConsoleTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [editingTiers, setEditingTiers] = useState<TicketTier[]>([]);
  const [guestSearch, setGuestSearch] = useState('');
  const [guestEventFilter, setGuestEventFilter] = useState('all');
  const [checkInInput, setCheckInInput] = useState('');
  const [checkInMsg, setCheckInMsg] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const metrics = useMemo(() => computeOrganizerMetrics(events, bookings), [events, bookings]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (guestEventFilter !== 'all' && b.eventId !== guestEventFilter) return false;
      if (!q) return true;
      return `${b.bookingCode} ${b.attendeeName} ${b.attendeeEmail} ${b.tierName} ${b.eventTitle}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, guestEventFilter, guestSearch]);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setEditingTiers([]);
    setEditorOpen(true);
  };

  const handleOpenEdit = async (event: EventRecord) => {
    setEventsError('');
    try {
      const tiers = await onFetchEventTiers(event.id);
      setEditingEvent(event);
      setEditingTiers(tiers);
      setEditorOpen(true);
    } catch (err) {
      setEventsError(parseFriendlyError(err, 'Unable to load seating tiers for editing.'));
    }
  };

  const handleQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = checkInInput.trim().toUpperCase();
    if (!code) return;
    const match = bookings.find((b) => b.bookingCode.toUpperCase() === code);
    if (!match) {
      setCheckInMsg(`No reservation found with code ${code}.`);
      return;
    }
    if (match.status === 'checked_in') {
      setCheckInMsg(`${match.bookingCode} is already checked in.`);
      return;
    }
    if (match.status === 'cancelled') {
      setCheckInMsg(`${match.bookingCode} was cancelled and cannot be admitted.`);
      return;
    }
    await onCheckIn(match.id);
    setCheckInMsg(`Checked in ${match.attendeeName} (${match.quantity} seat${match.quantity > 1 ? 's' : ''}).`);
    setCheckInInput('');
  };

  const handleExportCsv = () => {
    const csv = buildGuestCsv(filteredGuests);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vespera-guest-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
        <div className="h-64 bg-[#121216] animate-pulse border border-[#F4EFE6]/10" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="max-w-xl mx-auto border border-[#F4EFE6]/12 bg-[#121216] p-8 md:p-12 text-center">
          <LayoutDashboard className="w-8 h-8 text-[#D4AF6A] mx-auto mb-5" aria-hidden="true" />
          <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em] mb-3">
            Curator &amp; Host Workspace
          </p>
          <h1 className="font-display text-3xl md:text-4xl text-[#F4EFE6] mb-3">
            Sign in to open the Organizer Console
          </h1>
          <p className="text-sm text-[#A39E93] leading-relaxed mb-8">
            Create concerts, galas, and cultural showcases, configure seating tiers, publish the
            season program to Cloud Firestore, track revenue, and check guests in by pass code.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="bg-[#D4AF6A] text-[#0B0B0D] px-7 py-3 text-sm font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {signingIn ? 'Signing In…' : 'Sign In with Google'}
          </button>
        </div>
      </section>
    );
  }

  const navItems: { id: ConsoleTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'events', label: 'Events', icon: CalendarRange },
    { id: 'guests', label: 'Guest List', icon: Users },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-8 md:py-12">
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
        {/* Sidebar Navigation (240px desktop) */}
        <aside className="lg:w-60 shrink-0">
          <div className="pb-5 mb-5 border-b border-[#F4EFE6]/10">
            <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] mb-1">
              Organizer Console
            </p>
            <p className="text-sm text-[#F4EFE6] font-medium truncate">
              {user.displayName || 'Event Host'}
            </p>
            <p className="text-xs text-[#6E6A61] truncate">{user.email}</p>
          </div>

          <nav aria-label="Organizer sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-3 px-3.5 py-2.5 text-sm whitespace-nowrap transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[#18181E] text-[#D4AF6A] border border-[#D4AF6A]/40'
                      : 'text-[#A39E93] border border-transparent hover:text-[#F4EFE6] hover:bg-[#121216]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-6 border-t border-[#F4EFE6]/10 space-y-2.5">
            <button
              type="button"
              onClick={handleOpenCreate}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-4 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Event
            </button>

            {!programAlreadySeeded && (
              <button
                type="button"
                onClick={onSeedSampleProgram}
                disabled={seeding}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#F4EFE6]/20 text-[#F4EFE6] px-4 py-2.5 text-xs font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {seeding ? 'Publishing…' : 'Load Sample Program'}
              </button>
            )}
          </div>
        </aside>

        {/* Main Console Workspace */}
        <div className="flex-1 min-w-0 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#F4EFE6]/10">
            <div>
              <p className="text-xs text-[#A39E93] mb-1">
                Organizer / <span className="text-[#F4EFE6] capitalize">{tab}</span>
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6]">
                {tab === 'overview'
                  ? 'Box Office Overview'
                  : tab === 'events'
                    ? 'Manage Events'
                    : 'Guest List & Check-In'}
              </h1>
            </div>
            {tab === 'guests' && filteredGuests.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 border border-[#F4EFE6]/20 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-[#121216] border border-[#F4EFE6]/5 animate-pulse" />
              ))}
            </div>
          ) : tab === 'overview' ? (
            <div className="space-y-8">
              {/* Flat 4-Column KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Gross Revenue</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {formatINR(metrics.grossRevenue)}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Excludes cancelled orders</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Tickets Sold</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {metrics.ticketsSold}
                    <span className="text-sm text-[#6E6A61]"> / {metrics.totalCapacity}</span>
                  </p>
                  <p className="text-xs text-[#D4AF6A] font-mono tabular-nums mt-1">
                    {metrics.sellThroughPct}% sell-through
                  </p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Active Listings</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {metrics.publishedEvents}
                    <span className="text-sm text-[#6E6A61]"> / {metrics.totalEvents}</span>
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Published programs</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Checked In</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {metrics.checkedInCount}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Redeemed door seats</p>
                </div>
              </div>

              {events.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center">
                  <h2 className="font-display text-2xl text-[#F4EFE6] mb-2">
                    Your organizer workspace is empty
                  </h2>
                  <p className="text-sm text-[#A39E93] max-w-md mx-auto mb-6">
                    Create your first event listing or load the curated 6-event Vespera sample
                    program into Cloud Firestore to start taking real ticket bookings.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer"
                    >
                      Create First Event
                    </button>
                    {!programAlreadySeeded && (
                      <button
                        type="button"
                        onClick={onSeedSampleProgram}
                        disabled={seeding}
                        className="border border-[#F4EFE6]/20 text-[#F4EFE6] px-6 py-2.5 text-xs font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {seeding ? 'Publishing…' : 'Load Sample Program'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="font-display text-2xl text-[#F4EFE6] mb-4">
                    Performance by Event
                  </h2>
                  <div className="overflow-x-auto border border-[#F4EFE6]/10">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#F4EFE6]/10 bg-[#121216] text-xs text-[#A39E93]">
                          <th className="py-3 px-4 font-medium">Event</th>
                          <th className="py-3 px-4 font-medium">Date</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Sold</th>
                          <th className="py-3 px-4 font-medium text-right">Starting Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4EFE6]/10">
                        {events.map((ev) => (
                          <tr key={ev.id} className="hover:bg-[#121216]/70 transition-colors">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => onPreviewEvent(ev)}
                                className="text-[#F4EFE6] hover:text-[#D4AF6A] font-medium text-left cursor-pointer"
                              >
                                {ev.title}
                              </button>
                              <p className="text-xs text-[#6E6A61]">{ev.city} · {ev.venue}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#A39E93] tabular-nums whitespace-nowrap">
                              {formatShortDate(ev.startAt)}
                            </td>
                            <td className="py-3 px-4 text-xs capitalize">
                              <span
                                className={
                                  ev.status === 'published'
                                    ? 'text-[#7FB08E]'
                                    : ev.status === 'draft'
                                      ? 'text-[#D9A441]'
                                      : 'text-[#A39E93]'
                                }
                              >
                                {ev.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {ev.totalSold} / {ev.totalCapacity}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {formatINR(ev.minPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : tab === 'events' ? (
            <div className="space-y-4">
              {eventsError && (
                <div
                  role="alert"
                  className="text-xs text-[#D16B6B] bg-[#D16B6B]/10 border border-[#D16B6B]/30 px-4 py-3"
                >
                  {eventsError}
                </div>
              )}
              {events.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center">
                  <p className="text-sm text-[#A39E93] mb-4">No events created under your account yet.</p>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] cursor-pointer"
                  >
                    Create First Event
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#F4EFE6]/10 border border-[#F4EFE6]/10">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#121216]/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-[#A39E93] mb-1">
                          <span className="text-[#D4AF6A]">{formatCategoryLabel(ev.category)}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="capitalize">{ev.status}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{formatShortDate(ev.startAt)}</span>
                        </p>
                        <h3 className="font-display text-2xl text-[#F4EFE6] truncate">{ev.title}</h3>
                        <p className="text-xs text-[#6E6A61] mt-1">
                          {ev.venue}, {ev.city} · {ev.totalSold} / {ev.totalCapacity} seats sold
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(ev)}
                          className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/20 px-3.5 py-2 text-xs text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        {ev.totalSold === 0 && (
                          confirmDeleteId === ev.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteEvent(ev);
                                  setConfirmDeleteId(null);
                                }}
                                className="bg-[#D16B6B] text-[#0B0B0D] px-3 py-2 text-xs font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              aria-label={`Delete ${ev.title}`}
                              className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#D16B6B] hover:border-[#D16B6B] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Rapid Pass Check-In Bar */}
              <form
                onSubmit={handleQuickCheckIn}
                className="flex flex-col sm:flex-row gap-3 p-4 bg-[#121216] border border-[#F4EFE6]/10"
              >
                <input
                  type="text"
                  value={checkInInput}
                  onChange={(e) => setCheckInInput(e.target.value)}
                  placeholder="Enter pass code (e.g. VSP-4F9K-2B7M)"
                  aria-label="Booking pass code for check-in"
                  className="flex-1 bg-[#0B0B0D] border border-[#F4EFE6]/15 px-3.5 py-2 text-sm font-mono uppercase text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
                />
                <button
                  type="submit"
                  className="bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Check In Guest
                </button>
              </form>
              {checkInMsg && (
                <p role="status" className="text-xs text-[#D4AF6A] font-mono">
                  {checkInMsg}
                </p>
              )}

              {/* Search & Event Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-[#6E6A61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    placeholder="Filter guests by name, email, or code"
                    aria-label="Filter guests"
                    className="w-full bg-[#121216] border border-[#F4EFE6]/15 pl-9 pr-3 py-2 text-xs text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
                  />
                </div>
                <select
                  value={guestEventFilter}
                  onChange={(e) => setGuestEventFilter(e.target.value)}
                  aria-label="Filter guests by event"
                  className="bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A]"
                >
                  <option value="all">All Events</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              {filteredGuests.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center text-sm text-[#A39E93]">
                  No reservations recorded yet for the selected filter.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#F4EFE6]/10">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#F4EFE6]/10 bg-[#121216] text-xs text-[#A39E93]">
                        <th className="py-3 px-4 font-medium">Code</th>
                        <th className="py-3 px-4 font-medium">Guest</th>
                        <th className="py-3 px-4 font-medium">Event / Tier</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4EFE6]/10">
                      {filteredGuests.map((b) => (
                        <tr key={b.id} className="hover:bg-[#121216]/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-[#F4EFE6] whitespace-nowrap">
                            {b.bookingCode}
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <p className="text-xs font-medium text-[#F4EFE6]">{b.attendeeName}</p>
                            <p className="text-[11px] text-[#6E6A61]">{b.attendeeEmail}</p>
                          </td>
                          <td className="py-3 px-4 min-w-[180px]">
                            <p className="text-xs text-[#F4EFE6] truncate max-w-[220px]">{b.eventTitle}</p>
                            <p className="text-[11px] text-[#A39E93]">
                              {b.tierName} · {b.quantity} seat{b.quantity > 1 ? 's' : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                            {formatINR(b.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                b.status === 'checked_in'
                                  ? 'text-[#7FB08E]'
                                  : b.status === 'cancelled'
                                    ? 'text-[#D16B6B]'
                                    : 'text-[#D4AF6A]'
                              }
                            >
                              {b.status === 'checked_in'
                                ? 'Checked In'
                                : b.status === 'cancelled'
                                  ? 'Cancelled'
                                  : 'Confirmed'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {b.status === 'confirmed' ? (
                              <button
                                type="button"
                                onClick={() => onCheckIn(b.id)}
                                className="inline-flex items-center gap-1 border border-[#D4AF6A]/60 text-[#D4AF6A] px-3 py-1 text-xs hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors cursor-pointer"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                Check In
                              </button>
                            ) : (
                              <span className="text-xs text-[#6E6A61]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {editorOpen && (
        <EventEditorModal
          existingEvent={editingEvent}
          existingTiers={editingTiers}
          defaultOrganizerName={user.displayName || 'Vespera Presenting House'}
          onClose={() => setEditorOpen(false)}
          onSave={onSaveEvent}
        />
      )}
    </div>
  );
}
