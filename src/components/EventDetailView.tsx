import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Minus,
  Plus,
  Calendar,
  MapPin,
  Clock,
  CheckCircle2,
  ShieldCheck,
  BellRing,
  Handshake,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { EventGalleryCarousel } from './EventGalleryCarousel';
import { EventCard, SectionHeading } from './ui';
import { Reveal } from './Reveal';
import { getEventGallery } from '../lib/artwork';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);
import {
  calculatePricing,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayVenue,
  formatEventTime,
  formatINR,
  getTierAvailability,
  isEventEnded,
  isEventTba,
  validateBookingForm,
} from '../lib/domain';
import { resolvePaymentGateway } from '../lib/payments';
import { parseFriendlyError } from '../lib/firestoreError';
import { buildHashUrl, type PolicySlug } from '../lib/router';
import type { EventRecord, TicketTier } from '../types';

interface EventDetailViewProps {
  event: EventRecord;
  tiers: TicketTier[];
  tiersLoading: boolean;
  user: User | null;
  signingIn: boolean;
  submitting: boolean;
  relatedEvents?: EventRecord[];
  onSelectEvent?: (event: EventRecord) => void;
  onBack: () => void;
  onSignIn: () => void;
  onOpenEnquiry?: () => void;
  onOpenPartners?: () => void;
  onOpenPolicy?: (slug: PolicySlug) => void;
  onConfirmBooking: (params: {
    tier: TicketTier;
    quantity: number;
    attendeeName: string;
    attendeeEmail: string;
  }) => Promise<void>;
}

export function EventDetailView({
  event,
  tiers,
  tiersLoading,
  user,
  signingIn,
  submitting,
  relatedEvents = [],
  onSelectEvent,
  onBack,
  onSignIn,
  onOpenEnquiry,
  onOpenPartners,
  onOpenPolicy,
  onConfirmBooking,
}: EventDetailViewProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [attendeeName, setAttendeeName] = useState<string>(user?.displayName ?? '');
  const [attendeeEmail, setAttendeeEmail] = useState<string>(user?.email ?? '');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>('');

  const eventTba = useMemo(() => isEventTba(event), [event]);
  const paymentGateway = useMemo(() => resolvePaymentGateway(), []);

  useEffect(() => {
    setSelectedTierId('');
    setQuantity(1);
    setAcceptedPolicies(false);
    setErrors({});
    setSubmitError('');
  }, [event.id]);

  useEffect(() => {
    if (user) {
      setAttendeeName((prev) => prev || user.displayName || '');
      setAttendeeEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    if (tiers.length === 0) return;
    const stillValid = tiers.some((t) => t.id === selectedTierId);
    if (!stillValid) {
      const firstOpen = tiers.find((t) => t.capacity - t.soldCount > 0) ?? tiers[0];
      setSelectedTierId(firstOpen.id);
    }
  }, [tiers, selectedTierId]);

  const selectedTier = useMemo(
    () => tiers.find((t) => t.id === selectedTierId) ?? tiers[0] ?? null,
    [tiers, selectedTierId]
  );

  const availability = selectedTier ? getTierAvailability(selectedTier) : null;
  const clampedQty = availability
    ? Math.max(availability.remaining > 0 ? 1 : 0, Math.min(quantity, Math.max(1, availability.maxSelectable)))
    : 0;

  const pricing = useMemo(
    () => calculatePricing(selectedTier?.price ?? 0, clampedQty),
    [selectedTier, clampedQty]
  );

  const eventEnded = useMemo(() => !eventTba && isEventEnded(event), [event, eventTba]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (eventTba) {
      setSubmitError(
        'Date, venue, and ticket pricing for this event are To Be Announced. Please join the waitlist or send an enquiry.'
      );
      return;
    }

    if (eventEnded) {
      setSubmitError('This event has already ended and bookings are closed.');
      return;
    }

    if (!user) {
      onSignIn();
      return;
    }

    const validationErrors = validateBookingForm({
      attendeeName,
      attendeeEmail,
      quantity: clampedQty,
      tier: selectedTier,
    });
    if (!acceptedPolicies) {
      validationErrors.policies = 'Please accept the Terms, Refund Policy, and Event Rules to continue.';
    }
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || !selectedTier) return;

    try {
      await onConfirmBooking({
        tier: selectedTier,
        quantity: clampedQty,
        attendeeName: attendeeName.trim(),
        attendeeEmail: attendeeEmail.trim(),
      });
    } catch (err) {
      setSubmitError(parseFriendlyError(err, 'Unable to complete pass purchase.'));
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-8 md:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#B8ADA0] hover:text-[#FAF5EE] mb-8 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Program
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Editorial Program Details */}
        <div className="lg:col-span-7 space-y-10">
          <div>
            <p className="text-xs text-[#B8ADA0] mb-3">
              <span className="text-[#E9B95C]">{formatCategoryLabel(event.category)}</span>
              <span aria-hidden="true"> · </span>
              <span>{event.organizerName}</span>
              {eventTba ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#E9B95C] font-medium">Details TBA</span>
                </>
              ) : (
                event.isPreview && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#E9B95C]">Preview Edition</span>
                  </>
                )
              )}
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-medium leading-[1.08] text-[#FAF5EE] mb-3">
              {event.title}
            </h1>
            {event.subtitle && (
              <p className="text-base md:text-lg text-[#EAE2D8] leading-relaxed max-w-2xl">
                {event.subtitle}
              </p>
            )}
          </div>

          <EventGalleryCarousel
            key={event.id}
            slides={getEventGallery(event.artworkKey, event.category)}
            eventTitle={event.title}
            aspectClassName="aspect-[16/10]"
          />

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-[#FAF5EE]/10 text-sm">
            <div className="flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#8B7E70] mb-0.5">Date &amp; Schedule</dt>
                <dd className="font-mono text-[#FAF5EE] tabular-nums">
                  {formatEventDisplayDate(event)}
                </dd>
                <dd className="font-mono text-xs text-[#B8ADA0] tabular-nums">
                  {eventTba
                    ? 'Timings to be announced'
                    : `${formatEventTime(event.startAt)}${event.doorsAt ? ` · Doors ${event.doorsAt}` : ''}`}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#8B7E70] mb-0.5">Venue</dt>
                <dd className="text-[#FAF5EE]">
                  {eventTba ? formatEventDisplayVenue(event) : event.venue}
                </dd>
                <dd className="text-xs text-[#B8ADA0]">
                  {eventTba ? 'Exact location shared upon confirmation' : event.city}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#8B7E70] mb-0.5">Runtime &amp; Attire</dt>
                <dd className="text-[#FAF5EE]">
                  {eventTba ? 'Provisional · TBA' : event.durationLabel || '2 hours'}
                </dd>
                <dd className="text-xs text-[#B8ADA0]">{event.dressCode || 'Evening smart'}</dd>
              </div>
            </div>
          </dl>

          <div className="space-y-4 max-w-prose">
            <h2 className="font-display text-2xl text-[#FAF5EE]">
              {eventTba ? 'About This Edition' : 'About the Evening'}
            </h2>
            <p className="text-[15px] text-[#EAE2D8] leading-[1.75]">{event.summary}</p>
            {event.programNotes && (
              <p className="text-[15px] text-[#B8ADA0] leading-[1.75]">{event.programNotes}</p>
            )}
          </div>

          {Array.isArray(event.highlights) && event.highlights.length > 0 && (
            <div className="pt-4 border-t border-[#FAF5EE]/10 max-w-prose">
              <h2 className="font-display text-2xl text-[#FAF5EE] mb-4">
                {eventTba ? 'Planned Experience Highlights' : 'Event Highlights'}
              </h2>
              <ul className="space-y-3">
                {event.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#EAE2D8]">
                    <span className="font-mono text-xs text-[#E9B95C] pt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-6 border-t border-[#FAF5EE]/10">
            <h2 className="font-display text-2xl text-[#FAF5EE] mb-4">Venue Location Map</h2>
            {eventTba ? (
              <div className="border border-[#E9B95C]/30 bg-[#141210] p-8 text-center space-y-2">
                <MapPin className="w-7 h-7 text-[#E9B95C] mx-auto" aria-hidden="true" />
                <p className="font-display text-xl text-[#FAF5EE]">Venue To Be Announced</p>
                <p className="text-sm text-[#B8ADA0] max-w-md mx-auto leading-relaxed">
                  Exact Jaipur venue &amp; interactive map will be published once confirmed.
                </p>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-[320px] border border-[#FAF5EE]/12 bg-[#141210] flex items-center justify-center">
                    <p className="font-mono text-xs text-[#B8ADA0] tracking-[0.12em]">
                      Loading venue map…
                    </p>
                  </div>
                }
              >
                <JaipurVenueMap
                  query={`${event.venue}, ${event.city}, India`}
                  venueLabel={`${event.venue} — ${event.city}`}
                  subtitle={`Organized by ${event.organizerName}`}
                  heightClassName="h-[320px]"
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Right: Ticket Reservation Box (Public Pricing / TBA Waitlist Mode) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 atelier-glass rounded-3xl p-6 md:p-8">
          <div className="mb-6 pb-4 border-b border-[#FAF5EE]/10">
            <p className="font-mono text-xs text-[#E9B95C] tracking-[0.14em] uppercase mb-1">
              {eventTba ? 'Official Announcement Pending' : 'Transparent Public Pricing'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl text-[#FAF5EE]">
              {eventTba ? 'Join Waitlist & Enquiries' : 'Select Pass & Book'}
            </h2>
          </div>

          {eventTba ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#E9B95C]/35 bg-[#0B0A09]/70 p-6 space-y-3">
                <BellRing className="w-6 h-6 text-[#E9B95C]" aria-hidden="true" />
                <h3 className="font-display text-2xl text-[#FAF5EE]">
                  Date, Venue &amp; Price — TBA
                </h3>
                <p className="text-sm text-[#B8ADA0] leading-relaxed">
                  We will not charge or issue paid passes until official date, Jaipur venue,
                  capacity, and pricing are confirmed. Register your interest so our team notifies
                  you first.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={onOpenEnquiry}
                  className="jashnika-btn-magenta rounded-full w-full bg-[#D93860] hover:bg-[#EC4A72] text-white py-3.5 text-xs uppercase tracking-[0.12em] font-semibold transition-all cursor-pointer"
                >
                  Join Waitlist / Send Enquiry
                </button>
                {onOpenPartners && (
                  <button
                    type="button"
                    onClick={onOpenPartners}
                    className="rounded-full w-full inline-flex items-center justify-center gap-2 border border-[#E9B95C]/55 text-[#E9B95C] hover:bg-[#E9B95C] hover:text-[#0B0A09] py-3 text-xs uppercase tracking-[0.1em] font-semibold transition-all cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
                    Sponsor / Stall / Artist Enquiry
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#8B7E70] text-center leading-relaxed">
                No charges apply while details remain To Be Announced.
              </p>
            </div>
          ) : tiersLoading ? (
            <div className="space-y-3 mb-6">
              {[0, 1].map((i) => (
                <div key={i} className="h-20 bg-[#1C1915] animate-pulse" />
              ))}
            </div>
          ) : tiers.length === 0 ? (
            <p className="text-sm text-[#B8ADA0] py-6">
              No seating tiers are configured for this event yet.
            </p>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="flex items-center gap-2 text-[11px] text-[#EAE2D8] bg-[#0B0A09]/70 border border-[#C88A3B]/40 px-3 py-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4CC38A] shrink-0" aria-hidden="true" />
                <span>{paymentGateway.adapter.getStatusLabel(paymentGateway.config)}</span>
              </div>
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Seating tier options</legend>
                {tiers.map((tier) => {
                  const avail = getTierAvailability(tier);
                  const isSelected = selectedTier?.id === tier.id;
                  const toneColor =
                    avail.tone === 'soldout'
                      ? 'text-[#F26D7D]'
                      : avail.tone === 'low'
                        ? 'text-[#E9B95C]'
                        : 'text-[#4CC38A]';
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      disabled={avail.remaining === 0}
                      onClick={() => {
                        setSelectedTierId(tier.id);
                        setQuantity((q) => Math.max(1, Math.min(q, Math.max(1, avail.maxSelectable))));
                        setErrors((prev) => ({ ...prev, tier: '', quantity: '' }));
                      }}
                      className={`w-full text-left p-4 border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'border-[#E9B95C] bg-[#1C1915]'
                          : 'border-[#FAF5EE]/10 bg-[#0B0A09]/40 hover:border-[#FAF5EE]/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#FAF5EE]">{tier.name}</span>
                            {isSelected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#E9B95C] shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          {tier.description && (
                            <p className="text-xs text-[#B8ADA0] mt-1 leading-relaxed">
                              {tier.description}
                            </p>
                          )}
                          <p className={`text-xs mt-2 font-mono tabular-nums ${toneColor}`}>
                            {avail.label} · Max {tier.maxPerOrder} per order
                          </p>
                        </div>
                        <span className="font-mono text-sm text-[#FAF5EE] whitespace-nowrap shrink-0 tabular-nums">
                          {formatINR(tier.price)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {errors.tier && <p className="text-xs text-[#F26D7D]">{errors.tier}</p>}
              </fieldset>

              {/* Quantity stepper */}
              <div className="flex items-center justify-between py-4 border-y border-[#FAF5EE]/10">
                <div>
                  <label htmlFor="seat-quantity" className="text-sm font-medium text-[#FAF5EE] block">
                    Number of Passes
                  </label>
                  <p className="text-xs text-[#8B7E70]">
                    {availability
                      ? `Up to ${availability.maxSelectable} passes for ${selectedTier?.name}`
                      : ''}
                  </p>
                </div>
                <div className="inline-flex items-center border border-[#FAF5EE]/20 bg-[#0B0A09]">
                  <button
                    type="button"
                    aria-label="Decrease seat quantity"
                    disabled={!availability || clampedQty <= 1}
                    onClick={() => setQuantity(Math.max(1, clampedQty - 1))}
                    className="p-2.5 text-[#FAF5EE] hover:text-[#E9B95C] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <output
                    id="seat-quantity"
                    className="w-10 text-center font-mono text-sm text-[#FAF5EE] tabular-nums"
                  >
                    {clampedQty}
                  </output>
                  <button
                    type="button"
                    aria-label="Increase seat quantity"
                    disabled={!availability || clampedQty >= availability.maxSelectable}
                    onClick={() => {
                      if (!availability) return;
                      setQuantity(Math.min(availability.maxSelectable, clampedQty + 1));
                    }}
                    className="p-2.5 text-[#FAF5EE] hover:text-[#E9B95C] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {errors.quantity && <p className="text-xs text-[#F26D7D]">{errors.quantity}</p>}

              {/* Guest details */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="attendee-name" className="block text-xs text-[#B8ADA0] mb-1.5">
                    Primary Guest Name
                  </label>
                  <input
                    id="attendee-name"
                    type="text"
                    value={attendeeName}
                    onChange={(e) => {
                      setAttendeeName(e.target.value);
                      if (errors.attendeeName) setErrors((prev) => ({ ...prev, attendeeName: '' }));
                    }}
                    placeholder="e.g. Aarav Mehta"
                    className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
                  />
                  {errors.attendeeName && (
                    <p className="text-xs text-[#F26D7D] mt-1">{errors.attendeeName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="attendee-email" className="block text-xs text-[#B8ADA0] mb-1.5">
                    Email for Digital Pass
                  </label>
                  <input
                    id="attendee-email"
                    type="email"
                    value={attendeeEmail}
                    onChange={(e) => {
                      setAttendeeEmail(e.target.value);
                      if (errors.attendeeEmail) setErrors((prev) => ({ ...prev, attendeeEmail: '' }));
                    }}
                    placeholder="name@example.com"
                    className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
                  />
                  {errors.attendeeEmail && (
                    <p className="text-xs text-[#F26D7D] mt-1">{errors.attendeeEmail}</p>
                  )}
                </div>
              </div>

              {/* Exact pricing summary */}
              <dl className="space-y-2 pt-4 border-t border-[#FAF5EE]/10 text-sm">
                <div className="flex items-center justify-between text-[#B8ADA0]">
                  <dt>
                    {selectedTier?.name ?? 'Seats'} × {clampedQty}
                  </dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#B8ADA0]">
                  <dt>Box Office Fee (4%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.serviceFee)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#B8ADA0]">
                  <dt>GST (18%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.taxAmount)}</dd>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#FAF5EE]/10 text-[#FAF5EE] font-semibold">
                  <dt>Total Payable</dt>
                  <dd className="font-mono text-lg tabular-nums">{formatINR(pricing.totalAmount)}</dd>
                </div>
              </dl>

              {user && (
                <div>
                  <label className="flex items-start gap-2.5 text-xs text-[#EAE2D8] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedPolicies}
                      onChange={(e) => {
                        setAcceptedPolicies(e.target.checked);
                        if (errors.policies) setErrors((prev) => ({ ...prev, policies: '' }));
                      }}
                      className="mt-0.5 accent-[#D93860] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <span>
                      I agree to the{' '}
                      <a
                        href={buildHashUrl('/terms')}
                        onClick={(e) => {
                          if (!onOpenPolicy) return;
                          e.preventDefault();
                          onOpenPolicy('terms');
                        }}
                        className="text-[#E9B95C] underline hover:text-[#F4CB78]"
                      >
                        Terms &amp; Booking
                      </a>
                      ,{' '}
                      <a
                        href={buildHashUrl('/refund-policy')}
                        onClick={(e) => {
                          if (!onOpenPolicy) return;
                          e.preventDefault();
                          onOpenPolicy('refund-policy');
                        }}
                        className="text-[#E9B95C] underline hover:text-[#F4CB78]"
                      >
                        Refund Policy
                      </a>{' '}
                      and{' '}
                      <a
                        href={buildHashUrl('/event-rules')}
                        onClick={(e) => {
                          if (!onOpenPolicy) return;
                          e.preventDefault();
                          onOpenPolicy('event-rules');
                        }}
                        className="text-[#E9B95C] underline hover:text-[#F4CB78]"
                      >
                        Event Rules
                      </a>
                      .
                    </span>
                  </label>
                  {errors.policies && <p className="text-xs text-[#F26D7D] mt-1.5">{errors.policies}</p>}
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3.5 py-2.5 leading-relaxed"
                >
                  {submitError}
                </div>
              )}

              {event.isPreview && (
                <div
                  role="status"
                  className="text-xs text-[#E9B95C] bg-[#E9B95C]/10 border border-[#E9B95C]/35 px-3.5 py-2.5 leading-relaxed"
                >
                  This is an unpublished preview listing. Transparent pricing is shown below; live
                  pass booking opens once published in the Organizer Console.
                </div>
              )}

              {eventEnded && (
                <div
                  role="status"
                  className="text-xs text-[#E9B95C] bg-[#E9B95C]/10 border border-[#E9B95C]/35 px-3.5 py-2.5 leading-relaxed"
                >
                  This event has already ended. Bookings are closed.
                </div>
              )}

              <button
                type="submit"
                disabled={event.isPreview || eventEnded || submitting || signingIn || !availability || availability.remaining === 0}
                className="jashnika-btn-magenta rounded-full w-full bg-[#D93860] hover:bg-[#EC4A72] text-white py-3.5 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Confirming Your Pass…'
                  : event.isPreview
                    ? 'Preview Only — Booking Not Open Yet'
                    : eventEnded
                      ? 'Bookings Closed'
                      : availability && availability.remaining === 0
                        ? 'Sold Out'
                        : !user
                          ? signingIn
                            ? 'Opening Sign-In…'
                            : `Sign In to Book · ${formatINR(pricing.totalAmount)}`
                          : paymentGateway.isLiveReady
                            ? `Proceed to Pay · ${formatINR(pricing.totalAmount)}`
                            : `Confirm Preview Pass · ${formatINR(pricing.totalAmount)}`}
              </button>

              <p className="text-[11px] text-[#8B7E70] leading-relaxed text-center">
                {paymentGateway.isLiveReady
                  ? `Secure checkout via ${paymentGateway.adapter.displayName}. Pass issues only after server-verified payment.`
                  : 'No payment card or UPI account is charged while preview mode is active. Live payment gateway plugin can be enabled anytime via env config.'}
              </p>
            </form>
          )}
        </aside>
      </div>

      {onSelectEvent && relatedEvents.length > 0 && (
        <section className="mt-16 pt-14 border-t border-[#FAF5EE]/10">
          <Reveal>
            <SectionHeading
              eyebrow="Keep Exploring"
              title="More Upcoming Editions"
              description="Discover other live events curated by our team."
              className="mb-10"
            />
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {relatedEvents.map((rel, idx) => (
              <Reveal key={rel.id} delayMs={idx * 80} variant="up">
                <EventCard event={rel} variant="grid" onSelect={onSelectEvent} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
