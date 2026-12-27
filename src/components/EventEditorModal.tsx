import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ARTWORK_OPTIONS } from '../lib/artwork';
import { BLUEPRINT_LIMITS, DEFAULT_CITY, toISTDatetimeLocalValue, validateEventDraft } from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type {
  ArtworkKey,
  EventCategory,
  EventDraftInput,
  EventRecord,
  EventStatus,
  TicketTier,
} from '../types';

interface EventEditorModalProps {
  existingEvent?: EventRecord | null;
  existingTiers?: TicketTier[];
  defaultOrganizerName: string;
  isStaff?: boolean;
  onClose: () => void;
  onSave: (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => Promise<void>;
}

const toLocalDatetimeValue = toISTDatetimeLocalValue;

export function EventEditorModal({
  existingEvent,
  existingTiers,
  defaultOrganizerName,
  isStaff = true,
  onClose,
  onSave,
}: EventEditorModalProps) {
  const [draft, setDraft] = useState<EventDraftInput>(() => {
    if (existingEvent) {
      return {
        title: existingEvent.title,
        subtitle: existingEvent.subtitle,
        organizerName: existingEvent.organizerName,
        category: existingEvent.category,
        city: existingEvent.city,
        venue: existingEvent.venue,
        dressCode: existingEvent.dressCode,
        startAt: toLocalDatetimeValue(existingEvent.startAt),
        doorsAt: existingEvent.doorsAt,
        durationLabel: existingEvent.durationLabel,
        status: existingEvent.status,
        artworkKey: existingEvent.artworkKey,
        featured: existingEvent.featured,
        summary: existingEvent.summary,
        programNotes: existingEvent.programNotes,
        highlightsText: Array.isArray(existingEvent.highlights) ? existingEvent.highlights.join('\n') : '',
        tiers:
          existingTiers && existingTiers.length > 0
            ? existingTiers.map((t) => ({
                id: t.id,
                name: t.name,
                description: t.description,
                price: String(t.price),
                capacity: String(t.capacity),
                maxPerOrder: String(t.maxPerOrder),
                soldCount: t.soldCount,
              }))
            : [
                {
                  name: 'General Entry Pass',
                  description: 'Full event access, welcome refreshment, and live entertainment.',
                  price: '500',
                  capacity: '200',
                  maxPerOrder: '10',
                },
              ],
      };
    }
    return {
      title: '',
      subtitle: '',
      organizerName: defaultOrganizerName,
      category: 'festival',
      city: DEFAULT_CITY,
      venue: '',
      dressCode: 'Traditional festive or party chic',
      startAt: toLocalDatetimeValue(),
      doorsAt: '6:00 PM',
      durationLabel: '4 hours',
      status: 'published',
      artworkKey: 'kite',
      featured: false,
      summary: '',
      programNotes: '',
      highlightsText: '',
      tiers: [
        {
          name: 'General Entry Pass',
          description: 'Full event access, welcome refreshment, and live entertainment.',
          price: '500',
          capacity: '200',
          maxPerOrder: '10',
        },
      ],
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const addTier = () => {
    if (draft.tiers.length >= BLUEPRINT_LIMITS.MAX_TIERS) return;
    setDraft((prev) => ({
      ...prev,
      tiers: [
        ...prev.tiers,
        { name: '', description: '', price: '599', capacity: '100', maxPerOrder: '10' },
      ],
    }));
  };

  const removeTier = (index: number) => {
    const target = draft.tiers[index];
    if (draft.tiers.length <= 1 || (target.soldCount ?? 0) > 0) return;
    setDraft((prev) => ({
      ...prev,
      tiers: prev.tiers.filter((_, idx) => idx !== index),
    }));
  };

  const updateTier = (index: number, field: 'name' | 'description' | 'price' | 'capacity' | 'maxPerOrder', value: string) => {
    setDraft((prev) => ({
      ...prev,
      tiers: prev.tiers.map((tier, idx) => (idx === index ? { ...tier, [field]: value } : tier)),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    const validation = validateEventDraft(draft);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    setSaving(true);
    try {
      await onSave(draft, existingEvent?.id, existingTiers);
      onClose();
    } catch (err) {
      setSaveError(parseFriendlyError(err, 'Unable to save event.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-editor-title"
    >
      <div className="w-full max-w-3xl bg-[#281035] border border-[#F6F1F8]/15 my-6 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F6F1F8]/10 sticky top-0 bg-[#281035] z-10">
          <div>
            <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em]">
              {existingEvent ? 'Edit Event' : 'New Listing'}
            </p>
            <h2 id="event-editor-title" className="font-display text-2xl text-[#F6F1F8]">
              {existingEvent ? existingEvent.title : 'Create Curated Event'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event editor"
            className="p-1.5 text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="ev-title" className="block text-xs text-[#B8A9C7] mb-1">
                Event Title
              </label>
              <input
                id="ev-title"
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g. Kite Festival 2027"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.title && <p className="text-xs text-[#FF6B8B] mt-1">{errors.title}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ev-subtitle" className="block text-xs text-[#B8A9C7] mb-1">
                Editorial Subtitle
              </label>
              <input
                id="ev-subtitle"
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                placeholder="One-line curatorial subtitle"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.subtitle && <p className="text-xs text-[#FF6B8B] mt-1">{errors.subtitle}</p>}
            </div>

            <div>
              <label htmlFor="ev-org" className="block text-xs text-[#B8A9C7] mb-1">
                Presenting House / Organizer
              </label>
              <input
                id="ev-org"
                type="text"
                value={draft.organizerName}
                onChange={(e) => setDraft({ ...draft, organizerName: e.target.value })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.organizerName && (
                <p className="text-xs text-[#FF6B8B] mt-1">{errors.organizerName}</p>
              )}
            </div>

            <div>
              <label htmlFor="ev-cat" className="block text-xs text-[#B8A9C7] mb-1">
                Category
              </label>
              <select
                id="ev-cat"
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as EventCategory })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              >
                <option value="festival">Kite Festival</option>
                <option value="wedding">Wedding</option>
                <option value="birthday">Birthday</option>
                <option value="farewell">Farewell Party</option>
                <option value="friends">Friends Party</option>
                <option value="concert">Concert</option>
                <option value="gala">Gala</option>
                <option value="cultural">Cultural Showcase</option>
              </select>
            </div>

            <div>
              <label htmlFor="ev-city" className="block text-xs text-[#B8A9C7] mb-1">
                City
              </label>
              <input
                id="ev-city"
                type="text"
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.city && <p className="text-xs text-[#FF6B8B] mt-1">{errors.city}</p>}
            </div>

            <div>
              <label htmlFor="ev-venue" className="block text-xs text-[#B8A9C7] mb-1">
                Venue / Hall
              </label>
              <input
                id="ev-venue"
                type="text"
                value={draft.venue}
                onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
                placeholder="e.g. Jaipur Palace Lawns (or Venue To Be Announced)"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.venue && <p className="text-xs text-[#FF6B8B] mt-1">{errors.venue}</p>}
            </div>

            <div>
              <label htmlFor="ev-start" className="block text-xs text-[#B8A9C7] mb-1">
                Date &amp; Curtain Time (IST)
              </label>
              <input
                id="ev-start"
                type="datetime-local"
                value={draft.startAt}
                onChange={(e) => setDraft({ ...draft, startAt: e.target.value })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] font-mono focus:border-[#F3BF48]"
              />
              {errors.startAt && <p className="text-xs text-[#FF6B8B] mt-1">{errors.startAt}</p>}
            </div>

            <div>
              <label htmlFor="ev-doors" className="block text-xs text-[#B8A9C7] mb-1">
                Doors Open
              </label>
              <input
                id="ev-doors"
                type="text"
                value={draft.doorsAt}
                onChange={(e) => setDraft({ ...draft, doorsAt: e.target.value })}
                placeholder="e.g. 6:30 PM"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.doorsAt && <p className="text-xs text-[#FF6B8B] mt-1">{errors.doorsAt}</p>}
            </div>

            <div>
              <label htmlFor="ev-dress" className="block text-xs text-[#B8A9C7] mb-1">
                Dress Code
              </label>
              <input
                id="ev-dress"
                type="text"
                value={draft.dressCode}
                onChange={(e) => setDraft({ ...draft, dressCode: e.target.value })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.dressCode && <p className="text-xs text-[#FF6B8B] mt-1">{errors.dressCode}</p>}
            </div>

            <div>
              <label htmlFor="ev-duration" className="block text-xs text-[#B8A9C7] mb-1">
                Runtime
              </label>
              <input
                id="ev-duration"
                type="text"
                value={draft.durationLabel}
                onChange={(e) => setDraft({ ...draft, durationLabel: e.target.value })}
                placeholder="e.g. 2h 15m"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.durationLabel && <p className="text-xs text-[#FF6B8B] mt-1">{errors.durationLabel}</p>}
            </div>

            <div>
              <label htmlFor="ev-status" className="block text-xs text-[#B8A9C7] mb-1">
                Publication Status
              </label>
              <select
                id="ev-status"
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as EventStatus })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              >
                <option value="published">Published (Live for Booking)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label htmlFor="ev-art" className="block text-xs text-[#B8A9C7] mb-1">
                Event Photo Gallery
              </label>
              <select
                id="ev-art"
                value={draft.artworkKey}
                onChange={(e) => setDraft({ ...draft, artworkKey: e.target.value as ArtworkKey })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              >
                {ARTWORK_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex items-center gap-2 pt-1">
              <input
                id="ev-featured"
                type="checkbox"
                checked={draft.featured}
                disabled={!isStaff}
                onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
                className="accent-[#F3BF48] w-4 h-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <label
                htmlFor="ev-featured"
                className={`text-xs ${isStaff ? 'text-[#E3D9EC] cursor-pointer' : 'text-[#9582AA] cursor-not-allowed'}`}
              >
                Feature on the main marquee hero
                {!isStaff ? ' (requires staff role)' : ''}
              </label>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ev-summary" className="block text-xs text-[#B8A9C7] mb-1">
                Synopsis
              </label>
              <textarea
                id="ev-summary"
                rows={3}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                placeholder="Describe the celebration, venue ambience, hospitality, and guest experience…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.summary && <p className="text-xs text-[#FF6B8B] mt-1">{errors.summary}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ev-notes" className="block text-xs text-[#B8A9C7] mb-1">
                Program Notes (Optional)
              </label>
              <textarea
                id="ev-notes"
                rows={2}
                value={draft.programNotes}
                onChange={(e) => setDraft({ ...draft, programNotes: e.target.value })}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.programNotes && <p className="text-xs text-[#FF6B8B] mt-1">{errors.programNotes}</p>}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="ev-highlights" className="block text-xs text-[#B8A9C7] mb-1">
                Highlights (One per line, max 8)
              </label>
              <textarea
                id="ev-highlights"
                rows={3}
                value={draft.highlightsText}
                onChange={(e) => setDraft({ ...draft, highlightsText: e.target.value })}
                placeholder={'Live DJ & Rajasthani dhol\nCurated welcome drinks & snacks\nDedicated VIP family seating'}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48]"
              />
              {errors.highlights && <p className="text-xs text-[#FF6B8B] mt-1">{errors.highlights}</p>}
            </div>
          </div>

          {/* Ticket Tiers */}
          <div className="pt-5 border-t border-[#F6F1F8]/10 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl text-[#F6F1F8]">Pass Tiers</h3>
                <p className="text-xs text-[#9582AA]">Configure 1 to 4 pass tiers with prices and capacities.</p>
              </div>
              {draft.tiers.length < BLUEPRINT_LIMITS.MAX_TIERS && (
                <button
                  type="button"
                  onClick={addTier}
                  className="inline-flex items-center gap-1.5 border border-[#F3BF48]/60 text-[#F3BF48] px-3 py-1.5 text-xs font-medium hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Tier
                </button>
              )}
            </div>
            {errors.tiers && <p className="text-xs text-[#FF6B8B]">{errors.tiers}</p>}

            <div className="space-y-3">
              {draft.tiers.map((tier, idx) => (
                <div
                  key={tier.id || `new-${idx}`}
                  className="p-4 border border-[#F6F1F8]/10 bg-[#14091E]/60 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[#F3BF48]">
                      Tier 0{idx + 1}
                      {typeof tier.soldCount === 'number' && tier.soldCount > 0
                        ? ` · ${tier.soldCount} sold`
                        : ''}
                    </span>
                    {draft.tiers.length > 1 && (tier.soldCount ?? 0) === 0 && (
                      <button
                        type="button"
                        onClick={() => removeTier(idx)}
                        aria-label={`Remove tier ${idx + 1}`}
                        className="text-[#B8A9C7] hover:text-[#FF6B8B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-[#9582AA] mb-1">Name</label>
                      <input
                        type="text"
                        value={tier.name}
                        onChange={(e) => updateTier(idx, 'name', e.target.value)}
                        placeholder="General Kite Pass"
                        className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                      />
                      {errors[`tier_${idx}_name`] && (
                        <p className="text-[11px] text-[#FF6B8B] mt-1">{errors[`tier_${idx}_name`]}</p>
                      )}
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[#9582AA] mb-1">Price (INR)</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={tier.price}
                        onChange={(e) => updateTier(idx, 'price', e.target.value)}
                        className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs font-mono text-[#F6F1F8]"
                      />
                      {errors[`tier_${idx}_price`] && (
                        <p className="text-[11px] text-[#FF6B8B] mt-1">{errors[`tier_${idx}_price`]}</p>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#9582AA] mb-1">Capacity</label>
                      <input
                        type="number"
                        min={Math.max(1, tier.soldCount ?? 0)}
                        step={1}
                        value={tier.capacity}
                        onChange={(e) => updateTier(idx, 'capacity', e.target.value)}
                        className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs font-mono text-[#F6F1F8]"
                      />
                      {errors[`tier_${idx}_capacity`] && (
                        <p className="text-[11px] text-[#FF6B8B] mt-1">{errors[`tier_${idx}_capacity`]}</p>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-[#9582AA] mb-1">Max/Order</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        step={1}
                        value={tier.maxPerOrder}
                        onChange={(e) => updateTier(idx, 'maxPerOrder', e.target.value)}
                        className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs font-mono text-[#F6F1F8]"
                      />
                      {errors[`tier_${idx}_max`] && (
                        <p className="text-[11px] text-[#FF6B8B] mt-1">{errors[`tier_${idx}_max`]}</p>
                      )}
                    </div>
                    <div className="sm:col-span-12">
                      <label className="block text-[11px] text-[#9582AA] mb-1">Tier Note</label>
                      <input
                        type="text"
                        value={tier.description}
                        onChange={(e) => updateTier(idx, 'description', e.target.value)}
                        placeholder="Seat view and hospitality included"
                        className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                      />
                      {errors[`tier_${idx}_description`] && (
                        <p className="text-[11px] text-[#FF6B8B] mt-1">{errors[`tier_${idx}_description`]}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {saveError && (
            <p role="alert" className="text-xs text-[#FF6B8B] bg-[#FF6B8B]/10 border border-[#FF6B8B]/30 px-3.5 py-2.5">
              {saveError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F6F1F8]/10">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#F6F1F8]/20 px-5 py-2.5 text-xs font-medium text-[#F6F1F8] hover:border-[#F6F1F8]/40 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#F3BF48] text-[#14091E] px-6 py-2.5 text-xs font-semibold hover:bg-[#F8D477] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? 'Saving…' : existingEvent ? 'Save Changes' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
