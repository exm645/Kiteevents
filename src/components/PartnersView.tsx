import { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  CheckCircle2,
  Handshake,
  Mail,
  Music2,
  Phone,
  Send,
  Store,
  Users,
} from 'lucide-react';
import {
  BRAND_NAME,
  CEO_NAME,
  FOUNDER_NAME,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
  SUPPORT_WHATSAPP,
  validateQueryForm,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { QueryDraftInput } from '../types';

export type PartnerCategory =
  | 'Sponsorship'
  | 'Stall / Exhibitor'
  | 'Artist / Performer'
  | 'Tourism / Corporate'
  | 'Press / Media';

interface PartnersViewProps {
  onBack: () => void;
  onSubmitQuery: (draft: QueryDraftInput) => Promise<void>;
}

const PARTNER_TYPES: {
  id: PartnerCategory;
  icon: typeof Handshake;
  title: string;
  desc: string;
  orgLabel: string;
  detailLabel: string;
  detailPlaceholder: string;
}[] = [
  {
    id: 'Sponsorship',
    icon: Handshake,
    title: 'Brand Sponsorship',
    desc: 'Title, stage, zone, beverage & festival brand collaborations.',
    orgLabel: 'Company / Brand Name',
    detailLabel: 'Industry, Budget Band & Objective',
    detailPlaceholder: 'e.g. FMCG / Lifestyle, looking for stage branding & sampling booth at Kite Festival 2027…',
  },
  {
    id: 'Stall / Exhibitor',
    icon: Store,
    title: 'Food & Exhibitor Stall',
    desc: 'Curated F&B stalls, artisanal crafts, apparel & pop-up experiences.',
    orgLabel: 'Business / Stall Name',
    detailLabel: 'Food/Non-Food, Menu & Power/Space Needs',
    detailPlaceholder: 'e.g. Wood-fired snacks, 10x10 canopy, 2 kW power point, hygiene licenses ready…',
  },
  {
    id: 'Artist / Performer',
    icon: Music2,
    title: 'Artist / DJ / Performer',
    desc: 'DJs, live bands, folk ensembles, dhol artists & anchors.',
    orgLabel: 'Artist / Agency Name',
    detailLabel: 'Genre, Portfolio Link & Availability',
    detailPlaceholder: 'e.g. Techno / Bollywood DJ, Instagram/SoundCloud link, available January 2027…',
  },
  {
    id: 'Tourism / Corporate',
    icon: Users,
    title: 'Tourism & Corporate Groups',
    desc: 'Group passes, travel partner desks, offsites & curated hospitality.',
    orgLabel: 'Organization / Agency',
    detailLabel: 'Group Size Range & Requirements',
    detailPlaceholder: 'e.g. Corporate team of 40–60 guests, preferred dates, hospitality requirements…',
  },
  {
    id: 'Press / Media',
    icon: Camera,
    title: 'Press, Creators & Media',
    desc: 'Accreditation, media coverage, interviews & approved press kit.',
    orgLabel: 'Outlet / Channel Name',
    detailLabel: 'Coverage Interest & Accreditation Request',
    detailPlaceholder: 'e.g. Digital magazine / reel creator, requesting media pass & founder interview…',
  },
];

export function PartnersView({ onBack, onSubmitQuery }: PartnersViewProps) {
  const [selected, setSelected] = useState<PartnerCategory>('Sponsorship');
  const [name, setName] = useState('');
  const [org, setOrg] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [details, setDetails] = useState('');
  const [eventInterest, setEventInterest] = useState('Kite Festival 2027 (TBA)');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRef, setSubmittedRef] = useState('');

  const meta = PARTNER_TYPES.find((p) => p.id === selected) ?? PARTNER_TYPES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const composedMessage = [
      `Organization: ${org.trim() || 'Not specified'}`,
      `Event Interest: ${eventInterest}`,
      `Details: ${details.trim()}`,
    ].join('\n');

    const validation = validateQueryForm({
      name,
      email,
      phone,
      eventType: `Partner: ${selected}`,
      message: composedMessage,
    });
    if (details.trim().length < 10) {
      validation.details = 'Please share a few details about your proposal (at least 10 characters).';
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmitQuery({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        eventType: `Partner: ${selected}`,
        message: composedMessage.slice(0, 1500),
      });
      const refCode = `PRT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      setSubmittedRef(refCode);
      setName('');
      setOrg('');
      setPhone('');
      setEmail('');
      setDetails('');
    } catch (err) {
      setSubmitError(parseFriendlyError(err, 'Could not submit enquiry right now.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-16 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Events
      </button>

      <div className="max-w-3xl space-y-3">
        <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase">
          Commercial Partnerships · Jaipur
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-bold text-[#F6F1F8] leading-tight">
          Partner With {BRAND_NAME}
        </h1>
        <p className="text-sm md:text-base text-[#B8A9C7] leading-relaxed">
          Apply for brand sponsorships, food &amp; exhibitor stalls, artist bookings, tourism/corporate
          groups, or press accreditation. Submitting an enquiry confirms receipt only — our team will
          follow up directly.
        </p>
      </div>

      {/* Category cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {PARTNER_TYPES.map((item) => {
          const Icon = item.icon;
          const active = selected === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelected(item.id);
                setSubmittedRef('');
                setErrors({});
              }}
              className={`text-left p-4 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#311542] border-[#E00087] text-[#F6F1F8]'
                  : 'bg-[#281035] border-[#F6F1F8]/12 text-[#B8A9C7] hover:border-[#F3BF48]/60'
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-2.5 ${active ? 'text-[#E00087]' : 'text-[#F3BF48]'}`}
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#F6F1F8]">{item.title}</p>
              <p className="text-xs text-[#B8A9C7] mt-1 leading-relaxed">{item.desc}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-[#281035] border border-[#F6F1F8]/12 p-6 md:p-8">
          {submittedRef ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-11 h-11 text-[#5CD69C] mx-auto" aria-hidden="true" />
              <h2 className="font-display text-3xl font-bold text-[#F6F1F8]">
                Enquiry Received
              </h2>
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.12em]">
                Reference: {submittedRef}
              </p>
              <p className="text-sm text-[#B8A9C7] max-w-md mx-auto leading-relaxed">
                Thank you for reaching out about <strong>{selected}</strong>. Our partnerships desk
                has logged your enquiry (this confirms receipt, not final approval).
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef('')}
                className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer"
              >
                Submit Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#F6F1F8] mb-2">
                {meta.title} Enquiry
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prt-name" className="block text-xs text-[#B8A9C7] mb-1.5">
                    Contact Name
                  </label>
                  <input
                    id="prt-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                  />
                  {errors.name && <p className="text-xs text-[#FF6B8B] mt-1">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="prt-org" className="block text-xs text-[#B8A9C7] mb-1.5">
                    {meta.orgLabel}
                  </label>
                  <input
                    id="prt-org"
                    type="text"
                    value={org}
                    onChange={(e) => setOrg(e.target.value)}
                    placeholder="Optional"
                    className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                  />
                </div>
                <div>
                  <label htmlFor="prt-phone" className="block text-xs text-[#B8A9C7] mb-1.5">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="prt-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 96947 06159"
                    className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                  />
                  {errors.phone && <p className="text-xs text-[#FF6B8B] mt-1">{errors.phone}</p>}
                </div>
                <div>
                  <label htmlFor="prt-email" className="block text-xs text-[#B8A9C7] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="prt-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                  />
                  {errors.email && <p className="text-xs text-[#FF6B8B] mt-1">{errors.email}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="prt-event" className="block text-xs text-[#B8A9C7] mb-1.5">
                  Event Interest
                </label>
                <select
                  id="prt-event"
                  value={eventInterest}
                  onChange={(e) => setEventInterest(e.target.value)}
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                >
                  <option value="Kite Festival 2027 (TBA)">Kite Festival 2027 (Date &amp; Venue TBA)</option>
                  <option value="Multiple / Future 2027 Editions">Multiple / Future 2027 Editions</option>
                  <option value="Private / Corporate Collaboration">Private / Corporate Collaboration</option>
                </select>
              </div>

              <div>
                <label htmlFor="prt-details" className="block text-xs text-[#B8A9C7] mb-1.5">
                  {meta.detailLabel}
                </label>
                <textarea
                  id="prt-details"
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder={meta.detailPlaceholder}
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2.5 text-sm text-[#F6F1F8] focus:border-[#E00087]"
                />
                {(errors.details || errors.message) && (
                  <p className="text-xs text-[#FF6B8B] mt-1">{errors.details || errors.message}</p>
                )}
              </div>

              {submitError && (
                <p role="alert" className="text-xs text-[#FF6B8B] bg-[#3A1230] border border-[#FF6B8B]/40 px-3.5 py-2.5">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 bg-[#E00087] hover:bg-[#F51D9E] text-white px-7 py-3 text-xs uppercase tracking-[0.12em] font-semibold disabled:opacity-60 transition-colors cursor-pointer w-full sm:w-auto"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {submitting ? 'Submitting…' : `Send ${meta.title} Enquiry`}
              </button>
              <p className="text-[11px] text-[#9582AA]">
                No marketing opt-in required. Submitting confirms receipt only, not partnership approval.
              </p>
            </form>
          )}
        </div>

        <aside className="lg:col-span-4 bg-[#281035] border border-[#F3BF48]/30 p-6 space-y-5">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48] mb-2">
              Direct Leadership Desk
            </p>
            <div className="flex items-start gap-2.5 text-sm text-[#F6F1F8]">
              <Building2 className="w-4 h-4 text-[#F3BF48] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Founder: {FOUNDER_NAME}</p>
                <p className="text-[#E3D9EC]">CEO: {CEO_NAME}</p>
                <p className="text-xs text-[#B8A9C7] mt-1">Jaipur, Rajasthan, India</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F6F1F8]/10 space-y-3 text-sm">
            <a
              href={`tel:${SUPPORT_PHONE_E164}`}
              className="flex items-center gap-2.5 text-[#E3D9EC] hover:text-[#F3BF48] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#F3BF48]" aria-hidden="true" />
              {SUPPORT_PHONE_DISPLAY}
            </a>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="flex items-center gap-2.5 text-[#E3D9EC] hover:text-[#F3BF48] transition-colors break-all"
            >
              <Mail className="w-4 h-4 text-[#F3BF48] shrink-0" aria-hidden="true" />
              {SUPPORT_EMAIL}
            </a>
            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hello ${BRAND_NAME}, I would like to discuss ${selected} opportunities.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full bg-[#5CD69C]/15 border border-[#5CD69C]/50 text-[#5CD69C] hover:bg-[#5CD69C] hover:text-[#14091E] py-2.5 text-xs font-semibold transition-colors"
            >
              WhatsApp Partnerships Desk
            </a>
          </div>
        </aside>
      </div>
    </section>
  );
}
