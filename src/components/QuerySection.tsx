import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Send, Phone, Mail, MapPin, User, MessageCircle, Handshake } from 'lucide-react';
import {
  BRAND_NAME,
  DEFAULT_CITY,
  FOUNDERS_NAMES,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
  SUPPORT_WHATSAPP,
  validateQueryForm,
} from '../lib/domain';
import { buildEnquiryEventOptions } from '../lib/eventSelectors';
import { parseFriendlyError } from '../lib/firestoreError';
import type { EventRecord, QueryDraftInput } from '../types';

interface QuerySectionProps {
  events?: EventRecord[];
  onSubmitQuery: (draft: QueryDraftInput) => Promise<void>;
  onOpenPartners?: () => void;
}

export function QuerySection({ events = [], onSubmitQuery, onOpenPartners }: QuerySectionProps) {
  const eventOptions = useMemo(() => buildEnquiryEventOptions(events), [events]);
  const [draft, setDraft] = useState<QueryDraftInput>({
    name: '',
    email: '',
    phone: '',
    eventType: eventOptions[0] ?? 'General Enquiry',
    message: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setDraft((prev) =>
      eventOptions.includes(prev.eventType)
        ? prev
        : { ...prev, eventType: eventOptions[0] ?? 'General Enquiry' }
    );
  }, [eventOptions]);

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
        eventType: eventOptions[0] ?? 'General Enquiry',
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
          <p className="font-mono text-xs text-[#E9B95C] tracking-[0.18em] uppercase mb-3">
            Direct Desk &amp; Queries
          </p>
          <h3 className="font-display text-3xl md:text-4xl font-medium text-[#FAF5EE] leading-tight mb-3">
            Have a Question or Planning a Grand Celebration?
          </h3>
          <p className="text-sm text-[#B8ADA0] leading-[1.75]">
            Ask about upcoming event announcements, private celebrations, weddings, group bookings,
            collaborations, or pass &amp; refund support.
          </p>
        </div>

        <dl className="space-y-4 pt-5 border-t border-[#FAF5EE]/10 text-sm">
          <div className="flex items-start gap-3">
            <User className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#8B7E70]">Founders</dt>
              <dd className="text-[#FAF5EE] font-medium">{FOUNDERS_NAMES}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#8B7E70]">Base City</dt>
              <dd className="text-[#FAF5EE]">{DEFAULT_CITY}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#8B7E70]">Phone &amp; WhatsApp Desk</dt>
              <dd>
                <a
                  href={`tel:${SUPPORT_PHONE_E164}`}
                  className="text-[#FAF5EE] hover:text-[#E9B95C] transition-colors font-mono"
                >
                  {SUPPORT_PHONE_DISPLAY}
                </a>
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="text-xs text-[#8B7E70]">Official Support Email</dt>
              <dd>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-[#FAF5EE] hover:text-[#E9B95C] transition-colors break-all"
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
            className="inline-flex items-center gap-2 rounded-full bg-[#4CC38A]/15 border border-[#4CC38A]/45 text-[#4CC38A] hover:bg-[#4CC38A] hover:text-[#0B0A09] px-5 py-2.5 text-xs font-semibold transition-all"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            WhatsApp Support
          </a>
          {onOpenPartners && (
            <button
              type="button"
              onClick={onOpenPartners}
              className="inline-flex items-center gap-2 rounded-full border border-[#E9B95C]/45 text-[#E9B95C] hover:bg-[#E9B95C] hover:text-[#0B0A09] px-5 py-2.5 text-xs font-semibold transition-all cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
              Sponsors, Stalls &amp; Artists
            </button>
          )}
        </div>
      </div>

      {/* Right: Interactive Query Form */}
      <div className="lg:col-span-7 atelier-glass rounded-2xl p-6 md:p-8">
        {submitted ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-[#4CC38A] mx-auto" aria-hidden="true" />
            <h4 className="font-display text-3xl text-[#FAF5EE]">Query Received</h4>
            <p className="text-sm text-[#B8ADA0] max-w-md mx-auto leading-relaxed">
              Thank you for reaching out to <span className="text-[#FAF5EE]">{BRAND_NAME}</span>.
              {` ${FOUNDERS_NAMES} `}desk has received your message and will follow up soon.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="rounded-full border border-[#E9B95C]/55 text-[#E9B95C] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#E9B95C] hover:text-[#0B0A09] transition-all cursor-pointer"
            >
              Send Another Query
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="query-name" className="block text-xs text-[#B8ADA0] mb-1.5">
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
                  className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
                />
                {errors.name && <p className="text-xs text-[#F26D7D] mt-1">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="query-phone" className="block text-xs text-[#B8ADA0] mb-1.5">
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
                  className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
                />
                {errors.phone && <p className="text-xs text-[#F26D7D] mt-1">{errors.phone}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="query-email" className="block text-xs text-[#B8ADA0] mb-1.5">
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
                  className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
                />
                {errors.email && <p className="text-xs text-[#F26D7D] mt-1">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="query-type" className="block text-xs text-[#B8ADA0] mb-1.5">
                  Event / Query Type
                </label>
                <select
                  id="query-type"
                  value={draft.eventType}
                  onChange={(e) => setDraft({ ...draft, eventType: e.target.value })}
                  className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] focus:border-[#E9B95C] transition-colors cursor-pointer"
                >
                  {eventOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="query-message" className="block text-xs text-[#B8ADA0] mb-1.5">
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
                className="w-full rounded-xl bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2.5 text-sm text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C] transition-colors"
              />
              {errors.message && <p className="text-xs text-[#F26D7D] mt-1">{errors.message}</p>}
            </div>

            {submitError && (
              <p role="alert" className="rounded-xl text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-4 py-2.5">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#E9B95C] to-[#F4CB78] text-[#0B0A09] px-7 py-3 text-xs uppercase tracking-[0.12em] font-semibold hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer w-full sm:w-auto shadow-[0_8px_24px_rgba(233,185,92,0.22)]"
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
