import { ArrowLeft, Mail, ShieldOff } from 'lucide-react';
import {
  BRAND_NAME,
  DEFAULT_CITY,
  FOUNDERS_NAMES,
  SUPPORT_EMAIL,
} from '../lib/domain';
import type { PolicySlug } from '../lib/router';
import type { PolicyDocument } from '../types';

interface LegalPolicyViewProps {
  slug?: PolicySlug;
  overrides?: Record<string, Partial<PolicyDocument>>;
  onBack: () => void;
  onSwitchPolicy?: (slug: PolicySlug) => void;
}

export function LegalPolicyView({ onBack }: LegalPolicyViewProps) {
  return (
    <section className="max-w-[780px] mx-auto px-5 md:px-10 py-14 md:py-20 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Events
      </button>

      <div className="bg-[#281035]/85 border border-[#F6F1F8]/14 p-8 md:p-10 space-y-5 text-center">
        <div className="w-12 h-12 rounded-full border border-[#F3BF48]/40 bg-[#14091E] flex items-center justify-center mx-auto">
          <ShieldOff className="w-6 h-6 text-[#F3BF48]" aria-hidden="true" />
        </div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#F6F1F8]">
          No legal compliance policies
        </h1>
        <p className="text-sm text-[#E3D9EC] leading-relaxed max-w-[540px] mx-auto">
          {BRAND_NAME} ({FOUNDERS_NAMES} · {DEFAULT_CITY}) currently has no legal compliance policies published on this website. Event-specific refund, reschedule, and postponement notes are shown directly on each event listing and inside your pass after booking.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Back to Events
          </button>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex items-center gap-2 border border-[#F3BF48]/40 text-[#F3BF48] hover:bg-[#F3BF48]/10 px-5 py-2.5 text-xs"
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>
    </section>
  );
}
