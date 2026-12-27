import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Calendar, MapPin, Clock, CheckCircle2, Lock } from 'lucide-react';
import type { User } from 'firebase/auth';
import { EventGalleryCarousel } from './EventGalleryCarousel';
import { getEventGallery } from '../lib/artwork';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);
import {
  calculatePricing,
  formatCategoryLabel,
  formatEventDate,
  formatEventTime,
  formatINR,
  getTierAvailability,
  validateBookingForm,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { EventRecord, TicketTier } from '../types';

interface EventDetailViewProps {
  event: EventRecord;
  tiers: TicketTier[];
  tiersLoading: boolean;
  user: User | null;
  signingIn: boolean;
  submitting: boolean;
  onBack: () => void;
  onSignIn: () => void;
  onOpenOrganizer: () => void;
  onSeedSampleProgram?: () => Promise<void>;
  seeding?: boolean;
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
  onBack,
  onSignIn,
  onOpenOrganizer,
  onSeedSampleProgram,
  seeding = false,
  onConfirmBooking,
}: EventDetailViewProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(2);
  const [attendeeName, setAttendeeName] = useState<string>(user?.displayName ?? '');
  const [attendeeEmail, setAttendeeEmail] = useState<string>(user?.email ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>('');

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const validationErrors = validateBookingForm({
      attendeeName,
      attendeeEmail,
      quantity: clampedQty,
      tier: selectedTier,
    });
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0 || !selectedTier) return;

    if (event.isPreview) {
      setSubmitError('This evening is part of the season preview. Publish it to the cloud catalog from the Organizer Console to enable live reservations.');
      return;
    }

    if (!user) {
      onSignIn();
      return;
    }

    try {
      await onConfirmBooking({
        tier: selectedTier,
        quantity: clampedQty,
        attendeeName: attendeeName.trim(),
        attendeeEmail: attendeeEmail.trim(),
      });
    } catch (err) {
      setSubmitError(parseFriendlyError(err, 'Unable to complete reservation.'));
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-8 md:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#A39E93] hover:text-[#F4EFE6] mb-8 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Program
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Editorial Program Details */}
        <div className="lg:col-span-7 space-y-10">
          <div>
            <p className="text-xs text-[#A39E93] mb-3">
              <span className="text-[#D4AF6A]">{formatCategoryLabel(event.category)}</span>
              <span aria-hidden="true"> · </span>
              <span>{event.organizerName}</span>
              {event.isPreview && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#D9A441]">Preview Edition</span>
                </>
              )}
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-medium leading-[1.08] text-[#F4EFE6] mb-3">
              {event.title}
            </h1>
            {event.subtitle && (
              <p className="text-base md:text-lg text-[#D5CFC3] leading-relaxed max-w-2xl">
                {event.subtitle}
              </p>
            )}
          </div>

          <EventGalleryCarousel
            slides={getEventGallery(event.artworkKey, event.category)}
            eventTitle={event.title}
            aspectClassName="aspect-[16/10]"
          />

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-[#F4EFE6]/10 text-sm">
            <div className="flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#6E6A61] mb-0.5">Date &amp; Curtain</dt>
                <dd className="font-mono text-[#F4EFE6] tabular-nums">
                  {formatEventDate(event.startAt)}
                </dd>
                <dd className="font-mono text-xs text-[#A39E93] tabular-nums">
                  {formatEventTime(event.startAt)}
                  {event.doorsAt ? ` · Doors ${event.doorsAt}` : ''}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#6E6A61] mb-0.5">Venue</dt>
                <dd className="text-[#F4EFE6]">{event.venue}</dd>
                <dd className="text-xs text-[#A39E93]">{event.city}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-xs text-[#6E6A61] mb-0.5">Runtime &amp; Attire</dt>
                <dd className="text-[#F4EFE6]">{event.durationLabel || '2 hours'}</dd>
                <dd className="text-xs text-[#A39E93]">{event.dressCode || 'Evening smart'}</dd>
              </div>
            </div>
          </dl>

          <div className="space-y-4 max-w-prose">
            <h2 className="font-display text-2xl text-[#F4EFE6]">About the Evening</h2>
            <p className="text-[15px] text-[#D5CFC3] leading-[1.75]">{event.summary}</p>
            {event.programNotes && (
              <p className="text-[15px] text-[#A39E93] leading-[1.75]">{event.programNotes}</p>
            )}
          </div>

          {Array.isArray(event.highlights) && event.highlights.length > 0 && (
            <div className="pt-4 border-t border-[#F4EFE6]/10 max-w-prose">
              <h2 className="font-display text-2xl text-[#F4EFE6] mb-4">Event Highlights</h2>
              <ul className="space-y-3">
                {event.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#D5CFC3]">
                    <span className="font-mono text-xs text-[#D4AF6A] pt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-6 border-t border-[#F4EFE6]/10">
            <h2 className="font-display text-2xl text-[#F4EFE6] mb-4">Venue Location Map</h2>
            <Suspense
              fallback={
                <div className="h-[320px] border border-[#F4EFE6]/12 bg-[#121216] flex items-center justify-center">
                  <p className="font-mono text-xs text-[#A39E93] tracking-[0.12em]">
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
          </div>
        </div>

        {/* Right: Ticket Reservation Box (Tariffs revealed only after Sign-In / Registration) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#121216] border border-[#F4EFE6]/12 p-6 md:p-8">
          <div className="mb-6 pb-4 border-b border-[#F4EFE6]/10">
            <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] uppercase mb-1">
              {user ? 'Box Office Reservation' : 'Private Patron Admission'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl text-[#F4EFE6]">
              {user ? 'Select Seating Tier' : 'Experience & Seating Tiers'}
            </h2>
          </div>

          {tiersLoading ? (
            <div className="space-y-3 mb-6">
              {[0, 1].map((i) => (
                <div key={i} className="h-20 bg-[#18181E] animate-pulse" />
              ))}
            </div>
          ) : tiers.length === 0 ? (
            <p className="text-sm text-[#A39E93] py-6">
              No seating tiers are configured for this event yet.
            </p>
          ) : !user ? (
            <div className="space-y-6">
              <ul className="space-y-2.5" aria-label="Available seating tier previews">
                {tiers.map((tier) => {
                  const avail = getTierAvailability(tier);
                  const toneColor =
                    avail.tone === 'soldout'
                      ? 'text-[#D16B6B]'
                      : avail.tone === 'low'
                        ? 'text-[#D9A441]'
                        : 'text-[#7FB08E]';
                  const statusLabel =
                    avail.tone === 'soldout'
                      ? 'Sold Out'
                      : avail.tone === 'low'
                        ? 'Limited availability'
                        : 'Available for members';
                  return (
                    <li
                      key={tier.id}
                      className="p-4 border border-[#F4EFE6]/10 bg-[#0B0B0D]/40"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4EFE6]">{tier.name}</p>
                          {tier.description && (
                            <p className="text-xs text-[#A39E93] mt-1 leading-relaxed">
                              {tier.description}
                            </p>
                          )}
                          <p className={`text-xs mt-2 font-mono ${toneColor}`}>
                            {statusLabel}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#D4AF6A] whitespace-nowrap shrink-0 pt-0.5">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Members
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="border border-[#D4AF6A]/35 bg-[#0B0B0D]/70 p-6 text-center space-y-4">
                <Lock className="w-6 h-6 text-[#D4AF6A] mx-auto" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-2xl text-[#F4EFE6] mb-1.5">
                    Unlock Ticket Pricing
                  </h3>
                  <p className="text-xs text-[#A39E93] leading-relaxed">
                    Exact seating tariffs, fee details, and live seat reservations become visible
                    immediately once you register or sign in with Google.
                  </p>
                </div>
                {event.isPreview ? (
                  <button
                    type="button"
                    onClick={onOpenOrganizer}
                    className="w-full bg-[#D4AF6A] text-[#0B0B0D] py-3 text-xs uppercase tracking-[0.12em] font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer"
                  >
                    Open Organizer Console
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className="w-full bg-[#D4AF6A] text-[#0B0B0D] py-3 text-xs uppercase tracking-[0.12em] font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {signingIn ? 'Opening Sign-In…' : 'Register / Sign In to View Pricing'}
                  </button>
                )}
                <p className="text-[11px] text-[#6E6A61]">
                  Complimentary registration · Instant digital QR pass
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Seating tier options</legend>
                {tiers.map((tier) => {
                  const avail = getTierAvailability(tier);
                  const isSelected = selectedTier?.id === tier.id;
                  const toneColor =
                    avail.tone === 'soldout'
                      ? 'text-[#D16B6B]'
                      : avail.tone === 'low'
                        ? 'text-[#D9A441]'
                        : 'text-[#7FB08E]';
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
                          ? 'border-[#D4AF6A] bg-[#18181E]'
                          : 'border-[#F4EFE6]/10 bg-[#0B0B0D]/40 hover:border-[#F4EFE6]/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#F4EFE6]">{tier.name}</span>
                            {isSelected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0" aria-hidden="true" />
                            )}
                          </div>
                          {tier.description && (
                            <p className="text-xs text-[#A39E93] mt-1 leading-relaxed">
                              {tier.description}
                            </p>
                          )}
                          <p className={`text-xs mt-2 font-mono tabular-nums ${toneColor}`}>
                            {avail.label} · Max {tier.maxPerOrder} per order
                          </p>
                        </div>
                        <span className="font-mono text-sm text-[#F4EFE6] whitespace-nowrap shrink-0 tabular-nums">
                          {formatINR(tier.price)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                {errors.tier && <p className="text-xs text-[#D16B6B]">{errors.tier}</p>}
              </fieldset>

              {/* Quantity stepper */}
              <div className="flex items-center justify-between py-4 border-y border-[#F4EFE6]/10">
                <div>
                  <label htmlFor="seat-quantity" className="text-sm font-medium text-[#F4EFE6] block">
                    Number of Seats
                  </label>
                  <p className="text-xs text-[#6E6A61]">
                    {availability
                      ? `Up to ${availability.maxSelectable} seats for ${selectedTier?.name}`
                      : ''}
                  </p>
                </div>
                <div className="inline-flex items-center border border-[#F4EFE6]/20 bg-[#0B0B0D]">
                  <button
                    type="button"
                    aria-label="Decrease seat quantity"
                    disabled={!availability || clampedQty <= 1}
                    onClick={() => setQuantity(Math.max(1, clampedQty - 1))}
                    className="p-2.5 text-[#F4EFE6] hover:text-[#D4AF6A] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <output
                    id="seat-quantity"
                    className="w-10 text-center font-mono text-sm text-[#F4EFE6] tabular-nums"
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
                    className="p-2.5 text-[#F4EFE6] hover:text-[#D4AF6A] disabled:opacity-35 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {errors.quantity && <p className="text-xs text-[#D16B6B]">{errors.quantity}</p>}

              {/* Guest details */}
              <div className="space-y-4">
                <div>
                  <label htmlFor="attendee-name" className="block text-xs text-[#A39E93] mb-1.5">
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
                    className="w-full bg-[#0B0B0D] border border-[#F4EFE6]/15 px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A] transition-colors"
                  />
                  {errors.attendeeName && (
                    <p className="text-xs text-[#D16B6B] mt-1">{errors.attendeeName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="attendee-email" className="block text-xs text-[#A39E93] mb-1.5">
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
                    className="w-full bg-[#0B0B0D] border border-[#F4EFE6]/15 px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A] transition-colors"
                  />
                  {errors.attendeeEmail && (
                    <p className="text-xs text-[#D16B6B] mt-1">{errors.attendeeEmail}</p>
                  )}
                </div>
              </div>

              {/* Exact pricing summary */}
              <dl className="space-y-2 pt-4 border-t border-[#F4EFE6]/10 text-sm">
                <div className="flex items-center justify-between text-[#A39E93]">
                  <dt>
                    {selectedTier?.name ?? 'Seats'} × {clampedQty}
                  </dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#A39E93]">
                  <dt>Box Office Fee (4%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.serviceFee)}</dd>
                </div>
                <div className="flex items-center justify-between text-[#A39E93]">
                  <dt>GST (18%)</dt>
                  <dd className="font-mono tabular-nums">{formatINR(pricing.taxAmount)}</dd>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#F4EFE6]/10 text-[#F4EFE6] font-semibold">
                  <dt>Total Payable</dt>
                  <dd className="font-mono text-lg tabular-nums">{formatINR(pricing.totalAmount)}</dd>
                </div>
              </dl>

              {submitError && (
                <div
                  role="alert"
                  className="text-xs text-[#D16B6B] bg-[#D16B6B]/10 border border-[#D16B6B]/30 px-3.5 py-2.5 leading-relaxed"
                >
                  {submitError}
                </div>
              )}

              {event.isPreview ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#D9A441] leading-relaxed">
                    Preview program — publish the 6 Lalkothi, Jaipur events to enable live
                    reservations, QR passes, and refunds.
                  </p>
                  {onSeedSampleProgram && (
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void onSeedSampleProgram()}
                      className="w-full bg-[#D4AF6A] text-[#0B0B0D] py-3 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {seeding ? 'Publishing 6 Events…' : 'Publish 6 Jaipur Events Now'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenOrganizer}
                    className="w-full border border-[#F4EFE6]/20 text-[#F4EFE6] py-2.5 text-xs uppercase tracking-[0.1em] font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
                  >
                    Open Organizer Console
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || signingIn || !availability || availability.remaining === 0}
                  className="w-full bg-[#D4AF6A] text-[#0B0B0D] py-3 text-sm font-semibold hover:bg-[#E2C48A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Confirming Seats…'
                    : availability && availability.remaining === 0
                      ? 'Sold Out'
                      : `Confirm Reservation · ${formatINR(pricing.totalAmount)}`}
                </button>
              )}

              <p className="text-[11px] text-[#6E6A61] leading-relaxed text-center">
                No payment card is charged in this version. Confirming creates a persistent cloud
                reservation and issues an instant QR digital pass.
              </p>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
