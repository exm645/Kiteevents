import type { PolicyDocument } from '../types';
import { BRAND_NAME, CEO_NAME, DEFAULT_CITY, FOUNDER_NAME, SITE_URL, SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from './domain';

export const POLICY_EFFECTIVE_DATE = '2026-12-27';
export const POLICY_DEFAULT_VERSION = '1.0';

export const LEGAL_POLICIES: PolicyDocument[] = [
  {
    slug: 'terms',
    title: 'Terms & Conditions of Use',
    shortTitle: 'Terms & Conditions',
    category: 'Core Legal',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Governs access to and use of the JASHNIKA EVENTS website, accounts, listings, and booking workflows in India.',
    statutoryReferences: ['Indian Contract Act, 1872', 'Information Technology Act, 2000', 'Consumer Protection Act, 2019'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Platform Operator & Scope',
        paragraphs: [
          `This website (${SITE_URL}) is operated by ${BRAND_NAME}, Jaipur, Rajasthan, India (Founder: ${FOUNDER_NAME}; CEO: ${CEO_NAME}). These Terms & Conditions apply to all visitors, customers, staff members, exhibitors, sponsors, and partners accessing or using the platform.`,
          'Draft Notice: These terms are structured starter drafts aligned with Indian central and Rajasthan operational practices. Formal review by qualified Indian legal counsel is required before activating live commercial ticket sales.',
        ],
      },
      {
        heading: '2. Eligibility & Account Responsibilities',
        paragraphs: [
          'Users creating accounts or booking passes must be legally competent to contract under the Indian Contract Act, 1872 (18 years or older, or accompanied/authorized by a parent or legal guardian where permitted by event rules).',
          'Authentication uses verified Google Sign-In via Firebase Authentication. You are responsible for safeguarding access to your Google account and reporting unauthorized activity promptly.',
        ],
      },
      {
        heading: '3. Accuracy, TBA Listings & Platform Rights',
        paragraphs: [
          'Provisional events marked "TBA" (such as upcoming festival announcements awaiting client confirmation) are informational previews and not binding offers of sale until confirmed dates, venue, pricing, capacity, and statutory permissions are published.',
          'We reserve the right to update event details, correct typographical errors, refuse fraudulent bookings, and suspend accounts violating these Terms or applicable law.',
        ],
      },
      {
        heading: '4. Governing Law, Statutory Rights & Jurisdiction',
        paragraphs: [
          `These Terms are governed by the laws of India. Nothing in these Terms or checkout consent waives or limits any non-waivable statutory consumer rights under the Consumer Protection Act, 2019 or other applicable Indian laws. Subject to mandatory consumer forum jurisdiction, disputes arising from platform use fall under the competent courts in ${DEFAULT_CITY}.`,
        ],
      },
    ],
  },
  {
    slug: 'booking-policy',
    title: 'Ticket Booking & Digital Pass Policy',
    shortTitle: 'Ticket Booking Policy',
    category: 'Booking & Refunds',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Covers booking steps, pricing transparency, platform fee & GST disclosure, preview mode honesty, and QR pass issuance.',
    statutoryReferences: ['Consumer Protection Act, 2019', 'Consumer Protection (E-Commerce) Rules, 2020', 'CGST/SGST Acts, 2017'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Transparent Pricing Breakdown',
        paragraphs: [
          'Before confirming any reservation, the checkout screen displays the exact INR unit price, pass quantity, subtotal, 4% service fee, 18% GST calculation (indicative pending CA tax classification confirmation), and final total payable.',
          'Preview Mode Disclosure: When no live payment gateway (such as Razorpay) is connected, bookings clearly indicate "Preview Mode — No Charge". No real money is deducted until live merchant credentials and server-side signature verification are enabled.',
        ],
      },
      {
        heading: '2. Booking Confirmation & Digital QR Passes',
        paragraphs: [
          'Each successful reservation generates a unique booking code (format JSK-XXXX-XXXX) and downloadable QR pass linked to the attendee account and event tier.',
          'Admission is subject to valid QR code verification at the venue entry gate. Duplicated, altered, or resold passes may be denied entry without liability.',
        ],
      },
      {
        heading: '3. Order Limits, Consolidated Consent & Statutory Rights',
        paragraphs: [
          'Per-order limits apply per ticket tier (maximum 10 passes per order unless configured lower by Admin/Organiser).',
          'Before completing any booking, customers must actively tick one consolidated mandatory consent checkbox acknowledging the Terms & Conditions, Booking and Cancellation Policy, Refund Policy, Privacy Policy, Event Rules, and other applicable policies, each linked directly from checkout without losing booking progress.',
          'Consent versions and UTC timestamps are recorded durably with the booking. Nothing in this consent waives any non-waivable statutory consumer rights available to customers under the Consumer Protection Act, 2019 or other applicable Indian laws.',
        ],
      },
    ],
  },
  {
    slug: 'refund-policy',
    title: 'Cancellation, Refund & Exchange Policy',
    shortTitle: 'Cancellation & Refund',
    category: 'Booking & Refunds',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Details attendee cancellation requests, Admin-initiated cancellations, postponement remedies, and refund timelines.',
    statutoryReferences: ['Consumer Protection Act, 2019', 'Consumer Protection (E-Commerce) Rules, 2020'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Customer-Initiated Cancellations',
        paragraphs: [
          'Confirmed upcoming bookings may be cancelled through the Customer Dashboard prior to check-in. Cancellation restores pass inventory atomically and logs a refund request for Admin review.',
          'Checked-in passes cannot be cancelled online. Live refund eligibility cut-offs (e.g., 48 hours vs 7 days before event start) must be finalized by legal counsel and per-event terms before live paid sales.',
        ],
      },
      {
        heading: '2. Organizer / Admin Cancellation or Postponement',
        paragraphs: [
          'If an event is cancelled by JASHNIKA EVENTS, affected confirmed attendees are entitled to a full refund of the ticket price (and any disclosed non-incurred fees as required under applicable Indian consumer law).',
          'If an event is postponed or rescheduled, valid passes automatically transfer to the revised date, or attendees may request a refund within the announced opt-out window.',
        ],
      },
      {
        heading: '3. Refund Processing Disclosure',
        paragraphs: [
          'When live payment capture is activated, approved refunds are initiated back to the original payment method (typical banking settlement: 5–7 business days). While operating in Preview Mode, refund statuses track reservation workflow records only and do not trigger bank transfers.',
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy & DPDP Notice',
    shortTitle: 'Privacy Notice',
    category: 'Privacy & Security',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Explains personal data collected, lawful purposes, storage safeguards, retention, and Data Principal rights under India’s DPDP Act, 2023.',
    statutoryReferences: ['Digital Personal Data Protection Act, 2023', 'IT (Reasonable Security Practices) Rules, 2011'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Personal Data We Collect',
        bullets: [
          'Account Data: Name, verified email address, Google profile photo URL, and optional phone number.',
          'Booking & Consent Data: Pass tier, quantity, booking code, event details, INR price breakdown, and versioned policy consent records.',
          'Support & Enquiry Data: Name, email, phone/WhatsApp number, event type, and message submitted through Query or Partner forms.',
        ],
        paragraphs: [
          'We do NOT collect or store card numbers, CVVs, UPI PINs, or Google account passwords on this platform.',
        ],
      },
      {
        heading: '2. Purpose & Storage',
        paragraphs: [
          'Data is processed strictly to authenticate accounts, issue and verify digital passes, answer customer/partner enquiries, maintain immutable compliance/consent audit logs, and meet Indian statutory record-keeping obligations.',
          'Data is hosted on Google Cloud / Firebase infrastructure (Firestore database region: asia-east1) protected by role-based Firestore Security Rules.',
        ],
      },
      {
        heading: '3. Your Rights Under DPDP Act, 2023',
        paragraphs: [
          'You may access your profile and booking records, update your display name, withdraw optional marketing consent, or submit a data correction, export, or account closure request directly from your Customer Dashboard.',
          `Note: Statutory audit, booking, and tax records may be retained for periods mandated by Indian law even after account closure requests. Contact our Grievance/Privacy desk at ${SUPPORT_EMAIL} (${SUPPORT_PHONE_DISPLAY}).`,
        ],
      },
    ],
  },
  {
    slug: 'event-rules',
    title: 'Event Rules, Entry & Safety Guidelines',
    shortTitle: 'Event Rules & Safety',
    category: 'Event & Safety',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Venue conduct, prohibited items, kite-flying safety norms, age guidelines, and emergency authority compliance.',
    statutoryReferences: ['Rajasthan Noise & Public Safety Rules', 'Jaipur Municipal & Local Police Conditions'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Entry, Security & Prohibited Items',
        bullets: [
          'Carry a valid digital QR pass (printed or on phone) plus government-issued photo ID when requested.',
          'Sharp weapons, illegal substances, unauthorized drones, glass bottles, flammable items, and outside alcohol are strictly prohibited.',
          'Security screening and bag checks may be conducted at entry gates.',
        ],
        paragraphs: [
          'Management reserves the right to deny entry or escort out any attendee engaging in harassment, unsafe conduct, intoxication, or disruption without refund.',
        ],
      },
      {
        heading: '2. Kite Festival Safety (When Applicable)',
        paragraphs: [
          'Only permitted cotton/safe flying strings are allowed. Plastic, glass-coated, metallic, or banned Chinese manjha is strictly prohibited in Rajasthan and at all JASHNIKA EVENTS venues.',
          'Children must remain supervised by a parent or guardian inside designated family zones.',
        ],
      },
      {
        heading: '3. Emergency & Authority Compliance',
        paragraphs: [
          'Attendees must follow safety instructions issued by event staff, first-aid personnel, fire officials, and local police authorities.',
        ],
      },
    ],
  },
  {
    slug: 'cookie-policy',
    title: 'Cookie & Local Storage Policy',
    shortTitle: 'Cookie Policy',
    category: 'Privacy & Security',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Discloses browser storage used for authentication sessions, fast catalog caching, and PWA offline support.',
    statutoryReferences: ['IT Act, 2000', 'DPDP Act, 2023'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. What This App Stores Locally',
        bullets: [
          'Authentication tokens/session state managed securely by Firebase Authentication.',
          'Temporary public event catalog cache (localStorage) for faster page loads (auto-expires after 24 hours).',
          'Progressive Web App (PWA) service worker cache for static assets.',
        ],
        paragraphs: [
          'This platform does not deploy third-party advertising trackers or sell behavioral profiles.',
        ],
      },
      {
        heading: '2. Managing Browser Storage',
        paragraphs: [
          'You can clear cookies and local storage anytime via browser settings. Clearing storage may sign you out or require reloading event data.',
        ],
      },
    ],
  },
  {
    slug: 'data-retention',
    title: 'Data Retention & Deletion Policy',
    shortTitle: 'Data Retention',
    category: 'Privacy & Security',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Defines retention windows for customer accounts, bookings, immutable consent logs, audit trails, and enquiries.',
    statutoryReferences: ['DPDP Act, 2023', 'Companies / Income Tax & GST Record Retention Norms'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Retention Principles',
        paragraphs: [
          'Personal data is retained only as long as necessary to deliver requested event services, respond to enquiries, resolve disputes, prevent fraud, or satisfy statutory Indian tax/audit mandates.',
        ],
      },
      {
        heading: '2. Immutable Compliance Records',
        paragraphs: [
          'Booking financial ledgers, versioned consent acceptances, and Admin audit logs are write-protected in Firestore to prevent tampering and preserve evidentiary integrity during disputes or regulatory inspections.',
          'Account closure requests initiate manual Admin review to deactivate access and anonymize/delete non-statutory personal fields while keeping legally required financial records intact.',
        ],
      },
    ],
  },
  {
    slug: 'grievance-redressal',
    title: 'Grievance Redressal Policy',
    shortTitle: 'Grievance Redressal',
    category: 'Core Legal',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Provides structured complaint escalation channels, reference tracking (QRY-XXXXXX), and statutory response commitments.',
    statutoryReferences: ['Consumer Protection (E-Commerce) Rules, 2020', 'IT (Intermediary Guidelines) Rules, 2021', 'DPDP Act, 2023'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Grievance Officer Contact Details',
        paragraphs: [
          `Grievance / Nodal Desk: ${BRAND_NAME} (${FOUNDER_NAME} / ${CEO_NAME})`,
          `Email: ${SUPPORT_EMAIL} · Phone/WhatsApp: ${SUPPORT_PHONE_DISPLAY} · Location: ${DEFAULT_CITY}.`,
          'Note: Before high-volume commercial ticketing launches, appoint and publish a formally designated Grievance Officer name and street address as required by applicable Indian rules.',
        ],
      },
      {
        heading: '2. How Complaints Are Tracked',
        paragraphs: [
          'Every logged-in support query receives a unique tracking reference (QRY-XXXXXX), workflow status (open, in_progress, awaiting_customer, resolved, closed), and threaded reply history inside the Customer Dashboard.',
          'Target acknowledgement: within 48 hours of receipt. Target resolution: within 30 days (subject to complexity and third-party banking/venue dependencies).',
        ],
      },
    ],
  },
  {
    slug: 'liability-disclaimer',
    title: 'Disclaimer & Limitation of Liability',
    shortTitle: 'Liability Disclaimer',
    category: 'Core Legal',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Outlines warranty disclaimers, third-party vendor boundaries, and lawful liability caps subject to Indian consumer law.',
    statutoryReferences: ['Indian Contract Act, 1872', 'Consumer Protection Act, 2019'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Platform & Event Boundaries',
        paragraphs: [
          'While reasonable care is taken to keep listings accurate and services available, the platform is provided on an "as available" basis during preview and pre-launch phases.',
          'Nothing in these terms limits liability for death, personal injury caused by proven negligence, fraud, or statutory consumer rights that cannot lawfully be waived in India.',
        ],
      },
      {
        heading: '2. Indirect Loss Cap',
        paragraphs: [
          'Subject to mandatory law, JASHNIKA EVENTS is not liable for indirect or consequential losses (such as independent travel or hotel bookings made before official event confirmation). Where direct liability applies to a paid ticket transaction, recovery is generally capped at the booking value paid to JASHNIKA EVENTS.',
        ],
      },
    ],
  },
  {
    slug: 'force-majeure',
    title: 'Force Majeure & Weather Disruption Policy',
    shortTitle: 'Force Majeure',
    category: 'Event & Safety',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Addresses events impacted by extreme weather, government orders, public emergencies, or unforeseen safety hazards.',
    statutoryReferences: ['Indian Contract Act, 1872 (Section 56)', 'Local Disaster Management Directives'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Covered Circumstances',
        paragraphs: [
          'Events may be modified, paused, postponed, or cancelled due to circumstances beyond reasonable control including severe weather, heavy rain or wind hazards (particularly affecting outdoor kite festivals), power failures, public health directives, strikes, riots, curfews, or municipal/police orders.',
        ],
      },
      {
        heading: '2. Attendee Options & Notices',
        paragraphs: [
          'Official updates are posted on the event listing and Admin announcement banner. Where postponed, existing passes remain valid for the new date; where permanently cancelled, refund handling follows the Cancellation & Refund Policy.',
        ],
      },
    ],
  },
  {
    slug: 'anti-fraud',
    title: 'Acceptable Use & Anti-Fraud Policy',
    shortTitle: 'Acceptable Use',
    category: 'Privacy & Security',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Prohibits ticket scalping, forged QR passes, automated scraping, spam submissions, and unauthorized access attempts.',
    statutoryReferences: ['Information Technology Act, 2000 (Sections 43, 66, 66C, 66D)'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Prohibited Conduct',
        bullets: [
          'Reselling, counterfeiting, or sharing QR pass codes for unauthorized duplication.',
          'Attempting to bypass Firestore Security Rules, manipulate prices/quantities, or access other users’ private bookings or staff consoles.',
          'Submitting spam, defamatory, malicious, or fraudulent enquiry/partner forms.',
        ],
        paragraphs: [
          'Suspected violations may result in immediate booking cancellation, account deactivation, denial of venue entry, and reporting to cybercrime/law-enforcement authorities where warranted.',
        ],
      },
    ],
  },
  {
    slug: 'media-consent',
    title: 'Photography, Video & Media Policy',
    shortTitle: 'Media & Photography',
    category: 'Event & Safety',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Covers event photography/videography, crowd shots, promotional use, and opt-out requests for identifiable close-ups.',
    statutoryReferences: ['Indian Copyright Act, 1957', 'DPDP Act, 2023'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Official Event Documentation',
        paragraphs: [
          'Public festivals and curated celebrations may be photographed or filmed by authorized JASHNIKA EVENTS media crews for event highlights, archival documentation, and future promotional material.',
          'Personal non-commercial phone photography is generally welcome unless restricted by artist or venue rules. Commercial filming requires prior written Admin approval.',
        ],
      },
      {
        heading: '2. Privacy & Takedown Requests',
        paragraphs: [
          `If you appear prominently in a published photo or clip and wish to request removal, email ${SUPPORT_EMAIL} with the link/description. Requests are reviewed promptly in good faith.`,
        ],
      },
    ],
  },
  {
    slug: 'intellectual-property',
    title: 'Intellectual Property & Brand Usage Policy',
    shortTitle: 'IP & Brand Policy',
    category: 'Core Legal',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Protects the JASHNIKA EVENTS name, finalized logo, event artwork, digital ticket layout, and website content.',
    statutoryReferences: ['Trade Marks Act, 1999', 'Copyright Act, 1957'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Ownership of Brand Assets',
        paragraphs: [
          `The ${BRAND_NAME} name, finalized emblem/logo, color system, curated copy, event posters, digital pass designs, and software code are owned by or licensed to ${BRAND_NAME}.`,
          'No visitor, vendor, sponsor, or third party may reproduce, modify, or use the finalized logo or brand identity to imply official endorsement without written permission from Admin.',
        ],
      },
    ],
  },
  {
    slug: 'partners-vendors',
    title: 'Sponsor, Exhibitor & Vendor Terms',
    shortTitle: 'Partners & Vendors',
    category: 'Partners & Operations',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Framework for food stalls, sponsors, artists, corporate partners, and media collaborations submitted via Partners page.',
    statutoryReferences: ['Indian Contract Act, 1872', 'FSSAI Guidelines (for Food Stalls)', 'Rajasthan Fire & Venue Norms'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Enquiry vs Confirmed Agreement',
        paragraphs: [
          'Submitting an enquiry on the Partners page does not guarantee stall allocation, sponsorship exclusivity, or artist booking. Confirmed participation requires written Admin approval, fee settlement, and signed event-specific agreements.',
        ],
      },
      {
        heading: '2. Statutory Vendor Compliance',
        paragraphs: [
          'Food and beverage exhibitors must comply with applicable FSSAI hygiene/registration requirements, gas/fire safety checks, waste disposal norms, and Jaipur venue rules. Exhibitors remain solely liable for products and services sold at their stalls.',
        ],
      },
    ],
  },
  {
    slug: 'admin-authority',
    title: 'Admin & Event Organiser Rights Policy',
    shortTitle: 'Admin Event Rights',
    category: 'Partners & Operations',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Documents unified Admin authority over events, pricing, staff permissions, customer status, policy updates, and content.',
    statutoryReferences: ['Indian Contract Act, 1872', 'Consumer Protection Act, 2019'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Unified Admin Governance',
        paragraphs: [
          'JASHNIKA EVENTS operates under a single unified Admin role that encompasses all Organiser responsibilities—there is no separate Organiser login or duplicate panel.',
          'Admin may create, edit, publish, unpublish, postpone, reschedule, cancel, or archive events; manage ticket tiers and inventory; grant or revoke granular Staff permissions; manage customer accounts and queries; update site content; and publish versioned legal policy updates.',
        ],
      },
      {
        heading: '2. Auditability & Honest Limits',
        paragraphs: [
          'Administrative changes to events, staff permissions, policies, refunds, and site content are recorded in immutable Audit Logs. Backend-enforced custom Firebase Auth claims restrict Admin privileges to verified owner/admin accounts.',
        ],
      },
    ],
  },
  {
    slug: 'accessibility-conduct',
    title: 'Accessibility, Age & Code of Conduct',
    shortTitle: 'Accessibility & Conduct',
    category: 'Event & Safety',
    version: POLICY_DEFAULT_VERSION,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summary: 'Promotes inclusive, safe, and respectful event experiences for families, seniors, youth, and guests with accessibility needs.',
    statutoryReferences: ['Rights of Persons with Disabilities Act, 2016', 'Indian Penal Code / Bharatiya Nyaya Sanhita'],
    isDraftPendingLegalReview: true,
    sections: [
      {
        heading: '1. Zero-Tolerance Harassment Policy',
        paragraphs: [
          'JASHNIKA EVENTS maintains a welcoming environment free from harassment, discrimination, bullying, or unsafe conduct based on gender, religion, caste, community, disability, age, or background.',
        ],
      },
      {
        heading: '2. Accessibility & Assistance',
        paragraphs: [
          `Specific accessibility accommodations (wheelchair ramps, accessible washrooms, seating zones, or sensory-friendly breaks) depend on each finalized venue. Guests needing assistance are encouraged to contact ${SUPPORT_EMAIL} or ${SUPPORT_PHONE_DISPLAY} before booking.`,
        ],
      },
    ],
  },
];

export const LEGAL_POLICY_BY_SLUG: Record<string, PolicyDocument> = Object.fromEntries(
  LEGAL_POLICIES.map((p) => [p.slug, p])
);

export const MANDATORY_CHECKOUT_POLICIES = [
  { key: 'termsAccepted' as const, slug: 'terms', label: 'Terms & Conditions of Use' },
  { key: 'bookingPolicyAccepted' as const, slug: 'booking-policy', label: 'Ticket Booking & Digital Pass Policy' },
  { key: 'refundPolicyAccepted' as const, slug: 'refund-policy', label: 'Cancellation, Refund & Exchange Policy' },
  { key: 'privacyNoticeAccepted' as const, slug: 'privacy', label: 'Privacy Policy & DPDP Notice' },
  { key: 'eventRulesAccepted' as const, slug: 'event-rules', label: 'Event Rules, Entry & Safety Guidelines' },
] as const;

export const POLICY_CATEGORIES: PolicyDocument['category'][] = [
  'Core Legal',
  'Booking & Refunds',
  'Privacy & Security',
  'Event & Safety',
  'Partners & Operations',
];

export function mergePolicyWithOverride(
  base: PolicyDocument,
  override?: Partial<PolicyDocument> | null
): PolicyDocument {
  if (!override) return base;
  return {
    ...base,
    title: override.title || base.title,
    shortTitle: override.shortTitle || base.shortTitle,
    version: override.version || base.version,
    effectiveDate: override.effectiveDate || base.effectiveDate,
    summary: override.summary || base.summary,
    sections: Array.isArray(override.sections) && override.sections.length > 0 ? override.sections : base.sections,
    isDraftPendingLegalReview:
      typeof override.isDraftPendingLegalReview === 'boolean'
        ? override.isDraftPendingLegalReview
        : base.isDraftPendingLegalReview,
    updatedBy: override.updatedBy,
    updatedAt: override.updatedAt,
  };
}
