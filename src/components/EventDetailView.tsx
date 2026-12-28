import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { EventGalleryCarousel } from './EventGalleryCarousel';
import { getEventGallery } from '../lib/artwork';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);
import {
  areMandatoryConsentsChecked,
  buildConsolidatedConsent,
  calculatePricing,
  computePolicyVersionSignature,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayVenue,
  formatEventTime,
  formatINR,
  getTierAvailability,
  isEventBookableStatus,
  isEventEnded,
  isEventTba,
  validateBookingForm,
  type CheckoutConsentState,
} from '../lib/domain';
import { parseEventProgramNotes, splitLinesOrItems } from '../lib/eventMeta';
import { sanitizeExternalUrl } from '../lib/security';
import { LEGAL_POLICIES, mergePolicyWithOverride } from '../lib/legalPolicies';
import { resolvePaymentGateway } from '../lib/payments';
import { parseFriendlyError } from '../lib/firestoreError';
import { buildHashUrl, type PolicySlug } from '../lib/router';
import type { EventRecord, PolicyDocument, TicketTier } from '../types';

const INITIAL_CONSENT: CheckoutConsentState = buildConsolidatedConsent(false, false);

interface EventDetailViewProps {
  event: EventRecord;
  tiers: TicketTier[];
  tiersLoading: boolean;
  user: User | null;
  signingIn: boolean;
  submitting: boolean;
  policyOverrides?: Record<string, Partial<PolicyDocument>>;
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
  policyOverrides = {},
  onBack,
  onSignIn,
  onOpenEnquiry,
  onOpenPartners,
  onConfirmBooking,
}: EventDetailViewProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [attendeeName, setAttendeeName] = useState<string>(user?.displayName ?? '');
  const [attendeeEmail, setAttendeeEmail] = useState<string>(user?.email ?? '');
  const [consent, setConsent] = useState<CheckoutConsentState>(INITIAL_CONSENT);
  const [consentVersionSig, setConsentVersionSig] = useState<string>('');
  const [policyModalSlug, setPolicyModalSlug] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>('');
  const submittingRef = useRef(false);

  const eventTba = useMemo(() => isEventTba(event), [event]);
  const eventBookable = useMemo(() => isEventBookableStatus(event.status), [event.status]);
  const paymentGateway = useMemo(() => resolvePaymentGateway(), []);
  const parsedProgram = useMemo(() => parseEventProgramNotes(event.programNotes), [event.programNotes]);
  const ext = parsedProgram.details;
  const safeMapUrl = useMemo(() => sanitizeExternalUrl(ext.mapUrl), [ext.mapUrl]);
  const scheduleItems = useMemo(() => splitLinesOrItems(ext.schedule), [ext.schedule]);

  const currentPolicyVersions = useMemo(() => {
    const map: Record<string, string> = {};
    for (const base of LEGAL_POLICIES) {
      if (['terms', 'booking-policy', 'refund-policy', 'privacy', 'event-rules'].includes(base.slug)) {
        map[base.slug] = mergePolicyWithOverride(base, policyOverrides[base.slug]).version;
      }
    }
    return map;
  }, [policyOverrides]);
  const currentVersionSig = useMemo(
    () => computePolicyVersionSignature(currentPolicyVersions),
    [currentPolicyVersions]
  );

  useEffect(() => {
    setSelectedTierId('');
    setQuantity(1);
    setConsent(INITIAL_CONSENT);
    setConsentVersionSig('');
    setErrors({});
    setSubmitError('');
  }, [event.id]);

  // Require fresh consent if material policy versions change while checkout is open
  useEffect(() => {
    if (consent.acceptedAllPolicies && consentVersionSig && consentVersionSig !== currentVersionSig) {
      setConsent(INITIAL_CONSENT);
      setConsentVersionSig('');
      setErrors((prev) => ({
        ...prev,
        policies: 'Our policies were updated. Please review and tick the consent checkbox again to proceed.',
      }));
    }
  }, [consent.acceptedAllPolicies, consentVersionSig, currentVersionSig]);

  useEffect(() => {
    if (user) {
      setAttendeeName((prev) => prev || user.displayName || '');
      setAttendeeEmail(user.email || '');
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
  const modalPolicy = useMemo(() => {
    if (!policyModalSlug) return null;
    const base = LEGAL_POLICIES.find((p) => p.slug === policyModalSlug) ?? LEGAL_POLICIES[0];
    return mergePolicyWithOverride(base, policyOverrides[base.slug]);
  }, [policyModalSlug, policyOverrides]);

  const openPolicyLink = (slug: string, e: React.MouseEvent) => {
    e.preventDefault();
    setPolicyModalSlug(slug);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittingRef.current) return;
    setSubmitError('');

    if (eventTba) {
      setSubmitError(
        'Date, venue, and ticket pricing for this event are To Be Announced. Please join the waitlist or send an enquiry.'
      );
      return;
    }

    if (!eventBookable) {
      setSubmitError(
        event.status === 'postponed'
          ? 'This event has been postponed. New bookings are paused while updated schedule details are confirmed.'
          : event.status === 'cancelled'
            ? 'This event has been cancelled. Bookings are closed.'
            : 'Bookings are only open for published events.'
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

    if (!user.emailVerified) {
      setSubmitError(
        'Your account email is not verified yet. Please sign in with a verified Google account to book tickets.'
      );
      return;
    }

    const effectiveEmail = (user.email || attendeeEmail).trim();
    const validationErrors = validateBookingForm({
      attendeeName,
      attendeeEmail: effectiveEmail,
      quantity: clampedQty,
      tier: selectedTier,
    });
    if (!areMandatoryConsentsChecked(consent)) {
      validationErrors.policies =
        'Please review and tick the policy consent checkbox before confirming your booking.';
    }
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || !selectedTier) return;

    submittingRef.current = true;
    try {
      await onConfirmBooking({
        tier: selectedTier,
        quantity: clampedQty,
        attendeeName: attendeeName.trim(),
        attendeeEmail: effectiveEmail,
        consent,
      });
    } catch (err) {
      setSubmitError(parseFriendlyError(err, 'Unable to complete pass booking. Your selections have been preserved.'));
    } finally {
      submittingRef.current = false;
    }
  };

  const renderPolicyAnchor = (slug: string, label: string) => (
    <a
      href={buildHashUrl(`/policies/${slug}`)}
      onClick={(e) => openPolicyLink(slug, e)}
      className="text-[#F3BF48] underline hover:text-[#F8D477] font-medium"
    >
      {label}
    </a>
  );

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

      {!eventBookable && !eventTba && (
        <div
          role="alert"
          className="mb-8 flex items-start gap-3 border border-[#F3BF48]/50 bg-[#281035] p-5 text-sm text-[#FAF5EE]"
        >
          <AlertTriangle className="w-5 h-5 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-xl text-[#F3BF48] uppercase tracking-[0.04em]">
              Event {event.status}
            </p>
            <p className="text-xs text-[#E3D9EC] leading-relaxed">
              {event.status === 'postponed'
                ? 'This event has been postponed. New bookings are paused. Existing ticket holders keep valid passes for the revised date or may request a refund per our Refund Policy.'
                : event.status === 'cancelled'
                  ? 'This event has been cancelled and bookings are closed. Existing confirmed ticket holders may track refund status in their Customer Dashboard.'
                  : 'This event is currently not open for public bookings.'}
            </p>
            {event.statusNote && (
              <p className="text-xs text-[#F3BF48] font-mono pt-1">Note from Admin: {event.statusNote}</p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Editorial Program Details */}
        <div className="lg:col-span-7 space-y-10">
          <div>
            <p className="text-xs text-[#B8A9C7] mb-3">
              <span className="text-[#F3BF48]">{ext.customType || formatCategoryLabel(event.category)}</span>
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
                    : `${formatEventTime(event.startAt)}${ext.endTime ? ` – ${ext.endTime}` : ''}${event.doorsAt ? ` · Doors ${event.doorsAt}` : ''}`}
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
                  {eventTba ? 'Exact location shared upon confirmation' : ext.fullAddress || event.city}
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
              {eventTba ? 'About This Edition' : 'About This Event'}
            </h2>
            <p className="text-[15px] text-[#E3D9EC] leading-[1.75]">{event.summary}</p>
            {parsedProgram.notes && (
              <p className="text-[15px] text-[#B8A9C7] leading-[1.75]">{parsedProgram.notes}</p>
            )}
          </div>

          {(ext.agePolicy || ext.foodBeverage || ext.parkingGate || ext.hostContact || ext.inclusions || ext.rules) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              {ext.agePolicy && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Age &amp; Entry Policy</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.agePolicy}</p>
                </div>
              )}
              {ext.foodBeverage && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Food &amp; Drinks</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.foodBeverage}</p>
                </div>
              )}
              {ext.inclusions && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">What&rsquo;s Included</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.inclusions}</p>
                </div>
              )}
              {ext.rules && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Rules &amp; Guidelines</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.rules}</p>
                </div>
              )}
              {ext.parkingGate && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Gate &amp; Parking</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.parkingGate}</p>
                </div>
              )}
              {ext.hostContact && (
                <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-4 text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Event Desk Contact</p>
                  <p className="text-[#E3D9EC] leading-relaxed">{ext.hostContact}</p>
                </div>
              )}
            </div>
          )}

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

          {scheduleItems.length > 0 && (
            <div className="pt-4 border-t border-[#F6F1F8]/10 max-w-prose">
              <h2 className="font-display text-2xl text-[#F6F1F8] mb-4">Schedule &amp; Itinerary</h2>
              <ul className="space-y-2.5">
                {scheduleItems.map((slot, idx) => (
                  <li key={idx} className="text-sm text-[#E3D9EC] bg-[#281035]/60 border border-[#F6F1F8]/10 px-4 py-2.5">
                    {slot}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(ext.refundPolicyNote || ext.reschedulePolicyNote) && (
            <div className="pt-4 border-t border-[#F6F1F8]/10 space-y-3">
              <h2 className="font-display text-2xl text-[#F6F1F8]">Refund &amp; Reschedule Notes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                {ext.refundPolicyNote && (
                  <div className="bg-[#14091E] border border-[#F3BF48]/30 p-4 space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Cancellation &amp; Refund</p>
                    <p className="text-[#E3D9EC] leading-relaxed">{ext.refundPolicyNote}</p>
                  </div>
                )}
                {ext.reschedulePolicyNote && (
                  <div className="bg-[#14091E] border border-[#F3BF48]/30 p-4 space-y-1">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Postponement &amp; Reschedule</p>
                    <p className="text-[#E3D9EC] leading-relaxed">{ext.reschedulePolicyNote}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {ext.faqs.length > 0 && (
            <div className="pt-4 border-t border-[#F6F1F8]/10 space-y-3">
              <h2 className="font-display text-2xl text-[#F6F1F8]">Event FAQs</h2>
              <div className="divide-y divide-[#F6F1F8]/10 border border-[#F6F1F8]/12 bg-[#281035]/60">
                {ext.faqs.map((faq, idx) => (
                  <div key={idx} className="p-4 space-y-1">
                    <p className="text-sm font-semibold text-[#F6F1F8]">{faq.question}</p>
                    <p className="text-xs text-[#E3D9EC] leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-6 border-t border-[#F6F1F8]/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-2xl text-[#F6F1F8]">Venue Location Map</h2>
              {safeMapUrl && (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#F3BF48] underline hover:text-[#F8D477]"
                >
                  Open Directions →
                </a>
              )}
            </div>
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
                  subtitle={`Hosted by ${event.organizerName}`}
                  heightClassName="h-[320px]"
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Right: Ticket Reservation Box */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#281035] border border-[#F6F1F8]/12 p-6 md:p-8">
          <div className="mb-6 pb-4 border-b border-[#F6F1F8]/10">
            <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em] uppercase mb-1">
              {eventTba
                ? 'Official Announcement Pending'
                : !eventBookable
                  ? `Bookings ${event.status}`
                  : 'Transparent Public Pricing'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl text-[#F6F1F8]">
              {eventTba
                ? 'Join Waitlist & Enquiries'
                : !eventBookable
                  ? 'Bookings Unavailable'
                  : 'Select Pass & Book'}
            </h2>
          </div>

          {eventTba ? (
            <div className="space-y-5">
              <div className="border border-[#F3BF48]/35 bg-[#14091E]/70 p-6 space-y-3">
                <BellRing className="w-6 h-6 text-[#F3BF48]" aria-hidden="true" />
                <h3 className="font-display text-2xl text-[#F6F1F8]">Date, Venue &amp; Price — TBA</h3>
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
          ) : !eventBookable ? (
            <div className="space-y-4">
              <div className="border border-[#F3BF48]/35 bg-[#14091E]/70 p-5 text-xs text-[#E3D9EC] leading-relaxed space-y-2">
                <p className="font-semibold text-[#F3BF48] uppercase">
                  Event currently marked {event.status}
                </p>
                <p>
                  {event.status === 'postponed'
                    ? 'New bookings are paused until the rescheduled date is confirmed. Existing pass holders can view updates in Customer Dashboard.'
                    : 'Bookings are closed for this event. If you hold an existing pass, visit your Customer Dashboard to track refund status.'}
                </p>
                {event.statusNote && <p className="font-mono text-[#F3BF48]">Reason: {event.statusNote}</p>}
              </div>
              {onOpenEnquiry && (
                <button
                  type="button"
                  onClick={onOpenEnquiry}
                  className="w-full border border-[#F3BF48]/60 text-[#F3BF48] hover:bg-[#F3BF48] hover:text-[#14091E] py-3 text-xs font-semibold cursor-pointer"
                >
                  Contact Support Desk
                </button>
              )}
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

              {/* ONE Consolidated Mandatory Policy Consent Checkbox */}
              {user && (
                <div className="space-y-2.5 pt-3 border-t border-[#F6F1F8]/10">
                  <label className="flex items-start gap-2.5 text-xs text-[#E3D9EC] leading-relaxed cursor-pointer">
                    <input
                      id="consolidated-policy-consent"
                      type="checkbox"
                      checked={consent.acceptedAllPolicies}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setConsent(buildConsolidatedConsent(checked, consent.marketingOptIn));
                        setConsentVersionSig(checked ? currentVersionSig : '');
                        if (errors.policies) setErrors((prev) => ({ ...prev, policies: '' }));
                      }}
                      className="mt-1 accent-[#E00087] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <span>
                      I have read and agree to the{' '}
                      {renderPolicyAnchor('terms', 'Terms & Conditions')},{' '}
                      {renderPolicyAnchor('booking-policy', 'Booking and Cancellation Policy')},{' '}
                      {renderPolicyAnchor('refund-policy', 'Refund Policy')},{' '}
                      {renderPolicyAnchor('privacy', 'Privacy Policy')}, and{' '}
                      {renderPolicyAnchor('event-rules', 'all other applicable JASHNIKA EVENTS policies')}.
                      {' '}I understand that event cancellation, rescheduling, refunds, and other
                      terms will be handled according to the applicable policies and law.
                    </span>
                  </label>
                  <p className="text-[10px] text-[#9582AA] pl-6 leading-relaxed">
                    Clicking any policy link opens a quick reader modal without losing your checkout
                    progress. Nothing here waives non-waivable statutory consumer rights under Indian law.
                  </p>
                  {errors.policies && <p className="text-xs text-[#FF6B8B] pl-6">{errors.policies}</p>}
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
                  : 'No payment card or UPI account is charged while preview mode is active. Policy consent & version details are stored durably in UTC.'}
              </p>
            </form>
          )}
        </aside>
      </div>

      {/* Non-destructive In-Page Policy Reader Modal (keeps checkout state intact!) */}
      {modalPolicy && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-[#281035] border border-[#F3BF48]/45 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#F6F1F8]/10 gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">
                  Version {modalPolicy.version} · Effective {modalPolicy.effectiveDate}
                </p>
                <h3 id="policy-modal-title" className="font-display text-xl font-bold text-[#F6F1F8] truncate">
                  {modalPolicy.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPolicyModalSlug(null)}
                aria-label="Close policy reader"
                className="p-1.5 text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-3 border-b border-[#F6F1F8]/10 flex flex-wrap gap-1.5 bg-[#14091E]/60">
              {LEGAL_POLICIES.slice(0, 6).map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => setPolicyModalSlug(p.slug)}
                  className={`px-2 py-1 text-[10px] border cursor-pointer ${
                    modalPolicy.slug === p.slug
                      ? 'border-[#E00087] bg-[#E00087]/20 text-white'
                      : 'border-[#F6F1F8]/15 text-[#B8A9C7] hover:text-[#F6F1F8]'
                  }`}
                >
                  {p.shortTitle}
                </button>
              ))}
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#E3D9EC] leading-relaxed">
              <p className="text-sm text-[#F6F1F8] font-medium">{modalPolicy.summary}</p>
              {modalPolicy.sections.map((s, idx) => (
                <div key={idx} className="space-y-1.5">
                  <h4 className="font-display text-base font-bold text-[#F3BF48]">{s.heading}</h4>
                  {s.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                  {s.bullets && (
                    <ul className="list-disc pl-5 space-y-1 text-[#B8A9C7]">
                      {s.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            <div className="px-5 py-3.5 border-t border-[#F6F1F8]/10 bg-[#14091E]/60 flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#B8A9C7]">Your checkout selections remain saved.</span>
              <button
                type="button"
                onClick={() => setPolicyModalSlug(null)}
                className="bg-[#F3BF48] text-[#14091E] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Return to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
