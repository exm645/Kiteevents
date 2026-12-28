import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  FileText,
  HelpCircle,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ARTWORK_MAP, ARTWORK_OPTIONS } from '../lib/artwork';
import { BLUEPRINT_LIMITS, DEFAULT_CITY, toISTDatetimeLocalValue, validateEventDraft } from '../lib/domain';
import {
  EVENT_TEMPLATES,
  parseEventProgramNotes,
  serializeEventProgramNotes,
  type EventExtendedDetails,
  type EventFaqItem,
  type EventTemplate,
} from '../lib/eventMeta';
import { parseFriendlyError } from '../lib/firestoreError';
import {
  EVENT_PHOTO_CAPTION_MAX,
  EVENT_PHOTO_MAX_COUNT,
  checkR2Health,
  deleteEventPhotoFromR2,
  isValidEventPhotoUrl,
  normalizeEventPhotos,
  resolveMediaUrl,
  uploadEventPhotoToR2,
  validateRawImageFile,
} from '../lib/r2Media';
import { sanitizeExternalUrl } from '../lib/security';
import type {
  ArtworkKey,
  EventCategory,
  EventDraftInput,
  EventPhoto,
  EventRecord,
  EventStatus,
  TicketTier,
} from '../types';

type EditorTab = 'basics' | 'photos' | 'venue' | 'details' | 'tiers' | 'policies';

interface EventEditorModalProps {
  existingEvent?: EventRecord | null;
  existingTiers?: TicketTier[];
  defaultOrganizerName: string;
  isStaff?: boolean;
  getIdToken?: () => Promise<string>;
  onClose: () => void;
  onSave: (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => Promise<void>;
}

const TIER_PRESETS = [
  { name: 'Early Bird Pass', description: 'Limited early-bird entry pass.', price: '499', capacity: '100', maxPerOrder: '6' },
  { name: 'General Entry Pass', description: 'Standard event access and entertainment.', price: '799', capacity: '200', maxPerOrder: '10' },
  { name: 'Couple Pass (2 Guests)', description: 'Entry for 2 guests together.', price: '1499', capacity: '80', maxPerOrder: '5' },
  { name: 'Family / Group Pack (4)', description: 'Entry for 4 guests with priority seating.', price: '2499', capacity: '50', maxPerOrder: '4' },
  { name: 'VIP Lounge Table', description: 'Reserved front-row VIP seating & hospitality.', price: '4999', capacity: '30', maxPerOrder: '4' },
];

export function EventEditorModal({
  existingEvent,
  existingTiers,
  defaultOrganizerName,
  isStaff = true,
  getIdToken,
  onClose,
  onSave,
}: EventEditorModalProps) {
  const initialParsed = useMemo(
    () => parseEventProgramNotes(existingEvent?.programNotes),
    [existingEvent?.programNotes]
  );

  const [tab, setTab] = useState<EditorTab>('basics');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(existingEvent ? '' : 'custom');
  const [plainNotes, setPlainNotes] = useState<string>(initialParsed.notes);
  const [extended, setExtended] = useState<EventExtendedDetails>(initialParsed.details);
  const [photos, setPhotos] = useState<EventPhoto[]>(() =>
    normalizeEventPhotos(
      existingEvent?.galleryImages && existingEvent.galleryImages.length > 0
        ? existingEvent.galleryImages
        : existingEvent?.coverImageUrl
          ? [{ url: existingEvent.coverImageUrl }]
          : []
    )
  );
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [r2Health, setR2Health] = useState<{ checked: boolean; available: boolean; reason?: string }>({
    checked: false,
    available: false,
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionUploadedKeysRef = useRef<Set<string>>(new Set());
  const removedExistingKeysRef = useRef<Set<string>>(new Set());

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
        startAt: toISTDatetimeLocalValue(existingEvent.startAt),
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
      startAt: toISTDatetimeLocalValue(),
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
      if (e.key === 'Escape' && !saving && !uploadingPhotos) {
        void handleCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, saving, uploadingPhotos]);

  useEffect(() => {
    let active = true;
    void checkR2Health().then((status) => {
      if (active) setR2Health({ checked: true, ...status });
    });
    return () => {
      active = false;
    };
  }, []);

  const serializedProgramNotes = useMemo(
    () => serializeEventProgramNotes(plainNotes, extended, BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX),
    [plainNotes, extended]
  );

  const previewImageUrl = photos[0]?.url
    ? resolveMediaUrl(photos[0].url)
    : (ARTWORK_MAP[draft.artworkKey]?.url ?? null);

  const handleCancel = async () => {
    if (saving || uploadingPhotos) return;
    // Best-effort cleanup of newly uploaded R2 photos if the user discards changes
    const orphanKeys = Array.from(sessionUploadedKeysRef.current);
    if (orphanKeys.length > 0 && getIdToken) {
      void getIdToken()
        .then((token) => Promise.allSettled(orphanKeys.map((key) => deleteEventPhotoFromR2({ key, idToken: token }))))
        .catch(() => undefined);
    }
    onClose();
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    if (uploadingPhotos) return;
    setPhotoError('');
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remainingSlots = EVENT_PHOTO_MAX_COUNT - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Maximum ${EVENT_PHOTO_MAX_COUNT} photos allowed per event. Remove one first to upload another.`);
      return;
    }

    if (!getIdToken) {
      setPhotoError('Sign in with a verified Admin or Staff account to upload photos to Cloudflare R2.');
      return;
    }

    const batch = files.slice(0, remainingSlots);
    const skippedCount = files.length - batch.length;
    for (const f of batch) {
      const err = validateRawImageFile(f);
      if (err) {
        setPhotoError(`${f.name}: ${err}`);
        return;
      }
    }

    setUploadingPhotos(true);
    const uploaded: EventPhoto[] = [];
    const failedMessages: string[] = [];

    try {
      const token = await getIdToken();
      const eventKey = existingEvent?.id || draft.title || 'event';

      for (let i = 0; i < batch.length; i += 1) {
        const file = batch[i];
        setUploadStatusText(`Compressing & uploading ${i + 1}/${batch.length}: ${file.name}…`);
        try {
          const item = await uploadEventPhotoToR2({ file, idToken: token, eventKey });
          if (item.key) sessionUploadedKeysRef.current.add(item.key);
          uploaded.push(item);
        } catch (err) {
          failedMessages.push(`${file.name}: ${parseFriendlyError(err, 'Upload failed.')}`);
        }
      }

      if (uploaded.length > 0) {
        setPhotos((prev) => normalizeEventPhotos([...prev, ...uploaded]));
        setErrors((prev) => ({ ...prev, photos: '' }));
      }
      if (failedMessages.length > 0) {
        setPhotoError(failedMessages.join(' · '));
      } else if (skippedCount > 0) {
        setPhotoError(`Uploaded ${uploaded.length} photo${uploaded.length === 1 ? '' : 's'}. Skipped ${skippedCount} extra file${skippedCount === 1 ? '' : 's'} (max ${EVENT_PHOTO_MAX_COUNT} per event).`);
      }
    } catch (err) {
      setPhotoError(parseFriendlyError(err, 'Unable to upload photos right now.'));
    } finally {
      setUploadingPhotos(false);
      setUploadStatusText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    setPhotoError('');
    if (photos.length >= EVENT_PHOTO_MAX_COUNT) {
      setPhotoError(`Maximum ${EVENT_PHOTO_MAX_COUNT} photos allowed per event.`);
      return;
    }
    const raw = photoUrlInput.trim();
    if (!raw || !isValidEventPhotoUrl(raw)) {
      setPhotoError('Enter a valid https:// image URL (no spaces or embedded credentials).');
      return;
    }
    if (photos.some((p) => p.url === raw)) {
      setPhotoError('This photo URL is already added.');
      return;
    }
    setPhotos((prev) => normalizeEventPhotos([...prev, { url: raw }]));
    setPhotoUrlInput('');
    setErrors((prev) => ({ ...prev, photos: '' }));
  };

  const handleRemovePhoto = (index: number) => {
    const target = photos[index];
    if (!target) return;
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
    if (target.key) {
      if (sessionUploadedKeysRef.current.has(target.key)) {
        sessionUploadedKeysRef.current.delete(target.key);
        if (getIdToken) {
          void getIdToken()
            .then((token) => deleteEventPhotoFromR2({ key: target.key!, idToken: token }))
            .catch(() => undefined);
        }
      } else {
        removedExistingKeysRef.current.add(target.key);
      }
    }
  };

  const handleSetCoverPhoto = (index: number) => {
    if (index <= 0 || index >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  };

  const handleUpdatePhotoCaption = (index: number, caption: string) => {
    setPhotos((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, caption: caption.slice(0, EVENT_PHOTO_CAPTION_MAX) } : p))
    );
  };

  const applyTemplate = (tpl: EventTemplate) => {
    const prevTpl = EVENT_TEMPLATES.find((t) => t.id === selectedTemplateId);
    const keepOrFill = (current: string, prevDefault: string | undefined, nextDefault: string | undefined) => {
      const trimmed = current.trim();
      if (!trimmed || (prevDefault !== undefined && current === prevDefault)) {
        return nextDefault ?? current;
      }
      return current;
    };
    const isDefaultStarterTiers =
      !existingEvent &&
      draft.tiers.length === 1 &&
      draft.tiers[0].name === 'General Entry Pass' &&
      draft.tiers[0].price === '500' &&
      draft.tiers[0].capacity === '200';
    const matchesPrevTemplateTiers =
      !existingEvent &&
      Boolean(prevTpl?.defaults.tiers) &&
      JSON.stringify(draft.tiers) === JSON.stringify(prevTpl!.defaults.tiers);

    setSelectedTemplateId(tpl.id);
    setDraft((prev) => ({
      ...prev,
      category: tpl.category,
      artworkKey: tpl.artworkKey,
      dressCode: keepOrFill(prev.dressCode, prevTpl?.defaults.dressCode ?? 'Traditional festive or party chic', tpl.defaults.dressCode),
      doorsAt: keepOrFill(prev.doorsAt, prevTpl?.defaults.doorsAt ?? '6:00 PM', tpl.defaults.doorsAt),
      durationLabel: keepOrFill(prev.durationLabel, prevTpl?.defaults.durationLabel ?? '4 hours', tpl.defaults.durationLabel),
      highlightsText: keepOrFill(prev.highlightsText, prevTpl?.defaults.highlightsText, tpl.defaults.highlightsText),
      tiers:
        (isDefaultStarterTiers || matchesPrevTemplateTiers) && tpl.defaults.tiers && tpl.defaults.tiers.length > 0
          ? tpl.defaults.tiers.map((t) => ({ ...t }))
          : prev.tiers,
    }));
    setExtended((prev) => ({
      ...prev,
      customType: keepOrFill(prev.customType, prevTpl?.defaults.extended.customType, tpl.defaults.extended.customType),
      agePolicy: keepOrFill(prev.agePolicy, prevTpl?.defaults.extended.agePolicy, tpl.defaults.extended.agePolicy),
      foodBeverage: keepOrFill(prev.foodBeverage, prevTpl?.defaults.extended.foodBeverage, tpl.defaults.extended.foodBeverage),
      inclusions: keepOrFill(prev.inclusions, prevTpl?.defaults.extended.inclusions, tpl.defaults.extended.inclusions),
      rules: keepOrFill(prev.rules, prevTpl?.defaults.extended.rules, tpl.defaults.extended.rules),
      refundPolicyNote: keepOrFill(prev.refundPolicyNote, prevTpl?.defaults.extended.refundPolicyNote, tpl.defaults.extended.refundPolicyNote),
      reschedulePolicyNote: keepOrFill(prev.reschedulePolicyNote, prevTpl?.defaults.extended.reschedulePolicyNote, tpl.defaults.extended.reschedulePolicyNote),
      schedule: keepOrFill(prev.schedule, prevTpl?.defaults.extended.schedule, tpl.defaults.extended.schedule),
      faqs:
        prev.faqs.length === 0 && tpl.defaults.extended.faqs
          ? tpl.defaults.extended.faqs.map((f) => ({ ...f }))
          : prev.faqs,
    }));
  };

  const addTier = (preset?: (typeof TIER_PRESETS)[number]) => {
    if (draft.tiers.length >= BLUEPRINT_LIMITS.MAX_TIERS) return;
    setDraft((prev) => ({
      ...prev,
      tiers: [
        ...prev.tiers,
        preset
          ? { ...preset }
          : { name: '', description: '', price: '599', capacity: '100', maxPerOrder: '10' },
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

  const addEventFaq = () => {
    if (extended.faqs.length >= 6) return;
    setExtended((prev) => ({
      ...prev,
      faqs: [...prev.faqs, { question: '', answer: '' }],
    }));
  };

  const updateEventFaq = (index: number, field: keyof EventFaqItem, value: string) => {
    setExtended((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f, idx) => (idx === index ? { ...f, [field]: value } : f)),
    }));
  };

  const removeEventFaq = (index: number) => {
    setExtended((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || uploadingPhotos) return;
    setSaveError('');

    const trimmedMapUrl = extended.mapUrl.trim();
    if (trimmedMapUrl && !sanitizeExternalUrl(trimmedMapUrl)) {
      setErrors({ mapUrl: 'Enter a valid https:// Google Maps link or leave blank.' });
      setTab('venue');
      return;
    }

    const normalizedPhotos = normalizeEventPhotos(photos);
    const finalDraft: EventDraftInput = {
      ...draft,
      coverImageUrl: normalizedPhotos[0]?.url || '',
      galleryImages: normalizedPhotos,
      programNotes: serializedProgramNotes,
    };

    const validation = validateEventDraft(finalDraft);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      if (validation.title || validation.subtitle || validation.organizerName) setTab('basics');
      else if (validation.photos) setTab('photos');
      else if (validation.city || validation.venue || validation.startAt || validation.doorsAt || validation.durationLabel) setTab('venue');
      else if (validation.summary || validation.dressCode || validation.highlights || validation.programNotes) setTab('details');
      else if (Object.keys(validation).some((k) => k.startsWith('tier') || k === 'tiers')) setTab('tiers');
      return;
    }

    setSaving(true);
    try {
      await onSave(finalDraft, existingEvent?.id, existingTiers);
      sessionUploadedKeysRef.current.clear();
      const removedKeys = Array.from(removedExistingKeysRef.current);
      removedExistingKeysRef.current.clear();
      if (removedKeys.length > 0 && getIdToken) {
        void getIdToken()
          .then((token) => Promise.allSettled(removedKeys.map((key) => deleteEventPhotoFromR2({ key, idToken: token }))))
          .catch(() => undefined);
      }
      onClose();
    } catch (err) {
      setSaveError(parseFriendlyError(err, 'Unable to save event.'));
    } finally {
      setSaving(false);
    }
  };

  const tabHasError = (id: EditorTab): boolean => {
    const keys = Object.keys(errors);
    if (id === 'basics') return keys.some((k) => ['title', 'subtitle', 'organizerName'].includes(k));
    if (id === 'photos') return keys.includes('photos');
    if (id === 'venue') return keys.some((k) => ['city', 'venue', 'startAt', 'doorsAt', 'durationLabel', 'mapUrl'].includes(k));
    if (id === 'details') return keys.some((k) => ['summary', 'dressCode', 'highlights', 'programNotes'].includes(k));
    if (id === 'tiers') return keys.some((k) => k === 'tiers' || k.startsWith('tier_'));
    return false;
  };

  const tabs: { id: EditorTab; label: string; icon: typeof Sparkles }[] = [
    { id: 'basics', label: '1. Basics & Template', icon: Sparkles },
    { id: 'photos', label: `2. Photos (${photos.length}/${EVENT_PHOTO_MAX_COUNT})`, icon: ImagePlus },
    { id: 'venue', label: '3. Schedule & Venue', icon: Calendar },
    { id: 'details', label: '4. Experience & Info', icon: FileText },
    { id: 'tiers', label: '5. Passes & Pricing', icon: Ticket },
    { id: 'policies', label: '6. Refund & FAQs', icon: HelpCircle },
  ];

  const notesRemaining = BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX - serializedProgramNotes.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-editor-title"
    >
      <div className="w-full max-w-4xl bg-[#141210] border border-[#FAF5EE]/15 my-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#FAF5EE]/10 sticky top-0 bg-[#141210] z-10">
          <div>
            <p className="font-mono text-xs text-[#E9B95C] tracking-[0.14em]">
              {existingEvent ? 'Edit Event' : 'Multi-Purpose Event Builder'}
            </p>
            <h2 id="event-editor-title" className="font-display text-2xl text-[#FAF5EE]">
              {existingEvent ? existingEvent.title : 'Create Any Event — One Reusable Menu'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleCancel()}
            disabled={saving || uploadingPhotos}
            aria-label="Close event editor"
            className="p-1.5 text-[#B8ADA0] hover:text-[#FAF5EE] disabled:opacity-40 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1.5 px-6 py-3 bg-[#0B0A09]/80 border-b border-[#FAF5EE]/10">
          {tabs.map((t) => {
            const active = tab === t.id;
            const hasErr = tabHasError(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E9B95C] border-[#E9B95C] text-[#0B0A09] font-semibold'
                    : hasErr
                      ? 'border-[#F26D7D]/70 text-[#F26D7D] bg-[#F26D7D]/10'
                      : 'border-[#FAF5EE]/12 text-[#B8ADA0] hover:text-[#FAF5EE]'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-6">
          {/* TAB 1: BASICS & TEMPLATES */}
          {tab === 'basics' && (
            <div className="space-y-6">
              {/* Reusable Template Picker */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#E9B95C]">
                    Quick-Fill Occasion Template (Optional)
                  </p>
                  <p className="text-[11px] text-[#8B7E70]">
                    Works for weddings, birthdays, festivals, seasonal, friends parties &amp; custom events
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {EVENT_TEMPLATES.map((tpl) => {
                    const selected = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className={`text-left p-2.5 border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#E9B95C] bg-[#E9B95C]/12'
                            : 'border-[#FAF5EE]/10 bg-[#0B0A09]/60 hover:border-[#FAF5EE]/30'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#FAF5EE] flex items-center gap-1.5">
                          <span aria-hidden="true">{tpl.emoji}</span>
                          <span className="truncate">{tpl.label}</span>
                        </p>
                        <p className="text-[10px] text-[#8B7E70] line-clamp-2 mt-0.5 leading-snug">
                          {tpl.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#FAF5EE]/10">
                <div className="md:col-span-2">
                  <label htmlFor="ev-title" className="block text-xs text-[#B8ADA0] mb-1">
                    Event Title *
                  </label>
                  <input
                    id="ev-title"
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="e.g. Royal Palace Wedding, 25th Birthday Bash, New Year Rooftop Gala, Custom Meet"
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                  {errors.title && <p className="text-xs text-[#F26D7D] mt-1">{errors.title}</p>}
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="ev-subtitle" className="block text-xs text-[#B8ADA0] mb-1">
                    Subtitle / Tagline
                  </label>
                  <input
                    id="ev-subtitle"
                    type="text"
                    value={draft.subtitle}
                    onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                    placeholder="Short catchy one-liner shown beneath the event title"
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                  {errors.subtitle && <p className="text-xs text-[#F26D7D] mt-1">{errors.subtitle}</p>}
                </div>

                <div>
                  <label htmlFor="ev-custom-type" className="block text-xs text-[#B8ADA0] mb-1">
                    Specific Occasion / Custom Event Label
                  </label>
                  <input
                    id="ev-custom-type"
                    type="text"
                    value={extended.customType}
                    onChange={(e) => setExtended((prev) => ({ ...prev, customType: e.target.value }))}
                    placeholder="e.g. Haldi Ceremony, Holi Rain Dance, Reunion, Baby Shower"
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                </div>

                <div>
                  <label htmlFor="ev-cat" className="block text-xs text-[#B8ADA0] mb-1">
                    Directory Filter Category
                  </label>
                  <select
                    id="ev-cat"
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value as EventCategory })}
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  >
                    <option value="festival">Festival / Seasonal</option>
                    <option value="wedding">Wedding / Sangeet / Haldi</option>
                    <option value="birthday">Birthday / Milestone</option>
                    <option value="friends">Friends / House / DJ Party</option>
                    <option value="farewell">Farewell / Reunion</option>
                    <option value="gala">Gala / New Year / Anniversary</option>
                    <option value="concert">Concert / Live Show</option>
                    <option value="cultural">Cultural / Corporate / Custom</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-org" className="block text-xs text-[#B8ADA0] mb-1">
                    Host / Presenting House *
                  </label>
                  <input
                    id="ev-org"
                    type="text"
                    value={draft.organizerName}
                    onChange={(e) => setDraft({ ...draft, organizerName: e.target.value })}
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                  {errors.organizerName && <p className="text-xs text-[#F26D7D] mt-1">{errors.organizerName}</p>}
                </div>

                <div>
                  <label htmlFor="ev-status" className="block text-xs text-[#B8ADA0] mb-1">
                    Publication Status
                  </label>
                  <select
                    id="ev-status"
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as EventStatus })}
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  >
                    <option value="published">Published (Live for Booking)</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4 items-center">
                  <div>
                    <label htmlFor="ev-art" className="block text-xs text-[#B8ADA0] mb-1">
                      Photo Gallery Theme
                    </label>
                    <select
                      id="ev-art"
                      value={draft.artworkKey}
                      onChange={(e) => setDraft({ ...draft, artworkKey: e.target.value as ArtworkKey })}
                      className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                    >
                      {ARTWORK_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {previewImageUrl && (
                    <div className="relative">
                      <img
                        src={previewImageUrl}
                        alt={photos[0] ? 'Uploaded cover photo preview' : 'Selected theme preview'}
                        className="w-full h-20 object-cover border border-[#FAF5EE]/15"
                      />
                      <span className="absolute bottom-1 left-1 bg-black/75 text-[9px] font-mono text-[#E9B95C] px-1.5 py-0.5">
                        {photos[0] ? 'Custom Cover' : 'Theme Fallback'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 flex items-center gap-2 pt-1">
                  <input
                    id="ev-featured"
                    type="checkbox"
                    checked={draft.featured}
                    disabled={!isStaff}
                    onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
                    className="accent-[#E9B95C] w-4 h-4 cursor-pointer disabled:opacity-50"
                  />
                  <label htmlFor="ev-featured" className="text-xs text-[#EAE2D8] cursor-pointer">
                    Feature on the main homepage hero spotlight
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EVENT PHOTOS (CLOUDFLARE R2) */}
          {tab === 'photos' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl text-[#FAF5EE]">Event Photos (Cloudflare R2)</h3>
                  <p className="text-xs text-[#8B7E70]">
                    Upload up to {EVENT_PHOTO_MAX_COUNT} photos. Images are auto-compressed to WebP (EXIF stripped) before uploading to R2. Photo #1 becomes the cover.
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono border ${
                    !r2Health.checked
                      ? 'border-[#FAF5EE]/15 text-[#B8ADA0]'
                      : r2Health.available
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-[#E9B95C]/40 bg-[#E9B95C]/10 text-[#E9B95C]'
                  }`}
                >
                  {!r2Health.checked
                    ? 'Checking R2…'
                    : r2Health.available
                      ? 'Cloudflare R2 Connected'
                      : 'R2 Binding Pending'}
                </span>
              </div>

              {r2Health.checked && !r2Health.available && r2Health.reason && (
                <div className="text-xs text-[#E9B95C] bg-[#E9B95C]/10 border border-[#E9B95C]/30 px-3.5 py-2.5 leading-relaxed">
                  {r2Health.reason}
                </div>
              )}

              {/* Upload Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploadingPhotos) setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (!uploadingPhotos && e.dataTransfer.files.length > 0) {
                    void handleUploadFiles(e.dataTransfer.files);
                  }
                }}
                className={`border-2 border-dashed p-6 text-center transition-colors ${
                  dragOver
                    ? 'border-[#E9B95C] bg-[#E9B95C]/10'
                    : 'border-[#FAF5EE]/20 bg-[#0B0A09]/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  disabled={uploadingPhotos || photos.length >= EVENT_PHOTO_MAX_COUNT}
                  onChange={(e) => {
                    if (e.target.files) void handleUploadFiles(e.target.files);
                  }}
                  className="hidden"
                  id="ev-photo-upload-input"
                />
                <div className="flex flex-col items-center gap-2.5">
                  {uploadingPhotos ? (
                    <Loader2 className="w-7 h-7 text-[#E9B95C] animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-7 h-7 text-[#E9B95C]" aria-hidden="true" />
                  )}
                  <p className="text-sm text-[#FAF5EE] font-medium">
                    {uploadingPhotos
                      ? uploadStatusText || 'Uploading to Cloudflare R2…'
                      : 'Drag & drop event photos here, or pick from device'}
                  </p>
                  <p className="text-[11px] text-[#8B7E70]">
                    PNG, JPG, WebP, or GIF · Max 8 MB each · Auto-resized to 1440px WebP · {photos.length}/{EVENT_PHOTO_MAX_COUNT} used
                  </p>
                  <button
                    type="button"
                    disabled={uploadingPhotos || photos.length >= EVENT_PHOTO_MAX_COUNT}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1 inline-flex items-center gap-1.5 bg-[#E9B95C] text-[#0B0A09] px-4 py-2 text-xs font-semibold hover:bg-[#F4CB78] disabled:opacity-50 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    Choose Photos to Upload
                  </button>
                </div>
              </div>

              {/* Optional Direct HTTPS URL fallback */}
              <div className="space-y-1.5">
                <label htmlFor="ev-photo-url" className="block text-xs text-[#B8ADA0]">
                  Or paste a direct HTTPS image URL (optional)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-[#8B7E70] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="ev-photo-url"
                      type="url"
                      value={photoUrlInput}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPhotoUrl();
                        }
                      }}
                      placeholder="https://your-r2-domain.com/event-photo.webp"
                      className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 pl-9 pr-3.5 py-2 text-xs text-[#FAF5EE] focus:border-[#E9B95C]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={uploadingPhotos || photos.length >= EVENT_PHOTO_MAX_COUNT}
                    onClick={handleAddPhotoUrl}
                    className="border border-[#E9B95C]/60 text-[#E9B95C] px-4 py-2 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    + Add URL
                  </button>
                </div>
              </div>

              {(photoError || errors.photos) && (
                <p role="alert" className="text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3.5 py-2.5">
                  {photoError || errors.photos}
                </p>
              )}

              {/* Uploaded Gallery Grid */}
              {photos.length === 0 ? (
                <div className="border border-[#FAF5EE]/10 bg-[#0B0A09]/50 p-5 text-xs text-[#8B7E70] flex flex-wrap items-center justify-between gap-3">
                  <span>
                    No custom photos added yet. The selected theme gallery ({ARTWORK_MAP[draft.artworkKey]?.label}) will be used as fallback.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {photos.map((photo, idx) => {
                    const isCover = idx === 0;
                    const displayUrl = resolveMediaUrl(photo.url);
                    return (
                      <div
                        key={`${photo.url}-${idx}`}
                        className={`border bg-[#0B0A09]/80 overflow-hidden ${
                          isCover ? 'border-[#E9B95C]/70' : 'border-[#FAF5EE]/12'
                        }`}
                      >
                        <div className="relative aspect-[16/10] bg-[#1C1915]">
                          <img
                            src={displayUrl}
                            alt={photo.caption || `Event photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-2 left-2 flex items-center gap-1.5">
                            {isCover ? (
                              <span className="inline-flex items-center gap-1 bg-[#E9B95C] text-[#0B0A09] px-2 py-0.5 text-[10px] font-semibold">
                                <Star className="w-3 h-3" aria-hidden="true" />
                                Cover Photo
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetCoverPhoto(idx)}
                                className="inline-flex items-center gap-1 bg-black/75 border border-[#FAF5EE]/25 text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] px-2 py-0.5 text-[10px] cursor-pointer"
                              >
                                <Star className="w-3 h-3" aria-hidden="true" />
                                Set Cover
                              </button>
                            )}
                            {photo.key && (
                              <span className="bg-black/75 border border-emerald-400/40 text-emerald-300 px-1.5 py-0.5 text-[9px] font-mono">
                                R2
                              </span>
                            )}
                          </div>
                          <div className="absolute top-2 right-2 flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMovePhoto(idx, -1)}
                              aria-label={`Move photo ${idx + 1} earlier`}
                              className="p-1 bg-black/75 border border-[#FAF5EE]/20 text-[#FAF5EE] disabled:opacity-35 hover:border-[#E9B95C] cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === photos.length - 1}
                              onClick={() => handleMovePhoto(idx, 1)}
                              aria-label={`Move photo ${idx + 1} later`}
                              className="p-1 bg-black/75 border border-[#FAF5EE]/20 text-[#FAF5EE] disabled:opacity-35 hover:border-[#E9B95C] cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              aria-label={`Remove photo ${idx + 1}`}
                              className="p-1 bg-black/75 border border-[#F26D7D]/40 text-[#F26D7D] hover:bg-[#F26D7D] hover:text-white cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="p-2.5">
                          <label htmlFor={`ev-photo-cap-${idx}`} className="sr-only">
                            Caption for photo {idx + 1}
                          </label>
                          <input
                            id={`ev-photo-cap-${idx}`}
                            type="text"
                            value={photo.caption || ''}
                            maxLength={EVENT_PHOTO_CAPTION_MAX}
                            onChange={(e) => handleUpdatePhotoCaption(idx, e.target.value)}
                            placeholder="Optional caption (e.g. Main Stage, Decor, Crowd)"
                            className="w-full bg-[#141210] border border-[#FAF5EE]/12 px-2.5 py-1.5 text-[11px] text-[#FAF5EE] focus:border-[#E9B95C]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SCHEDULE & VENUE */}
          {tab === 'venue' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ev-start" className="block text-xs text-[#B8ADA0] mb-1">
                  Start Date &amp; Time (IST) *
                </label>
                <input
                  id="ev-start"
                  type="datetime-local"
                  value={draft.startAt}
                  onChange={(e) => setDraft({ ...draft, startAt: e.target.value })}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] font-mono focus:border-[#E9B95C]"
                />
                {errors.startAt && <p className="text-xs text-[#F26D7D] mt-1">{errors.startAt}</p>}
              </div>

              <div>
                <label htmlFor="ev-end-time" className="block text-xs text-[#B8ADA0] mb-1">
                  End Time (Optional)
                </label>
                <input
                  id="ev-end-time"
                  type="text"
                  value={extended.endTime}
                  onChange={(e) => setExtended((prev) => ({ ...prev, endTime: e.target.value }))}
                  placeholder="e.g. 11:30 PM"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-doors" className="block text-xs text-[#B8ADA0] mb-1">
                  Doors / Gate Open
                </label>
                <input
                  id="ev-doors"
                  type="text"
                  value={draft.doorsAt}
                  onChange={(e) => setDraft({ ...draft, doorsAt: e.target.value })}
                  placeholder="e.g. 6:30 PM"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.doorsAt && <p className="text-xs text-[#F26D7D] mt-1">{errors.doorsAt}</p>}
              </div>

              <div>
                <label htmlFor="ev-duration" className="block text-xs text-[#B8ADA0] mb-1">
                  Total Duration / Runtime
                </label>
                <input
                  id="ev-duration"
                  type="text"
                  value={draft.durationLabel}
                  onChange={(e) => setDraft({ ...draft, durationLabel: e.target.value })}
                  placeholder="e.g. 4 hours or Full Day (10h)"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.durationLabel && <p className="text-xs text-[#F26D7D] mt-1">{errors.durationLabel}</p>}
              </div>

              <div>
                <label htmlFor="ev-city" className="block text-xs text-[#B8ADA0] mb-1">
                  City *
                </label>
                <input
                  id="ev-city"
                  type="text"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.city && <p className="text-xs text-[#F26D7D] mt-1">{errors.city}</p>}
              </div>

              <div>
                <label htmlFor="ev-venue" className="block text-xs text-[#B8ADA0] mb-1">
                  Venue / Hall Name * (write &ldquo;Venue To Be Announced&rdquo; for TBA mode)
                </label>
                <input
                  id="ev-venue"
                  type="text"
                  value={draft.venue}
                  onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
                  placeholder="e.g. Rambagh Heritage Lawns"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.venue && <p className="text-xs text-[#F26D7D] mt-1">{errors.venue}</p>}
              </div>

              <div className="md:col-span-2">
                <label htmlFor="ev-address" className="block text-xs text-[#B8ADA0] mb-1">
                  Full Address / Nearby Landmark
                </label>
                <input
                  id="ev-address"
                  type="text"
                  value={extended.fullAddress}
                  onChange={(e) => setExtended((prev) => ({ ...prev, fullAddress: e.target.value }))}
                  placeholder="e.g. Bhawani Singh Road, near Central Park Gate 2, Jaipur"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-map-url" className="block text-xs text-[#B8ADA0] mb-1">
                  Google Maps Directions Link (Optional https://)
                </label>
                <input
                  id="ev-map-url"
                  type="url"
                  value={extended.mapUrl}
                  onChange={(e) => setExtended((prev) => ({ ...prev, mapUrl: e.target.value }))}
                  placeholder="https://maps.google.com/..."
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.mapUrl && <p className="text-xs text-[#F26D7D] mt-1">{errors.mapUrl}</p>}
              </div>

              <div>
                <label htmlFor="ev-parking" className="block text-xs text-[#B8ADA0] mb-1">
                  Entry Gate &amp; Parking Instructions
                </label>
                <input
                  id="ev-parking"
                  type="text"
                  value={extended.parkingGate}
                  onChange={(e) => setExtended((prev) => ({ ...prev, parkingGate: e.target.value }))}
                  placeholder="e.g. Enter via Gate B; free valet parking available"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>
            </div>
          )}

          {/* TAB 3: EXPERIENCE & DETAILS */}
          {tab === 'details' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="ev-summary" className="block text-xs text-[#B8ADA0] mb-1">
                  Event Description / Synopsis *
                </label>
                <textarea
                  id="ev-summary"
                  rows={3}
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  placeholder="Describe the celebration atmosphere, hospitality, music, decor, and who should attend…"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.summary && <p className="text-xs text-[#F26D7D] mt-1">{errors.summary}</p>}
              </div>

              <div>
                <label htmlFor="ev-dress" className="block text-xs text-[#B8ADA0] mb-1">
                  Dress Code / Theme
                </label>
                <input
                  id="ev-dress"
                  type="text"
                  value={draft.dressCode}
                  onChange={(e) => setDraft({ ...draft, dressCode: e.target.value })}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.dressCode && <p className="text-xs text-[#F26D7D] mt-1">{errors.dressCode}</p>}
              </div>

              <div>
                <label htmlFor="ev-age" className="block text-xs text-[#B8ADA0] mb-1">
                  Age Limit / Family-Friendly Note
                </label>
                <input
                  id="ev-age"
                  type="text"
                  value={extended.agePolicy}
                  onChange={(e) => setExtended((prev) => ({ ...prev, agePolicy: e.target.value }))}
                  placeholder="e.g. All ages welcome · Kids under 5 free"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-food" className="block text-xs text-[#B8ADA0] mb-1">
                  Food &amp; Beverage Details
                </label>
                <input
                  id="ev-food"
                  type="text"
                  value={extended.foodBeverage}
                  onChange={(e) => setExtended((prev) => ({ ...prev, foodBeverage: e.target.value }))}
                  placeholder="e.g. Pure veg dinner buffet, welcome mocktails & live chaat"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-contact" className="block text-xs text-[#B8ADA0] mb-1">
                  Host / Event Desk Contact
                </label>
                <input
                  id="ev-contact"
                  type="text"
                  value={extended.hostContact}
                  onChange={(e) => setExtended((prev) => ({ ...prev, hostContact: e.target.value }))}
                  placeholder="e.g. Desk +91 96947 06159"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="ev-highlights" className="block text-xs text-[#B8ADA0] mb-1">
                  Highlights (One per line, max 8)
                </label>
                <textarea
                  id="ev-highlights"
                  rows={3}
                  value={draft.highlightsText}
                  onChange={(e) => setDraft({ ...draft, highlightsText: e.target.value })}
                  placeholder={'Live DJ & Rajasthani dhol\nCurated welcome drinks & snacks\nDedicated VIP family seating'}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
                {errors.highlights && <p className="text-xs text-[#F26D7D] mt-1">{errors.highlights}</p>}
              </div>

              <div className="md:col-span-2">
                <label htmlFor="ev-schedule" className="block text-xs text-[#B8ADA0] mb-1">
                  Event Schedule / Itinerary (One line per slot, optional)
                </label>
                <textarea
                  id="ev-schedule"
                  rows={2}
                  value={extended.schedule}
                  onChange={(e) => setExtended((prev) => ({ ...prev, schedule: e.target.value }))}
                  placeholder={'6:00 PM – Gate Opening & Welcome\n8:00 PM – Main Ceremony / Performance\n9:30 PM – Dinner & DJ Finale'}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-inclusions" className="block text-xs text-[#B8ADA0] mb-1">
                  What&rsquo;s Included
                </label>
                <input
                  id="ev-inclusions"
                  type="text"
                  value={extended.inclusions}
                  onChange={(e) => setExtended((prev) => ({ ...prev, inclusions: e.target.value }))}
                  placeholder="e.g. Entry, welcome drink, dinner & live show"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div>
                <label htmlFor="ev-rules" className="block text-xs text-[#B8ADA0] mb-1">
                  Guest Rules / Not Allowed
                </label>
                <input
                  id="ev-rules"
                  type="text"
                  value={extended.rules}
                  onChange={(e) => setExtended((prev) => ({ ...prev, rules: e.target.value }))}
                  placeholder="e.g. Valid photo ID required; no outside food or bottles"
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="ev-notes" className="block text-xs text-[#B8ADA0] mb-1">
                  Additional Program Notes (Optional)
                </label>
                <textarea
                  id="ev-notes"
                  rows={2}
                  value={plainNotes}
                  onChange={(e) => setPlainNotes(e.target.value)}
                  className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                />
              </div>
            </div>
          )}

          {/* TAB 4: PASSES & PRICING */}
          {tab === 'tiers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl text-[#FAF5EE]">Pass Tiers (1 to 4)</h3>
                  <p className="text-xs text-[#8B7E70]">Add single, couple, family, group, early bird, or VIP passes.</p>
                </div>
                {draft.tiers.length < BLUEPRINT_LIMITS.MAX_TIERS && (
                  <button
                    type="button"
                    onClick={() => addTier()}
                    className="inline-flex items-center gap-1.5 border border-[#E9B95C]/60 text-[#E9B95C] px-3 py-1.5 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add Blank Tier
                  </button>
                )}
              </div>

              {draft.tiers.length < BLUEPRINT_LIMITS.MAX_TIERS && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] text-[#8B7E70] py-1 mr-1">Quick add:</span>
                  {TIER_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => addTier(preset)}
                      className="text-[11px] border border-[#FAF5EE]/15 bg-[#0B0A09] px-2.5 py-1 text-[#EAE2D8] hover:border-[#E9B95C] hover:text-[#E9B95C] cursor-pointer"
                    >
                      + {preset.name}
                    </button>
                  ))}
                </div>
              )}

              {errors.tiers && <p className="text-xs text-[#F26D7D]">{errors.tiers}</p>}

              <div className="space-y-3">
                {draft.tiers.map((tier, idx) => (
                  <div
                    key={tier.id || `new-${idx}`}
                    className="p-4 border border-[#FAF5EE]/10 bg-[#0B0A09]/60 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#E9B95C]">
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
                          className="text-[#B8ADA0] hover:text-[#F26D7D] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] text-[#8B7E70] mb-1">Name</label>
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => updateTier(idx, 'name', e.target.value)}
                          placeholder="General Entry Pass"
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs text-[#FAF5EE]"
                        />
                        {errors[`tier_${idx}_name`] && (
                          <p className="text-[11px] text-[#F26D7D] mt-1">{errors[`tier_${idx}_name`]}</p>
                        )}
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-[#8B7E70] mb-1">Price (INR)</label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={tier.price}
                          onChange={(e) => updateTier(idx, 'price', e.target.value)}
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs font-mono text-[#FAF5EE]"
                        />
                        {errors[`tier_${idx}_price`] && (
                          <p className="text-[11px] text-[#F26D7D] mt-1">{errors[`tier_${idx}_price`]}</p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-[#8B7E70] mb-1">Capacity</label>
                        <input
                          type="number"
                          min={Math.max(1, tier.soldCount ?? 0)}
                          step={1}
                          value={tier.capacity}
                          onChange={(e) => updateTier(idx, 'capacity', e.target.value)}
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs font-mono text-[#FAF5EE]"
                        />
                        {errors[`tier_${idx}_capacity`] && (
                          <p className="text-[11px] text-[#F26D7D] mt-1">{errors[`tier_${idx}_capacity`]}</p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-[#8B7E70] mb-1">Max/Order</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          step={1}
                          value={tier.maxPerOrder}
                          onChange={(e) => updateTier(idx, 'maxPerOrder', e.target.value)}
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs font-mono text-[#FAF5EE]"
                        />
                        {errors[`tier_${idx}_max`] && (
                          <p className="text-[11px] text-[#F26D7D] mt-1">{errors[`tier_${idx}_max`]}</p>
                        )}
                      </div>
                      <div className="sm:col-span-12">
                        <label className="block text-[11px] text-[#8B7E70] mb-1">Tier Note / What&rsquo;s Included</label>
                        <input
                          type="text"
                          value={tier.description}
                          onChange={(e) => updateTier(idx, 'description', e.target.value)}
                          placeholder="Seat view, dinner, mocktails, parking perks, etc."
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs text-[#FAF5EE]"
                        />
                        {errors[`tier_${idx}_description`] && (
                          <p className="text-[11px] text-[#F26D7D] mt-1">{errors[`tier_${idx}_description`]}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: REFUND, RESCHEDULE & EVENT FAQS */}
          {tab === 'policies' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label htmlFor="ev-refund-note" className="block text-xs text-[#B8ADA0] mb-1">
                    Event Refund &amp; Cancellation Note (shown on event page &amp; to buyers)
                  </label>
                  <textarea
                    id="ev-refund-note"
                    rows={2}
                    maxLength={280}
                    value={extended.refundPolicyNote}
                    onChange={(e) => setExtended((prev) => ({ ...prev, refundPolicyNote: e.target.value }))}
                    placeholder="e.g. Cancel up to 48 hours before doors open for full refund review. Checked-in passes are non-refundable."
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                </div>
                <div>
                  <label htmlFor="ev-reschedule-note" className="block text-xs text-[#B8ADA0] mb-1">
                    Reschedule / Postponement Note
                  </label>
                  <textarea
                    id="ev-reschedule-note"
                    rows={2}
                    maxLength={280}
                    value={extended.reschedulePolicyNote}
                    onChange={(e) => setExtended((prev) => ({ ...prev, reschedulePolicyNote: e.target.value }))}
                    placeholder="e.g. If postponed due to rain or official notice, your QR pass automatically transfers to the revised date."
                    className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3.5 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#FAF5EE]/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg text-[#FAF5EE]">Event-Specific FAQs (Max 6)</h3>
                    <p className="text-[11px] text-[#8B7E70]">
                      Answer common confusions right on this event page (parking, kids, dress code, refunds, etc.).
                    </p>
                  </div>
                  {extended.faqs.length < 6 && (
                    <button
                      type="button"
                      onClick={addEventFaq}
                      className="inline-flex items-center gap-1 border border-[#E9B95C]/60 text-[#E9B95C] px-3 py-1.5 text-xs hover:bg-[#E9B95C] hover:text-[#0B0A09] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add FAQ
                    </button>
                  )}
                </div>

                {extended.faqs.length === 0 ? (
                  <p className="text-xs text-[#8B7E70] bg-[#0B0A09]/60 border border-[#FAF5EE]/10 p-4">
                    No event-specific FAQs added yet. Global site FAQs still appear automatically on the website.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {extended.faqs.map((faq, idx) => (
                      <div key={idx} className="bg-[#0B0A09]/70 border border-[#FAF5EE]/12 p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-[#E9B95C]">FAQ 0{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeEventFaq(idx)}
                            aria-label={`Remove FAQ ${idx + 1}`}
                            className="text-[#B8ADA0] hover:text-[#F26D7D] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={faq.question}
                          maxLength={120}
                          onChange={(e) => updateEventFaq(idx, 'question', e.target.value)}
                          placeholder="Question (e.g. Is parking free? Are kids allowed?)"
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs text-[#FAF5EE]"
                        />
                        <textarea
                          rows={2}
                          value={faq.answer}
                          maxLength={240}
                          onChange={(e) => updateEventFaq(idx, 'answer', e.target.value)}
                          placeholder="Clear, helpful answer…"
                          className="w-full bg-[#141210] border border-[#FAF5EE]/15 px-3 py-2 text-xs text-[#FAF5EE]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Storage meter for serialized programNotes (keeps live Firestore writes 100% safe) */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#8B7E70] pt-2 border-t border-[#FAF5EE]/10">
            <span>
              Structured details packed cleanly for live database ({serializedProgramNotes.length}/{BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX} chars)
            </span>
            <span className={notesRemaining < 200 ? 'text-[#E9B95C]' : ''}>
              {notesRemaining} chars left
            </span>
          </div>

          {saveError && (
            <p role="alert" className="text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3.5 py-2.5">
              {saveError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="flex gap-2">
              {tab !== 'basics' && (
                <button
                  type="button"
                  onClick={() => {
                    const idx = tabs.findIndex((t) => t.id === tab);
                    if (idx > 0) setTab(tabs[idx - 1].id);
                  }}
                  className="border border-[#FAF5EE]/15 px-4 py-2 text-xs text-[#B8ADA0] hover:text-[#FAF5EE] cursor-pointer"
                >
                  ← Previous
                </button>
              )}
              {tab !== 'policies' && (
                <button
                  type="button"
                  onClick={() => {
                    const idx = tabs.findIndex((t) => t.id === tab);
                    if (idx < tabs.length - 1) setTab(tabs[idx + 1].id);
                  }}
                  className="border border-[#E9B95C]/40 px-4 py-2 text-xs text-[#E9B95C] hover:bg-[#E9B95C]/10 cursor-pointer"
                >
                  Next Section →
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={saving || uploadingPhotos}
                onClick={() => void handleCancel()}
                className="border border-[#FAF5EE]/20 px-5 py-2.5 text-xs font-medium text-[#FAF5EE] hover:border-[#FAF5EE]/40 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingPhotos}
                className="bg-[#E9B95C] text-[#0B0A09] px-6 py-2.5 text-xs font-semibold hover:bg-[#F4CB78] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {uploadingPhotos
                  ? 'Uploading Photos…'
                  : saving
                    ? 'Saving…'
                    : existingEvent
                      ? 'Save Changes'
                      : 'Publish Event'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
