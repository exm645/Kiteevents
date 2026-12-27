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
import { getEventGallery } from '../lib/artwork';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);
import {
  areMandatoryConsentsChecked,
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
  type CheckoutConsentState,
} from '../lib/domain';
import { MANDATORY_CHECKOUT_POLICIES } from '../lib/legalPolicies';
import { resolvePaymentGateway } from '../lib/payments';
import { parseFriendlyError } from '../lib/firestoreError';
import { buildHashUrl, type PolicySlug } from '../lib/router';
import type { EventRecord, TicketTier } from '../types';

const INITIAL_CONSENT: CheckoutConsentState = {
  termsAccepted: false,
  bookingPolicyAccepted: false,
  refundPolicyAccepted: false,
  privacyNoticeAccepted: false,
  eventRulesAccepted: false,
  marketingOptIn: false,
};

interface EventDetailViewProps {
  event: EventRecord;
  tiers: TicketTier[];
  tiersLoading: boolean;
  user: User | null;
  signingIn: boolean;
  submitting: boolean;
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
    consent: CheckoutConsentState;
  }) => Promise<void>;
}

export function EventDetailView({
  event,
  tiers,
  tiersLoading,
  user,
  signingIn,
  submitting,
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
  const [consent, setConsent] = useState<CheckoutConsentState>(INITIAL_CONSENT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>('');

  const eventTba = useMemo(() => isEventTba(event), [event]);
  const paymentGateway = useMemo(() => resolvePaymentGateway(), []);

  useEffect(() => {
    setSelectedTierId('');
    setQuantity(1);
    setConsent(INITIAL_CONSENT);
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
    if (!areMandatoryConsentsChecked(consent)) {
      validationErrors.policies = 'Please review and tick all 5 mandatory policy checkboxes before booking.';
    }
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || !selectedTier) return;

    try {
      await onConfirmBooking({
        tier: selectedTier,
        quantity: clampedQty,
        attendeeName: attendeeName.trim(),
        attendeeEmail: attendeeEmail.trim(),
        consent,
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
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] mb-8 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Program
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Editorial Program Details */}
        <div className="lg:col-span-7 space-y-10">
          <div>
            <p className="text-xs text-[#B8A9C7] mb-3">
              <span className="text-[#F3BF48]">{formatCategoryLabel(event.category)}</span>
              <span aria-hidden="true"> · </span>
              <span>{event.organizerName}</span>
              {eventTba ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#F3BF48] font-medium">Details TBA</span>
                </>
              ) : (
                event.isPreview && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#F3BF48]">Preview Edition</span>
                  </>
                )
              )}
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-medium leading-[1.08] text-[#F6F1F8] mb-3">
              {event.title}
            </h1>
            {event.subtitle && (
              <p className="text-base md:text-lg text-[#E3D9EC] leading-relaxed max-w-2xl">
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

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-[#F6F1F8]/10 text-sm">
            <div className="flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#9582AA] mb-0.5">Date &amp; Schedule</dt>
                <dd className="font-mono text-[#F6F1F8] tabular-nums">
                  {formatEventDisplayDate(event)}
                </dd>
                <dd className="font-mono text-xs text-[#B8A9C7] tabular-nums">
                  {eventTba
                    ? 'Timings to be announced'
                    : `${formatEventTime(event.startAt)}${event.doorsAt ? ` · Doors ${event.doorsAt}` : ''}`}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#9582AA] mb-0.5">Venue</dt>
                <dd className="text-[#F6F1F8]">
                  {eventTba ? formatEventDisplayVenue(event) : event.venue}
                </dd>
                <dd className="text-xs text-[#B8A9C7]">
                  {eventTba ? 'Exact location shared upon confirmation' : event.city}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#9582AA] mb-0.5">Runtime &amp; Attire</dt>
                <dd className="text-[#F6F1F8]">
                  {eventTba ? 'Provisional · TBA' : event.durationLabel || '2 hours'}
                </dd>
                <dd className="text-xs text-[#B8A9C7]">{event.dressCode || 'Evening smart'}</dd>
              </div>
            </div>
          </dl>

          <div className="space-y-4 max-w-prose">
            <h2 className="font-display text-2xl text-[#F6F1F8]">
              {eventTba ? 'About This Edition' : 'About the Evening'}
            </h2>
            <p className="text-[15px] text-[#E3D9EC] leading-[1.75]">{event.summary}</p>
            {event.programNotes && (
              <p className="text-[15px] text-[#B8A9C7] leading-[1.75]">{event.programNotes}</p>
            )}
          </div>

          {Array.isArray(event.highlights) && event.highlights.length > 0 && (
            <div className="pt-4 border-t border-[#F6F1F8]/10 max-w-prose">
              <h2 className="font-display text-2xl text-[#F6F1F8] mb-4">
                {eventTba ? 'Planned Experience Highlights' : 'Event Highlights'}
              </h2>
              <ul className="space-y-3">
                {event.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#E3D9EC]">
                    <span className="font-mono text-xs text-[#F3BF48] pt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-6 border-t border-[#F6F1F8]/10">
            <h2 className="font-display text-2xl text-[#F6F1F8] mb-4">Venue Location Map</h2>
            {eventTba ? (
              <div className="border border-[#F3BF48]/30 bg-[#281035] p-8 text-center space-y-2">
                <MapPin className="w-7 h-7 text-[#F3BF48] mx-auto" aria-hidden="true" />
                <p className="font-display text-xl text-[#F6F1F8]">Venue To Be Announced</p>
                <p className="text-sm text-[#B8A9C7] max-w-md mx-auto leading-relaxed">
                  Exact Jaipur venue &amp; interactive map will be published once confirmed.
                </p>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="h-[320px] border border-[#F6F1F8]/12 bg-[#281035] flex items-center justify-center">
                    <p className="font-mono text-xs text-[#B8A9C7] tracking-[0.12em]">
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
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#281035] border border-[#F6F1F8]/12 p-6 md:p-8">
          <div className="mb-6 pb-4 border-b border-[#F6F1F8]/10">
            <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em] uppercase mb-1">
              {eventTba ? 'Official Announcement Pending' : 'Transparent Public Pricing'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl text-[#F6F1F8]">
              {eventTba ? 'Join Waitlist & Enquiries' : 'Select Pass & Book'}
            </h2>
          </div>

          {eventTba ? (
            <div className="space-y-5">
              <div className="border border-[#F3BF48]/35 bg-[#14091E]/70 p-6 space-y-3">
                <BellRing className="w-6 h-6 text-[#F3BF48]" aria-hidden="true" />
                <h3 className="font-display text-2xl text-[#F6F1F8]">
                  Date, Venue &amp; Price — TBA
                </h3>
                <p className="text-sm text-[#B8A9C7] leading-relaxed">
                  We will not charge or issue paid passes until official date, Jaipur venue,
                  capacity, and pricing are confirmed. Register your interest so our team notifies
                  you first.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={onOpenEnquiry}
                  className="jashnika-btn-magenta w-full bg-[#E00087] hover:bg-[#F51D9E] text-white py-3.5 text-xs uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer"
                >
                  Join Waitlist / Send Enquiry
                </button>
                {onOpenPartners && (
                  <button
                    type="button"
                    onClick={onOpenPartners}
                    className="w-full inline-flex items-center justify-center gap-2 border border-[#F3BF48]/60 text-[#F3BF48] hover:bg-[#F3BF48] hover:text-[#14091E] py-3 text-xs uppercase tracking-[0.1em] font-semibold transition-colors cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
                    Sponsor / Stall / Artist Enquiry
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#9582AA] text-center leading-relaxed">
                {paymentGateway.adapter.getStatusLabel(paymentGateway.config)}
              </p>
            </div>
          ) : tiersLoading ? (
            <div className="space-y-3 mb-6">
              {[0, 1].map((i) => (
                <div key={i} className="h-20 bg-[#311542] animate-pulse" />
              ))}
            </div>
          ) : tiers.length === 0 ? (
            <p className="text-sm text-[#B8A9C7] py-6">
              No seating tiers are configured for this event yet.
            </p>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="flex items-center gap-2 text-[11px] text-[#E3D9EC] bg-[#14091E]/70 border border-[#8E24DB]/40 px-3 py-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5CD69C] shrink-0" aria-hidden="true" />
                <span>{paymentGateway.adapter.getStatusLabel(paymentGateway.config)}</span>
              </div>
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Seating tier options</legend>
                {tiers.map((tier) => {
                  const avail = getTierAvailability(tier);
                  const isSelected = selectedTier?.id === tier.id;
                  const toneColor =
                    avail.tone === 'soldout'
                      ? 'text-[#FF6B8B]'
                      : avail.tone === 'low'
                        ? 'text-[#F3BF48]'
                        : 'text-[#5CD69C]';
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
                          ? 'border-[#F3BF48] bg-[#311542]'
                          : 'border-[#F6F1F8]/10 bg-[#14091E]/40 hover:border-[#F6F1F8]/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#F6F1F8]">{tier.name}</span>
                            {isSelected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#F3BF48] shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          {tier.description && (
                            <p className="text-xs text-[#B8A9C7] mt-1 leading-relaxed">
                              {tier.description}
                            </p>
                          )}
                          <p className={`text-xs mt-2 font-mono tabular-nums ${toneColor}`}>
                            {avail.label} · Max {tier.maxPerOrder} per order
                          </p>
                        </div>
                        <span className="font-mono text-sm text-[#F6F1F8] whitespace-nowrap shrink-0 tabular-nums">
                          {formatINR(tier.price)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {errors.tier && <p className="text-xs text-[#FF6B8B]">{errors.tier}</p>}
              </fieldset>

              {/* Quantity stepper */}
              <div className="flex items-center justify-between py-4 border-y border-[#F6F1F8]/10">
                <div>
                  <label htmlFor="seat-quantity" className="text-sm font-medium text-[#F6F1F8] block">
                    Number of Passes
                  </label>
                  <p className="text-xs text-[#9582AA]">
                    {availability
                      ? `Up to ${availability.maxSelectable} passes for ${selectedTier?.name}`
                      : ''}
                  </p>
                </div>
                <div className="inline-flex items-center border border-[#F6F1F8]/20 bg-[#14091E]">
                  <button
                    type="button"
                    aria-label="Decrease seat quantity"
                    disabled={!availability || clampedQty <= 1}
                    onClick={() => setQuantity(Math.max(1, clampedQty - 1))}
                    className="p-2.5 text-[#F6F1F8] hover:text-[#F3BF48] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <output
                    id="seat-quantity"
                    className="w-10 text-center font-mono text-sm text-[#F6F1F8] tabular-nums"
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
                    className="p-2.5 text-[#F6F1F8] hover:text-[#F3BF48] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {errors.quantity && <p className="text-xs text-[#FF6B8B]">{errors.quantity}</p>}

              {/* Guest details */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="attendee-name" className="block text-xs text-[#B8A9C7] mb-1.5">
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
                    className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors"
                  />
                  {errors.attendeeName && (
                    <p className="text-xs text-[#FF6B8B] mt-1">{errors.attendeeName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="attendee-email" className="block text-xs text-[#B8A9C7] mb-1.5">
                    Email for Digital Pass {user ? '(verified Google account)' : ''}
                  </label>
                  <input
                    id="attendee-email"
                    type="email"
                    value={user?.email || attendeeEmail}
                    readOnly={Boolean(user)}
                    onChange={(e) => {
                      setAttendeeEmail(e.target.value);
                      if (errors.attendeeEmail) setErrors((prev) => ({ ...prev, attendeeEmail: '' }));
                    }}
                    placeholder="name@example.com"
                    className={`w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors ${user ? 'opacity-80 cursor-not-allowed' : ''}`}
                  />
                  {errors.attendeeEmail && (
                    <p className="text-xs text-[#FF6B8B] mt-1">{errors.attendeeEmail}</p>
                  )}
                </div>
              </div>

              {/* Exact pricing summary */}
              <dl className="space-y-2 pt-4 border-t border-[#F6F1F8]/10 text-sm">
                <div className="flex items-center justify-between text-[#B8A9C7]">
                  <dt>
                    {selectedTier?.name ?? 'Seats'} × {clampedQty}
                  </dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#B8A9C7]">
                  <dt>Box Office Fee (4%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.serviceFee)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#B8A9C7]">
                  <dt>GST (18%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.taxAmount)}</dd>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#F6F1F8]/10 text-[#F6F1F8] font-semibold">
                  <dt>Total Payable</dt>
                  <dd className="font-mono text-lg tabular-nums">{formatINR(pricing.totalAmount)}</dd>
                </div>
              </dl>

              {user && (
                <div className="space-y-2.5 pt-2 border-t border-[#F6F1F8]/10">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">
                    Mandatory Legal Agreements (all 5 required)
                  </p>
                  {MANDATORY_CHECKOUT_POLICIES.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start gap-2.5 text-[11px] text-[#E3D9EC] leading-relaxed cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={consent[item.key]}
                        onChange={(e) => {
                          setConsent((prev) => ({ ...prev, [item.key]: e.target.checked }));
                          if (errors.policies) setErrors((prev) => ({ ...prev, policies: '' }));
                        }}
                        className="mt-0.5 accent-[#E00087] w-4 h-4 shrink-0 cursor-pointer"
                      />
                      <span>
                        I have read and agree to the{' '}
                        <a
                          href={buildHashUrl(`/policies/${item.slug}`)}
                          onClick={(e) => {
                            if (!onOpenPolicy) return;
                            e.preventDefault();
                            onOpenPolicy(item.slug);
                          }}
                          className="text-[#F3BF48] underline hover:text-[#F8D477]"
                        >
                          {item.label}
                        </a>
                        .
                      </span>
                    </label>
                  ))}
                  <label className="flex items-start gap-2.5 text-[11px] text-[#B8A9C7] leading-relaxed cursor-pointer pt-1 border-t border-[#F6F1F8]/5">
                    <input
                      type="checkbox"
                      checked={consent.marketingOptIn}
                      onChange={(e) =>
                        setConsent((prev) => ({ ...prev, marketingOptIn: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#F3BF48] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <span>
                      (Optional) Send me future festival updates &amp; announcements from JASHNIKA EVENTS.
                    </span>
                  </label>
                  {errors.policies && <p className="text-xs text-[#FF6B8B] mt-1">{errors.policies}</p>}
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="text-xs text-[#FF6B8B] bg-[#FF6B8B]/10 border border-[#FF6B8B]/30 px-3.5 py-2.5 leading-relaxed"
                >
                  {submitError}
                </div>
              )}

              {eventEnded && (
                <div
                  role="status"
                  className="text-xs text-[#F3BF48] bg-[#F3BF48]/10 border border-[#F3BF48]/35 px-3.5 py-2.5 leading-relaxed"
                >
                  This event has already ended. Bookings are closed.
                </div>
              )}

              <button
                type="submit"
                disabled={
                  eventEnded ||
                  submitting ||
                  signingIn ||
                  !availability ||
                  availability.remaining === 0 ||
                  (Boolean(user) && !areMandatoryConsentsChecked(consent))
                }
                className="jashnika-btn-magenta w-full bg-[#E00087] hover:bg-[#F51D9E] text-white py-3.5 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Confirming Your Pass…'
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

              <p className="text-[11px] text-[#9582AA] leading-relaxed text-center">
                {paymentGateway.isLiveReady
                  ? `Secure checkout via ${paymentGateway.adapter.displayName}. Pass issues only after server-verified payment.`
                  : 'No payment card or UPI account is charged while preview mode is active. Consent acceptance versions & timestamps are recorded immutably.'}
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
