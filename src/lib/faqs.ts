import type { PolicyDocument, PolicySection } from '../types';
import { BRAND_NAME, DEFAULT_CITY, SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from './domain';
import { sanitizeText } from './security';

export type FaqCategory =
  | 'Booking & Passes'
  | 'QR Entry & Check-In'
  | 'Postpone & Reschedule'
  | 'Refunds & Cancellation'
  | 'Payments & Pricing'
  | 'Events & Hosting'
  | 'Account & Privacy';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  'Booking & Passes',
  'QR Entry & Check-In',
  'Postpone & Reschedule',
  'Refunds & Cancellation',
  'Payments & Pricing',
  'Events & Hosting',
  'Account & Privacy',
];

/** Firestore slug in `/policies/{slug}` — works with live deployed rules out of the box. */
export const CUSTOM_FAQ_DOC_SLUG = 'faqs';

export const DEFAULT_FAQS: FaqItem[] = [
  // Booking & Passes
  {
    id: 'book-how',
    category: 'Booking & Passes',
    question: 'How do I book event passes on JASHNIKA EVENTS?',
    answer:
      'Open any published event, choose your preferred pass tier and quantity (up to 10 passes per order depending on tier limits), sign in with Google, review the full pricing breakdown, tick the single policy consent checkbox, and confirm. You are redirected straight to My Passes where your downloadable PDF QR pass is ready.',
  },
  {
    id: 'book-no-login',
    category: 'Booking & Passes',
    question: 'Do I need to log in just to see events and ticket prices?',
    answer:
      'No. Event details, dates, venues, FAQs, and full ticket prices are always public without login. Sign-in is only required when you reserve passes, view your personal "My Passes" wallet, or manage an active booking.',
  },
  {
    id: 'book-tba',
    category: 'Booking & Passes',
    question: 'What does "TBA" mean on an event listing?',
    answer:
      'TBA means "To Be Announced". The event date, venue, capacity, or pricing is still awaiting final confirmation. We never charge or issue paid passes for TBA listings—join the waitlist or send an enquiry to get notified first.',
  },
  {
    id: 'book-group',
    category: 'Booking & Passes',
    question: 'Can I book passes for friends, couples, or a family group in one order?',
    answer:
      'Yes! Select up to the tier’s per-order limit (up to 10 passes). Your downloadable PDF generates a separate page and unique QR pass ID (P01, P02, P03…) for every single guest so friends can even arrive at different times.',
  },
  // QR Entry & Check-In
  {
    id: 'qr-how',
    category: 'QR Entry & Check-In',
    question: 'How does QR pass scanning work at the venue gate?',
    answer:
      'Show your digital pass on your phone screen (from My Passes) or bring a printed PDF copy along with a valid photo ID. Authorized staff verify your QR code live at the gate—either by camera scan, image upload, or manual pass code lookup.',
  },
  {
    id: 'qr-screenshot',
    category: 'QR Entry & Check-In',
    question: 'Can the same QR pass be used twice or shared with someone else?',
    answer:
      'No. Each pass slot (e.g. JSK-XXXX-XXXX-P01) can only be checked in once against our live server records. Once scanned, duplicate attempts are immediately flagged as "Already Checked In" and denied entry.',
  },
  {
    id: 'qr-pdf',
    category: 'QR Entry & Check-In',
    question: 'What if I have weak mobile network at the venue entrance?',
    answer:
      'Download your printable PDF pass from My Passes before leaving home so the high-contrast QR code is saved offline on your device. Staff can also verify your booking code manually if needed.',
  },
  // Postpone & Reschedule
  {
    id: 'reschedule-postponed',
    category: 'Postpone & Reschedule',
    question: 'What happens to my pass if an event is postponed or rescheduled?',
    answer:
      'Whenever an event is postponed or rescheduled, Admin posts an official public note directly on the event page, inside My Passes, and on your booking status. Your confirmed pass remains valid for the new date automatically—or you can request a refund per the announced opt-out policy.',
  },
  {
    id: 'reschedule-time-venue',
    category: 'Postpone & Reschedule',
    question: 'Where will I see updated venue, gate timing, or reschedule notes?',
    answer:
      'Every update note added by the Admin team appears in three places: the top alert banner on the event page, your booking card inside My Passes, and inside the Digital Pass view.',
  },
  {
    id: 'reschedule-guest-change',
    category: 'Postpone & Reschedule',
    question: 'Can I transfer or reschedule my pass to another date or guest?',
    answer:
      'Pass transfers or date changes depend on the specific event rules and capacity. Raise a support query inside My Passes with your booking code (JSK-XXXX-XXXX) and our desk will guide you quickly.',
  },
  // Refunds & Cancellation
  {
    id: 'refund-how',
    category: 'Refunds & Cancellation',
    question: 'How do I cancel my pass and request a refund?',
    answer:
      'Log in, open My Passes, find your confirmed booking, and click "Cancel & Refund". Your seats are released back to inventory immediately and a refund request is logged for our team. Note: passes that have already been checked in cannot be cancelled online.',
  },
  {
    id: 'refund-timeline',
    category: 'Refunds & Cancellation',
    question: 'How long does a payment refund take after approval?',
    answer:
      'When live payment capture (Razorpay/UPI/cards) is enabled, approved refunds are initiated back to your original payment method and typically settle within 5–7 business days depending on your bank. Any specific refund reference or note added by Admin appears directly on your booking card in My Passes.',
  },
  {
    id: 'refund-event-cancelled',
    category: 'Refunds & Cancellation',
    question: 'What if JASHNIKA EVENTS cancels an event?',
    answer:
      'If an event is cancelled by the organizer (including weather/force majeure), bookings close immediately, an official cancellation note is displayed on both the event page and your pass, and confirmed ticket holders are entitled to a full refund per our Refund Policy.',
  },
  {
    id: 'refund-preview',
    category: 'Refunds & Cancellation',
    question: 'I cancelled a "Preview Mode" booking—will money be refunded to my bank?',
    answer:
      'No money was charged during Preview Mode! Preview bookings track the complete workflow (confirmation, QR pass, cancellation, and refund status notes) safely without charging any card or UPI account.',
  },
  // Payments & Pricing
  {
    id: 'pay-breakdown',
    category: 'Payments & Pricing',
    question: 'Are there any hidden charges beyond the pass price?',
    answer:
      'Zero hidden fees. Before you confirm, checkout clearly displays the exact INR unit price, quantity, subtotal, 4% box-office/service fee, 18% GST calculation (indicative pending final CA tax classification), and total payable.',
  },
  {
    id: 'pay-modes',
    category: 'Payments & Pricing',
    question: 'Why does checkout say "Preview Mode — No Charge"?',
    answer:
      'We keep Preview Mode active honestly until live payment gateway credentials and server-side webhook verification are connected. Your booking, QR pass, and consent log are still saved securely so you can test the full experience risk-free.',
  },
  {
    id: 'pay-receipt',
    category: 'Payments & Pricing',
    question: 'Where can I check my payment status and refund notes after purchase?',
    answer:
      'After login, open My Passes and use the "Payment History", "Refund Requests", or "Refund History" filters to see exact amounts, status badges, booking IDs, and any payment/refund notes added by our team.',
  },
  // Events & Hosting
  {
    id: 'event-types',
    category: 'Events & Hosting',
    question: 'What types of events does JASHNIKA EVENTS organize?',
    answer:
      `We curate public festivals (like Kite Festival 2027), royal heritage weddings, sangeet/mehndi/haldi functions, milestone birthdays, anniversaries, seasonal/New Year galas, friends & rooftop DJ parties, college/corporate farewells, concerts, workshops, and fully custom celebrations across ${DEFAULT_CITY} and beyond.`,
  },
  {
    id: 'event-custom',
    category: 'Events & Hosting',
    question: 'Can I request a custom event, wedding, or private party booking?',
    answer:
      'Absolutely. Scroll to the Enquiry section on the home page (or visit Partners for sponsorships, stalls & artists), share your date, guest count, and event type, and our desk will respond with a tailored plan.',
  },
  // Account & Privacy
  {
    id: 'acct-login',
    category: 'Account & Privacy',
    question: 'Why is login done with Google Sign-In instead of a password?',
    answer:
      `Google Sign-In keeps your account faster and safer—${BRAND_NAME} never stores, sees, or risks leaking passwords. Just tap "Continue with Google" to access My Passes instantly.`,
  },
  {
    id: 'acct-privacy',
    category: 'Account & Privacy',
    question: 'How is my personal data protected and can I request deletion?',
    answer:
      'We follow India’s Digital Personal Data Protection (DPDP) Act, 2023 guidelines. You can update your profile or submit a data export, correction, or account closure request directly from My Passes → Profile & Account Rights. Statutory financial/audit records remain protected as required by law.',
  },
  {
    id: 'acct-contact',
    category: 'Account & Privacy',
    question: 'My question is not listed here—how can I contact support?',
    answer:
      `Submit a tracked support ticket (QRY-XXXXXX) inside My Passes → Support Queries or the Contact form on the home page. You can also reach our desk at ${SUPPORT_EMAIL} or ${SUPPORT_PHONE_DISPLAY}.`,
  },
];

/**
 * Converts a Firestore `/policies/faqs` override document into a clean FAQ list.
 * Each policy section stores a category as `heading` and Q&A pairs as `paragraphs` (`Q: ... | A: ...`) or `bullets`.
 */
export function parseFaqsFromPolicyDoc(docData?: Partial<PolicyDocument> | null): FaqItem[] {
  if (!docData || !Array.isArray(docData.sections) || docData.sections.length === 0) {
    return DEFAULT_FAQS;
  }
  const parsed: FaqItem[] = [];
  let idx = 0;

  for (const section of docData.sections) {
    const rawCat = sanitizeText(section.heading, 60);
    const category: FaqCategory = FAQ_CATEGORIES.includes(rawCat as FaqCategory)
      ? (rawCat as FaqCategory)
      : 'Booking & Passes';

    const entries = [
      ...(Array.isArray(section.paragraphs) ? section.paragraphs : []),
      ...(Array.isArray(section.bullets) ? section.bullets : []),
    ];

    for (const line of entries) {
      const cleaned = sanitizeText(line, 900, true);
      if (!cleaned) continue;
      const sepIdx = cleaned.indexOf('||');
      if (sepIdx > 0) {
        const q = sanitizeText(cleaned.slice(0, sepIdx).replace(/^Q:\s*/i, ''), 200);
        const a = sanitizeText(cleaned.slice(sepIdx + 2).replace(/^A:\s*/i, ''), 650);
        if (q && a) {
          idx += 1;
          parsed.push({ id: `faq-${idx}`, category, question: q, answer: a });
        }
      }
    }
  }

  return parsed.length > 0 ? parsed : DEFAULT_FAQS;
}

/**
 * Serializes FAQs into PolicySection[] so they store cleanly under `/policies/faqs`
 * and pass live Firestore `isValidPolicy` rules without requiring a rules redeploy.
 */
export function serializeFaqsToPolicySections(items: FaqItem[]): PolicySection[] {
  const byCategory = new Map<FaqCategory, string[]>();
  for (const item of items) {
    const q = sanitizeText(item.question, 200);
    const a = sanitizeText(item.answer, 600);
    if (q.length < 3 || a.length < 3) continue;
    const cat: FaqCategory = FAQ_CATEGORIES.includes(item.category) ? item.category : 'Booking & Passes';
    const list = byCategory.get(cat) ?? [];
    if (list.length < 20) {
      list.push(`Q: ${q} || A: ${a}`);
      byCategory.set(cat, list);
    }
  }

  const sections: PolicySection[] = [];
  for (const [heading, paragraphs] of byCategory.entries()) {
    sections.push({ heading, paragraphs });
  }
  if (sections.length === 0) {
    return [
      {
        heading: 'Booking & Passes',
        paragraphs: [`Q: Need help? || A: Contact ${SUPPORT_EMAIL} or ${SUPPORT_PHONE_DISPLAY}.`],
      },
    ];
  }
  return sections.slice(0, 20);
}
