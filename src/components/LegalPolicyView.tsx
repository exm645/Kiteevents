import { ArrowLeft, Mail, Phone, ShieldAlert, FileText } from 'lucide-react';
import {
  BRAND_NAME,
  CEO_NAME,
  DEFAULT_CITY,
  FOUNDER_NAME,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
} from '../lib/domain';
import type { PolicySlug } from '../lib/router';

interface LegalPolicyViewProps {
  slug: PolicySlug;
  onBack: () => void;
  onSwitchPolicy: (slug: PolicySlug) => void;
}

const POLICY_TABS: { slug: PolicySlug; label: string }[] = [
  { slug: 'privacy', label: 'Privacy Policy' },
  { slug: 'terms', label: 'Terms & Booking' },
  { slug: 'refund-policy', label: 'Refund Policy' },
  { slug: 'event-rules', label: 'Event Rules' },
];

export function LegalPolicyView({ slug, onBack, onSwitchPolicy }: LegalPolicyViewProps) {
  return (
    <section className="max-w-[1000px] mx-auto px-5 md:px-10 py-10 md:py-16 space-y-8">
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
          {BRAND_NAME} · Policies &amp; Legal
        </p>
        <h1 className="font-display text-3xl md:text-5xl font-bold text-[#F6F1F8]">
          {POLICY_TABS.find((t) => t.slug === slug)?.label}
        </h1>
        <div
          role="note"
          className="flex items-start gap-2.5 bg-[#281035] border border-[#F3BF48]/35 px-4 py-3 text-xs text-[#E3D9EC] leading-relaxed"
        >
          <ShieldAlert className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Draft Template Notice:</strong> These policy pages are prepared as a clean starter
            draft. Please have your Indian legal counsel / CA review and add registered legal entity
            details &amp; GSTIN before opening live paid ticket sales.
          </span>
        </div>

        <nav aria-label="Policy documents" className="flex flex-wrap gap-2 pt-2">
          {POLICY_TABS.map((tab) => (
            <button
              key={tab.slug}
              type="button"
              onClick={() => onSwitchPolicy(tab.slug)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer border ${
                slug === tab.slug
                  ? 'bg-[#E00087] border-[#E00087] text-white'
                  : 'bg-[#281035] border-[#F6F1F8]/15 text-[#E3D9EC] hover:border-[#F3BF48]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <article className="space-y-6 text-sm text-[#E3D9EC] leading-[1.8] bg-[#281035]/75 border border-[#F6F1F8]/10 p-6 md:p-10">
        {slug === 'privacy' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">1. Who We Are</h2>
            <p>
              {BRAND_NAME} operates in {DEFAULT_CITY}. Leadership: Founder{' '}
              <strong>{FOUNDER_NAME}</strong> and CEO <strong>{CEO_NAME}</strong>.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">2. Information We Collect</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#B8A9C7]">
              <li>Account details from Google Sign-In (name, email address, optional profile photo).</li>
              <li>Booking details required to issue QR passes (guest name, email, event tier, quantity).</li>
              <li>Enquiry details submitted via contact or partnership forms (name, phone/WhatsApp, email, message).</li>
            </ul>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">3. How We Use Your Data</h2>
            <p>
              We use your information strictly to deliver passes, respond to enquiries, verify gate
              admission, provide customer support, and send essential event notices (time/venue
              updates or cancellations). Optional marketing communications require separate consent.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">4. Storage &amp; Payment Privacy</h2>
            <p>
              Application data is hosted on Google Cloud Firebase (Authentication &amp; Firestore).
              When live payments are enabled, card/UPI details will be processed exclusively by an
              approved hosted payment gateway — {BRAND_NAME} never stores raw card numbers or CVV.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">5. Data Rights &amp; Grievance Contact</h2>
            <p>
              To request access, correction, deletion (subject to applicable legal/tax retention),
              or raise a privacy concern, contact our desk at{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#F3BF48] underline">{SUPPORT_EMAIL}</a>{' '}
              or <a href={`tel:${SUPPORT_PHONE_E164}`} className="text-[#F3BF48] underline">{SUPPORT_PHONE_DISPLAY}</a>.
            </p>
          </>
        )}

        {slug === 'terms' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">1. General Terms</h2>
            <p>
              By browsing or using {BRAND_NAME}, you agree to provide accurate details and follow
              published event rules and safety instructions.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">2. Preview &amp; Provisional Listings</h2>
            <p>
              Any event marked <strong>To Be Announced (TBA)</strong> or <strong>Preview</strong> is
              provisional — final dates, venues, line-ups, ticket prices, taxes, and capacities are
              subject to official announcement. No money is charged while the site operates in
              preview payment mode.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">3. Digital Passes &amp; Pricing</h2>
            <p>
              Published ticket prices show applicable box-office fees and GST transparently before
              checkout. Once live payments launch, passes are issued only after server-verified
              payment confirmation. Duplicate or unauthorized resale of QR passes is prohibited.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">4. Partnerships, Stalls &amp; Enquiries</h2>
            <p>
              Submitting a sponsor, food stall, artist, corporate, or press enquiry confirms receipt
              only — it does not guarantee allocation, approval, or event participation.
            </p>
          </>
        )}

        {slug === 'refund-policy' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">1. Preview Reservations</h2>
            <p>
              While the payment gateway plugin is in preview mode, no card or UPI amount is charged.
              Cancelling a preview pass immediately releases the reserved slot back to inventory.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">2. Paid Orders (Once Payment Gateway Is Live)</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[#B8A9C7]">
              <li>Exact refund cut-off dates and eligibility will be listed per event edition before purchase.</li>
              <li>Approved full or partial refunds revoke the linked QR pass immediately upon processing.</li>
              <li>Refunds are returned to the original payment source through the payment gateway according to bank settlement timelines.</li>
            </ul>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">3. Event Cancellation or Reschedule</h2>
            <p>
              If an event is postponed or cancelled by {BRAND_NAME} due to weather, licensing, or
              safety reasons, ticket sales freeze immediately and affected buyers receive approved
              notice with reschedule or refund options.
            </p>
          </>
        )}

        {slug === 'event-rules' && (
          <>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">1. Entry &amp; Verification</h2>
            <p>
              Each pass admits the authorized guest count listed on the digital QR pass. Keep a
              charged phone or printed pass ready at the gate. Re-entry rules are announced per
              event edition.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">2. Kite Festival Safety</h2>
            <p>
              Glass-coated or hazardous kite strings (e.g., banned synthetic manjha) are strictly
              prohibited. Children must remain under guardian supervision at all times.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">3. Prohibited Items &amp; Conduct</h2>
            <p>
              Weapons, illegal substances, outside alcohol, fireworks, and disruptive behavior are
              not permitted. Any licensed bar access follows applicable Rajasthan age and venue
              regulations. Management reserves the right to refuse entry for safety violations.
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">4. Accessibility &amp; Assistance</h2>
            <p>
              Need accessibility assistance or medical help at a venue? Reach our support desk in
              advance so our ground team can coordinate smoothly.
            </p>
          </>
        )}
      </article>

      <div className="border border-[#F3BF48]/30 bg-[#281035] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3BF48] mb-1">
            Official Support &amp; Grievance Desk
          </p>
          <p className="text-[#F6F1F8] font-medium">
            Founder: {FOUNDER_NAME} · CEO: {CEO_NAME}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <a
            href={`tel:${SUPPORT_PHONE_E164}`}
            className="inline-flex items-center gap-1.5 text-[#F6F1F8] hover:text-[#F3BF48]"
          >
            <Phone className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
            {SUPPORT_PHONE_DISPLAY}
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex items-center gap-1.5 text-[#F6F1F8] hover:text-[#F3BF48]"
          >
            <Mail className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>
    </section>
  );
}
