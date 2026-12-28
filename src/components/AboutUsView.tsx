import { ArrowLeft, Calendar, Mail, MapPin, Phone, ShieldCheck, Users } from 'lucide-react';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CO_FOUNDER_NAME,
  DEFAULT_CITY,
  FOUNDER_NAME,
  FOUNDERS_NAMES,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
} from '../lib/domain';

interface AboutUsViewProps {
  onBack: () => void;
  onExploreEvents: () => void;
  onOpenPartners: () => void;
  onOpenPolicies: () => void;
}

export function AboutUsView({
  onBack,
  onExploreEvents,
  onOpenPartners,
  onOpenPolicies,
}: AboutUsViewProps) {
  const logoSrc = `${import.meta.env.BASE_URL}jashnika-logo.png`;

  return (
    <section className="max-w-[1100px] mx-auto px-5 md:px-10 py-10 md:py-16 space-y-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Events
      </button>

      {/* Hero intro */}
      <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-8 items-center pb-10 border-b border-[#F6F1F8]/10">
        <img
          src={logoSrc}
          alt={`${BRAND_NAME} finalized logo`}
          width={148}
          height={148}
          className="w-32 h-32 md:w-[148px] md:h-[148px] rounded-2xl border border-[#F3BF48]/45 bg-[#14091E] object-cover mx-auto md:mx-0"
        />
        <div className="space-y-4 text-center md:text-left">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#F3BF48]">
            About {BRAND_NAME}
          </p>
          <h1 className="font-display text-3xl md:text-5xl font-bold text-[#F6F1F8] leading-tight">
            {BRAND_TAGLINE}
          </h1>
          <p className="text-sm md:text-base text-[#E3D9EC] leading-relaxed max-w-[680px]">
            {BRAND_NAME} is a Jaipur-based event management and celebration platform led by{' '}
            <strong className="text-[#F6F1F8]">{FOUNDERS_NAMES}</strong> — curating festivals,
            weddings, milestone birthdays, anniversaries, farewell nights, rooftop parties, and
            custom experiences. Every listing, pricing line, and policy is presented transparently;
            provisional announcements are clearly marked TBA until confirmed.
          </p>
        </div>
      </div>

      {/* Founders */}
      <div className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#F6F1F8] flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#F3BF48]" aria-hidden="true" />
            Founders
          </h2>
          <p className="text-xs font-mono text-[#F3BF48] tracking-[0.06em]">{FOUNDERS_NAMES}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-6 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48]">Founder</p>
            <h3 className="font-display text-2xl font-bold text-[#F6F1F8]">{FOUNDER_NAME}</h3>
            <p className="text-xs text-[#E3D9EC] leading-relaxed">
              Leads creative direction, festival curation, hospitality planning, and on-ground
              event execution across {DEFAULT_CITY}.
            </p>
          </div>
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-6 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48]">Founder</p>
            <h3 className="font-display text-2xl font-bold text-[#F6F1F8]">{CO_FOUNDER_NAME}</h3>
            <p className="text-xs text-[#E3D9EC] leading-relaxed">
              Oversees platform strategy, partnerships, governance, customer experience, and
              operational compliance for {BRAND_NAME}.
            </p>
          </div>
        </div>
      </div>

      {/* What We Do & Governance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-6 space-y-3">
          <Calendar className="w-5 h-5 text-[#E00087]" aria-hidden="true" />
          <h3 className="font-display text-xl font-bold text-[#F6F1F8]">Experiences We Curate</h3>
          <ul className="space-y-1.5 text-xs text-[#E3D9EC] list-disc pl-5 leading-relaxed">
            <li>Signature Jaipur Festivals (including Kite Festival 2027 — date &amp; venue TBA)</li>
            <li>Royal Heritage Weddings, Mehndi, Haldi &amp; Sangeet Galas</li>
            <li>Milestone Birthday Soirées, Anniversaries &amp; Private Celebrations</li>
            <li>College &amp; Corporate Farewell Nights, Friends Parties &amp; Rooftop DJ Events</li>
            <li>Seasonal Galas, Concerts, Workshops, Custom Events &amp; Partner Collaborations</li>
          </ul>
        </div>
        <div className="bg-[#281035]/70 border border-[#F6F1F8]/10 p-6 space-y-3">
          <ShieldCheck className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
          <h3 className="font-display text-xl font-bold text-[#F6F1F8]">Transparency &amp; Trust</h3>
          <ul className="space-y-1.5 text-xs text-[#E3D9EC] list-disc pl-5 leading-relaxed">
            <li>No hidden fees: unit price, 4% service fee, and 18% GST shown before booking</li>
            <li>Preview Mode is clearly disclosed whenever live payment gateway is not connected</li>
            <li>Event-level postpone, cancel, reschedule, and refund notes shown directly on passes</li>
            <li>No legal compliance policies currently published on this website</li>
            <li>Unified Admin governance — zero fake awards, certifications, or fabricated stats</li>
          </ul>
        </div>
      </div>

      {/* Contact card */}
      <div className="bg-[#14091E] border border-[#F3BF48]/30 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48]">
            Official Contact Desk
          </p>
          <p className="text-sm text-[#F6F1F8] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#F3BF48]" aria-hidden="true" />
            {DEFAULT_CITY}, India
          </p>
          <p className="text-sm text-[#E3D9EC] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#F3BF48]" aria-hidden="true" />
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline hover:text-[#F3BF48]">
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p className="text-sm text-[#E3D9EC] flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#F3BF48]" aria-hidden="true" />
            <a href={`tel:${SUPPORT_PHONE_E164}`} className="underline hover:text-[#F3BF48]">
              {SUPPORT_PHONE_DISPLAY}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onExploreEvents}
            className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            Explore Events
          </button>
          <button
            type="button"
            onClick={onOpenPartners}
            className="border border-[#F6F1F8]/25 hover:border-[#F3BF48] text-[#F6F1F8] px-5 py-2.5 text-xs transition-colors cursor-pointer"
          >
            Partner With Us
          </button>
          <button
            type="button"
            onClick={onOpenPolicies}
            className="border border-[#F3BF48]/35 hover:bg-[#F3BF48]/10 text-[#F3BF48] px-5 py-2.5 text-xs transition-colors cursor-pointer"
          >
            No legal compliance policies
          </button>
        </div>
      </div>
    </section>
  );
}
