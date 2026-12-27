import { useState } from 'react';
import { CheckCircle2, Send, Phone, Mail, MapPin, User, MessageCircle, Handshake } from 'lucide-react';
import {
  BRAND_NAME,
  CEO_NAME,
  DEFAULT_CITY,
  FOUNDER_NAME,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
  SUPPORT_WHATSAPP,
  validateQueryForm,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { QueryDraftInput } from '../types';

interface QuerySectionProps {
  onSubmitQuery: (draft: QueryDraftInput) => Promise<void>;
  onOpenPartners?: () => void;
}

const EVENT_TYPE_OPTIONS = [
  'Kite Festival 2027 Waitlist / Query (TBA)',
  'Wedding Planning & Gala',
  'Birthday Party',
  'Farewell Party',
  'Friends Party & DJ Night',
  'Corporate / Private Event',
  'Refund or Pass Query',
];

export function QuerySection({ onSubmitQuery, onOpenPartners }: QuerySectionProps) {
  const [draft, setDraft] = useState<QueryDraftInput>({
    name: '',
    email: '',
    phone: '',
    eventType: EVENT_TYPE_OPTIONS[0],
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const validation = validateQueryForm(draft);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmitQuery(draft);
      setSubmitted(true);
      setDraft({
        name: '',
        email: '',
        phone: '',
        eventType: EVENT_TYPE_OPTIONS[0],
        message: '',
      });
    } catch (err) {
      setSubmitError(parseFriendlyError(err, 'Unable to send your query right now. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
      {/* Left: Organizer Contact Info */}
      <div className="lg:col-span-5 space-y-6">
        <div>
          <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-3">
            Direct Desk &amp; Queries
          </p>
          <h3 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1F8] leading-tight mb-3">
            Have a Question or Planning a Grand Celebration?
          </h3>
          <p className="text-sm text-[#B8A9C7] leading-[1.75]">
            Ask about Kite Festival 2027 announcements (date, venue &amp; price TBA), wedding décor
            packages, birthday soirées, farewell parties, group bookings, or refund support.
          </p>
        </div>

        <dl className="space-y-4 pt-5 border-t border-[#F6F1F8]/10 text-sm">
          <div className="flex items-start gap-3">
            <User className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#9582AA]">Leadership</dt>
              <dd className="text-[#F6F1F8] font-medium">Founder: {FOUNDER_NAME}</dd>
              <dd className="text-[#E3D9EC]">CEO: {CEO_NAME}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#9582AA]">Base City</dt>
              <dd className="text-[#F6F1F8]">{DEFAULT_CITY}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#9582AA]">Phone &amp; WhatsApp Desk</dt>
              <dd>
                <a
                  href={`tel:${SUPPORT_PHONE_E164}`}
                  className="text-[#F6F1F8] hover:text-[#F3BF48] transition-colors font-mono"
                >
                  {SUPPORT_PHONE_DISPLAY}
                </a>
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#F3BF48] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#9582AA]">Official Support Email</dt>
              <dd>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-[#F6F1F8] hover:text-[#F3BF48] transition-colors break-all"
                >
                  {SUPPORT_EMAIL}
                </a>
              </dd>
            </div>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hello ${BRAND_NAME}, I have an enquiry about upcoming events in Jaipur.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#5CD69C]/15 border border-[#5CD69C]/50 text-[#5CD69C] hover:bg-[#5CD69C] hover:text-[#14091E] px-4 py-2.5 text-xs font-semibold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            WhatsApp Support
          </a>
          {onOpenPartners && (
            <button
              type="button"
              onClick={onOpenPartners}
              className="inline-flex items-center gap-2 border border-[#F3BF48]/50 text-[#F3BF48] hover:bg-[#F3BF48] hover:text-[#14091E] px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
              Sponsors, Stalls &amp; Artists
            </button>
          )}
        </div>
      </div>

      {/* Right: Interactive Query Form */}
      <div className="lg:col-span-7 bg-[#281035] border border-[#F6F1F8]/12 p-6 md:p-8">
        {submitted ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-[#5CD69C] mx-auto" aria-hidden="true" />
            <h4 className="font-display text-3xl text-[#F6F1F8]">Query Received</h4>
            <p className="text-sm text-[#B8A9C7] max-w-md mx-auto leading-relaxed">
              Thank you for reaching out to <span className="text-[#F6F1F8]">{BRAND_NAME}</span>.
              {` ${FOUNDER_NAME}'s `}desk has received your message and will follow up soon.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="border border-[#F3BF48]/60 text-[#F3BF48] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
            >
              Send Another Query
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="query-name" className="block text-xs text-[#B8A9C7] mb-1.5">
                  Full Name
                </label>
                <input
                  id="query-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => {
                    setDraft({ ...draft, name: e.target.value });
                    if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="Your name"
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors"
                />
                {errors.name && <p className="text-xs text-[#FF6B8B] mt-1">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="query-phone" className="block text-xs text-[#B8A9C7] mb-1.5">
                  Phone / WhatsApp Number
                </label>
                <input
                  id="query-phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => {
                    setDraft({ ...draft, phone: e.target.value });
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                  }}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors"
                />
                {errors.phone && <p className="text-xs text-[#FF6B8B] mt-1">{errors.phone}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="query-email" className="block text-xs text-[#B8A9C7] mb-1.5">
                  Email Address
                </label>
                <input
                  id="query-email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => {
                    setDraft({ ...draft, email: e.target.value });
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  placeholder="name@example.com"
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors"
                />
                {errors.email && <p className="text-xs text-[#FF6B8B] mt-1">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="query-type" className="block text-xs text-[#B8A9C7] mb-1.5">
                  Event / Query Type
                </label>
                <select
                  id="query-type"
                  value={draft.eventType}
                  onChange={(e) => setDraft({ ...draft, eventType: e.target.value })}
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#F3BF48] transition-colors cursor-pointer"
                >
                  {EVENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="query-message" className="block text-xs text-[#B8A9C7] mb-1.5">
                Your Question or Event Details
              </label>
              <textarea
                id="query-message"
                rows={4}
                value={draft.message}
                onChange={(e) => {
                  setDraft({ ...draft, message: e.target.value });
                  if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
                }}
                placeholder="Tell us your preferred date, guest count, venue in Jaipur, or question about passes…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48] transition-colors"
              />
              {errors.message && <p className="text-xs text-[#FF6B8B] mt-1">{errors.message}</p>}
            </div>

            {submitError && (
              <p role="alert" className="text-xs text-[#FF6B8B] bg-[#FF6B8B]/10 border border-[#FF6B8B]/30 px-3.5 py-2.5">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 bg-[#F3BF48] text-[#14091E] px-7 py-3 text-xs uppercase tracking-[0.12em] font-semibold hover:bg-[#F8D477] disabled:opacity-60 transition-colors cursor-pointer w-full sm:w-auto"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? 'Sending Query…' : 'Send Query'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
