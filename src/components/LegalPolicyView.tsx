import { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, FileText, Mail, Phone, Search, ShieldAlert } from 'lucide-react';
import {
  BRAND_NAME,
  CEO_NAME,
  DEFAULT_CITY,
  FOUNDER_NAME,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
} from '../lib/domain';
import {
  LEGAL_POLICIES,
  POLICY_CATEGORIES,
  mergePolicyWithOverride,
} from '../lib/legalPolicies';
import type { PolicyDocument } from '../types';

interface LegalPolicyViewProps {
  slug: string;
  overrides?: Record<string, Partial<PolicyDocument>>;
  onBack: () => void;
  onSwitchPolicy: (slug: string) => void;
}

export function LegalPolicyView({ slug, overrides = {}, onBack, onSwitchPolicy }: LegalPolicyViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PolicyDocument['category']>('all');

  const mergedPolicies = useMemo(
    () => LEGAL_POLICIES.map((base) => mergePolicyWithOverride(base, overrides[base.slug])),
    [overrides]
  );

  const filteredPolicies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedPolicies.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return `${p.title} ${p.shortTitle} ${p.summary} ${p.category} ${p.statutoryReferences.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [mergedPolicies, search, selectedCategory]);

  const activePolicy = useMemo(
    () => mergedPolicies.find((p) => p.slug === slug) ?? mergedPolicies[0],
    [mergedPolicies, slug]
  );

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-16 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Events
      </button>

      <div className="space-y-4 pb-6 border-b border-[#F6F1F8]/10">
        <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] uppercase flex items-center gap-2">
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          {BRAND_NAME} · Legal &amp; Compliance Center ({mergedPolicies.length} Policies)
        </p>
        <h1 className="font-display text-3xl md:text-5xl font-bold text-[#F6F1F8]">
          {activePolicy.title}
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#B8A9C7] font-mono">
          <span className="border border-[#F6F1F8]/15 px-2.5 py-1 bg-[#281035]">
            Version {activePolicy.version}
          </span>
          <span className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/15 px-2.5 py-1 bg-[#281035]">
            <Calendar className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
            Effective: {activePolicy.effectiveDate}
          </span>
          <span className="border border-[#E00087]/35 px-2.5 py-1 text-[#F6F1F8] bg-[#E00087]/10">
            {activePolicy.category}
          </span>
        </div>

        {activePolicy.isDraftPendingLegalReview && (
          <div
            role="note"
            className="flex items-start gap-2.5 bg-[#281035] border border-[#F3BF48]/35 px-4 py-3 text-xs text-[#E3D9EC] leading-relaxed"
          >
            <ShieldAlert className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Starter Draft — Pending Legal Review:</strong> These 16 policies are structured
              to reflect Indian central laws (Consumer Protection Act 2019, E-Commerce Rules 2020
              where applicable, DPDP Act 2023, IT Act 2000) and Rajasthan/Jaipur operational rules.
              Have qualified Indian legal counsel and a CA review, customize entity/GSTIN details,
              and approve before enabling live paid ticketing.
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-8 items-start">
        {/* Sidebar Directory */}
        <aside className="bg-[#281035]/75 border border-[#F6F1F8]/10 p-4 space-y-4 lg:sticky lg:top-20">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#B8A9C7] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 16 policies…"
              aria-label="Search policies"
              className="w-full bg-[#14091E] border border-[#F6F1F8]/15 pl-9 pr-3 py-2 text-xs text-[#F6F1F8] placeholder:text-[#B8A9C7]/60 focus:outline-none focus:border-[#F3BF48]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2 py-1 text-[10px] border cursor-pointer ${
                selectedCategory === 'all'
                  ? 'border-[#E00087] bg-[#E00087]/20 text-[#F6F1F8]'
                  : 'border-[#F6F1F8]/15 text-[#B8A9C7] hover:text-[#F6F1F8]'
              }`}
            >
              All ({mergedPolicies.length})
            </button>
            {POLICY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2 py-1 text-[10px] border cursor-pointer ${
                  selectedCategory === cat
                    ? 'border-[#E00087] bg-[#E00087]/20 text-[#F6F1F8]'
                    : 'border-[#F6F1F8]/15 text-[#B8A9C7] hover:text-[#F6F1F8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <nav aria-label="All 16 policy documents" className="space-y-1 max-h-[520px] overflow-y-auto pr-1">
            {filteredPolicies.map((policy) => {
              const isActive = policy.slug === activePolicy.slug;
              return (
                <button
                  key={policy.slug}
                  type="button"
                  onClick={() => onSwitchPolicy(policy.slug)}
                  className={`w-full text-left px-3 py-2.5 text-xs transition-colors cursor-pointer border ${
                    isActive
                      ? 'bg-[#E00087] border-[#E00087] text-white font-semibold'
                      : 'bg-[#14091E]/55 border-[#F6F1F8]/10 text-[#E3D9EC] hover:border-[#F3BF48]'
                  }`}
                >
                  <div className="truncate">{policy.shortTitle}</div>
                  <div className={`text-[10px] mt-0.5 font-mono ${isActive ? 'text-white/80' : 'text-[#B8A9C7]'}`}>
                    v{policy.version} · {policy.category}
                  </div>
                </button>
              );
            })}
            {filteredPolicies.length === 0 && (
              <p className="text-xs text-[#B8A9C7] py-4 text-center">No matching policy found.</p>
            )}
          </nav>
        </aside>

        {/* Policy Body */}
        <article className="space-y-6 text-sm text-[#E3D9EC] leading-[1.8] bg-[#281035]/75 border border-[#F6F1F8]/10 p-6 md:p-10">
          <p className="text-base text-[#F6F1F8] font-medium border-b border-[#F6F1F8]/10 pb-5">
            {activePolicy.summary}
          </p>

          {activePolicy.statutoryReferences.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F3BF48]">
                Referenced Indian Laws &amp; Operational Standards
              </p>
              <div className="flex flex-wrap gap-2">
                {activePolicy.statutoryReferences.map((ref) => (
                  <span
                    key={ref}
                    className="text-[11px] bg-[#14091E] border border-[#F6F1F8]/15 px-2.5 py-1 text-[#B8A9C7]"
                  >
                    {ref}
                  </span>
                ))}
              </div>
            </div>
          )}

          {activePolicy.sections.map((section, idx) => (
            <div key={idx} className="space-y-2.5">
              <h2 className="font-display text-2xl font-bold text-[#F6F1F8] pt-2">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx}>{p}</p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc pl-5 space-y-1.5 text-[#B8A9C7]">
                  {section.bullets.map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div className="mt-8 pt-6 border-t border-[#F6F1F8]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#B8A9C7]">
            <div>
              <p className="text-[#F6F1F8] font-semibold">
                {BRAND_NAME} · {DEFAULT_CITY}
              </p>
              <p>
                Founder: {FOUNDER_NAME} · CEO: {CEO_NAME}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-1.5 text-[#F3BF48] hover:underline"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {SUPPORT_EMAIL}
              </a>
              <a
                href={`tel:${SUPPORT_PHONE_E164}`}
                className="inline-flex items-center gap-1.5 text-[#F3BF48] hover:underline"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                {SUPPORT_PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
