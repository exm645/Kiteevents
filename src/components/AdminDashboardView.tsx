import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  Download,
  Edit3,
  FileText,
  Globe,
  HelpCircle,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Undo2,
  UserCog,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BRAND_TAGLINE,
  DEFAULT_CITY,
  FOUNDERS_NAMES,
  STAFF_PERMISSION_META,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  buildGuestCsv,
  computeFinancialSummary,
  formatEventDisplayDate,
  formatINR,
  formatTimestampIST,
  normalizeCheckedInSlots,
} from '../lib/domain';
import {
  CUSTOM_FAQ_DOC_SLUG,
  DEFAULT_FAQS,
  FAQ_CATEGORIES,
  parseFaqsFromPolicyDoc,
  serializeFaqsToPolicySections,
  type FaqCategory,
  type FaqItem,
} from '../lib/faqs';
import { LEGAL_POLICIES, mergePolicyWithOverride } from '../lib/legalPolicies';
import {
  addQueryMessage,
  assignQueryToStaff,
  bulkDeleteCancelledBookings,
  deleteStaffRecord,
  disableAndRevokeUserAccount,
  fetchAllAccountRequests,
  fetchAllConsents,
  fetchAllStaff,
  fetchAllUsers,
  fetchAuditLogs,
  fetchEventTiers,
  fetchPoliciesOverrides,
  fetchPolicyVersions,
  fetchQueryMessages,
  fetchSiteConfig,
  savePolicyWithVersion,
  saveSiteConfig,
  toggleQueryEscalation,
  updateAccountRequestStatus,
  updateBookingNote,
  updateQueryStatus,
  updateUserAccountStatus,
  upsertStaffRecord,
  writeAuditLog,
} from '../lib/firestoreService';
import { parseFriendlyError } from '../lib/firestoreError';
import { useToast } from '../contexts/ToastContext';
import { EventEditorModal } from './EventEditorModal';
import { QrScannerModal } from './QrScannerModal';
import type {
  AccountRequestRecord,
  AuditLogRecord,
  BookingRecord,
  ConsentRecord,
  EventDraftInput,
  EventRecord,
  EventStatus,
  PolicyDocument,
  PolicyVersionRecord,
  QueryMessageRecord,
  QueryRecord,
  QueryStatus,
  SiteConfigRecord,
  StaffPermission,
  StaffRecord,
  TicketTier,
  UserProfileRecord,
} from '../types';

type AdminTab =
  | 'overview'
  | 'events'
  | 'bookings'
  | 'customers'
  | 'staff'
  | 'queries'
  | 'faqs'
  | 'policies'
  | 'content'
  | 'audit'
  | 'reports';

interface AdminDashboardViewProps {
  user: User;
  events: EventRecord[];
  bookings: BookingRecord[];
  queries: QueryRecord[];
  loading: boolean;
  programAlreadySeeded: boolean;
  seeding: boolean;
  openScannerOnLoad?: boolean;
  onScannerOpened?: () => void;
  onRefresh: () => Promise<void>;
  onSeedSampleProgram: () => Promise<void>;
  onSaveEvent: (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => Promise<void>;
  onUpdateEventStatus: (event: EventRecord, status: EventStatus, statusNote?: string) => Promise<void>;
  onDuplicateEvent: (event: EventRecord) => Promise<void>;
  onDeleteEvent: (event: EventRecord) => Promise<void>;
  onCheckIn: (bookingId: string) => Promise<void>;
  onCheckInSlot?: (bookingId: string, slot: string) => Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }>;
  onUndoCheckIn: (bookingId: string) => Promise<void>;
  onUndoCheckInSlot?: (bookingId: string, slot: string) => Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }>;
  onCancelRefundBooking: (booking: BookingRecord, refundNote?: string) => Promise<void>;
  onIssueRefund: (booking: BookingRecord, refundNote?: string) => Promise<void>;
  onDeleteBooking: (booking: BookingRecord) => Promise<void>;
  onLookupBookingByCode: (code: string, eventId?: string) => Promise<BookingRecord | null>;
  onDeleteQuery: (queryId: string) => Promise<void>;
  onSiteConfigSaved: (config: SiteConfigRecord) => void;
  onPoliciesSaved: (overrides: Record<string, Partial<PolicyDocument>>) => void;
}

const DEFAULT_SITE_CONFIG: SiteConfigRecord = {
  brandTagline: BRAND_TAGLINE,
  heroEyebrow: 'JAIPUR · FLAGSHIP EXPERIENCES',
  heroHeadline: 'Experiences Worth Celebrating',
  heroDescription:
    'Curated kite festivals, heritage weddings, milestone birthdays, farewell nights, and live rooftop gatherings across Jaipur.',
  supportEmail: SUPPORT_EMAIL,
  supportPhoneDisplay: SUPPORT_PHONE_DISPLAY,
  officeAddress: DEFAULT_CITY,
  announcementBanner: '',
};

const TABS: { id: AdminTab; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'bookings', label: 'Bookings & Refunds', icon: Ticket },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'staff', label: 'Staff Permissions', icon: UserCog },
  { id: 'queries', label: 'Queries', icon: MessageSquare },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
  { id: 'content', label: 'Site Content', icon: Globe },
  { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export function AdminDashboardView({
  user,
  events,
  bookings,
  queries,
  loading,
  programAlreadySeeded,
  seeding,
  openScannerOnLoad,
  onScannerOpened,
  onRefresh,
  onSeedSampleProgram,
  onSaveEvent,
  onUpdateEventStatus,
  onDuplicateEvent,
  onDeleteEvent,
  onCheckIn,
  onCheckInSlot,
  onUndoCheckIn,
  onUndoCheckInSlot,
  onCancelRefundBooking,
  onIssueRefund,
  onDeleteBooking,
  onLookupBookingByCode,
  onDeleteQuery,
  onSiteConfigSaved,
  onPoliciesSaved,
}: AdminDashboardViewProps) {
  const { notify } = useToast();
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [editingTiers, setEditingTiers] = useState<TicketTier[]>([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'all' | BookingRecord['status']>('all');

  // Guided Event Postpone / Cancel / Archive Note Modal
  const [statusModal, setStatusModal] = useState<{
    event: EventRecord;
    status: EventStatus;
    note: string;
  } | null>(null);

  // Guided Booking Refund / Reschedule Note Modal
  const [bookingNoteModal, setBookingNoteModal] = useState<{
    booking: BookingRecord;
    mode: 'cancel_refund' | 'mark_refunded' | 'edit_note';
    note: string;
  } | null>(null);
  const [savingBookingNote, setSavingBookingNote] = useState(false);

  // Global FAQs Editor (saved live to /policies/faqs)
  const [faqItems, setFaqItems] = useState<FaqItem[]>(DEFAULT_FAQS);
  const [newFaqCategory, setNewFaqCategory] = useState<FaqCategory>('Booking & Passes');
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');
  const [savingFaqs, setSavingFaqs] = useState(false);

  // Admin-exclusive collections
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [accountRequests, setAccountRequests] = useState<AccountRequestRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [policyOverrides, setPolicyOverrides] = useState<Record<string, Partial<PolicyDocument>>>({});
  const [policyVersions, setPolicyVersions] = useState<PolicyVersionRecord[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfigRecord>(DEFAULT_SITE_CONFIG);
  const [savingConfig, setSavingConfig] = useState(false);

  // Staff form
  const [staffUid, setStaffUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffTitle, setStaffTitle] = useState('Event Operations');
  const [staffActive, setStaffActive] = useState(true);
  const [staffPerms, setStaffPerms] = useState<StaffPermission[]>(['events.view', 'bookings.view', 'checkin.manage']);
  const [savingStaff, setSavingStaff] = useState(false);

  // Policy editor
  const [selectedPolicySlug, setSelectedPolicySlug] = useState('terms');
  const [policyVersionInput, setPolicyVersionInput] = useState('1.1');
  const [policyEffectiveInput, setPolicyEffectiveInput] = useState('2026-12-27');
  const [policySummaryInput, setPolicySummaryInput] = useState('');
  const [policyBodyInput, setPolicyBodyInput] = useState('');
  const [policyDraftFlag, setPolicyDraftFlag] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Query threads
  const [expandedQueryId, setExpandedQueryId] = useState<string | null>(null);
  const [queryMessages, setQueryMessages] = useState<Record<string, QueryMessageRecord[]>>({});
  const [queryReplyDrafts, setQueryReplyDrafts] = useState<Record<string, string>>({});
  const [queryNextStatus, setQueryNextStatus] = useState<QueryStatus>('resolved');

  // Safe Delete Customer modal & busy guards
  const [deleteTargetUser, setDeleteTargetUser] = useState<UserProfileRecord | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingUser, setDeletingUser] = useState(false);
  const [busyActionKey, setBusyActionKey] = useState<string | null>(null);

  useEffect(() => {
    if (openScannerOnLoad) {
      setScannerOpen(true);
      onScannerOpened?.();
    }
  }, [openScannerOnLoad, onScannerOpened]);

  const loadAdminModules = useCallback(async () => {
    const [usrList, reqList, stfList, cnsList, logList, polOv, polVer, cfg] = await Promise.all([
      fetchAllUsers().catch(() => []),
      fetchAllAccountRequests().catch(() => []),
      fetchAllStaff().catch(() => []),
      fetchAllConsents().catch(() => []),
      fetchAuditLogs().catch(() => []),
      fetchPoliciesOverrides().catch(() => ({} as Record<string, Partial<PolicyDocument>>)),
      fetchPolicyVersions().catch(() => []),
      fetchSiteConfig().catch(() => null),
    ]);
    setUsers(usrList);
    setAccountRequests(reqList);
    setStaffList(stfList);
    setConsents(cnsList);
    setAuditLogs(logList);
    setPolicyOverrides(polOv);
    setPolicyVersions(polVer);
    setFaqItems(parseFaqsFromPolicyDoc(polOv[CUSTOM_FAQ_DOC_SLUG]));
    if (cfg) setSiteConfig({ ...DEFAULT_SITE_CONFIG, ...cfg });
  }, []);

  useEffect(() => {
    void loadAdminModules();
  }, [loadAdminModules]);

  // Populate policy editor when switching policy
  useEffect(() => {
    const base = LEGAL_POLICIES.find((p) => p.slug === selectedPolicySlug) ?? LEGAL_POLICIES[0];
    const merged = mergePolicyWithOverride(base, policyOverrides[base.slug]);
    setPolicyVersionInput(merged.version);
    setPolicyEffectiveInput(merged.effectiveDate);
    setPolicySummaryInput(merged.summary);
    setPolicyDraftFlag(merged.isDraftPendingLegalReview);
    setPolicyBodyInput(
      merged.sections
        .map((s) => `## ${s.heading}\n${s.paragraphs.join('\n\n')}${s.bullets ? `\n${s.bullets.map((b) => `- ${b}`).join('\n')}` : ''}`)
        .join('\n\n')
    );
  }, [selectedPolicySlug, policyOverrides]);

  const audit = useCallback(
    async (action: string, entityType: AuditLogRecord['entityType'], entityId: string, summary: string) => {
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: 'admin',
        action,
        entityType,
        entityId,
        summary,
      });
    },
    [user.uid, user.email]
  );

  const finance = useMemo(() => computeFinancialSummary(bookings), [bookings]);
  const openQueriesCount = useMemo(
    () => queries.filter((q) => q.status === 'open' || q.status === 'in_progress').length,
    [queries]
  );
  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      return `${b.bookingCode} ${b.attendeeName} ${b.attendeeEmail} ${b.eventTitle}`.toLowerCase().includes(q);
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  const handleOpenCreateEvent = () => {
    setEditingEvent(null);
    setEditingTiers([]);
    setEditorOpen(true);
  };

  const handleOpenEditEvent = async (ev: EventRecord) => {
    const tiers = await fetchEventTiers(ev.id).catch(() => []);
    setEditingEvent(ev);
    setEditingTiers(tiers);
    setEditorOpen(true);
  };

  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  const handleEventStatusAction = async (ev: EventRecord, status: EventStatus) => {
    if (statusBusyId) return;
    if (status === 'postponed' || status === 'cancelled' || status === 'archived') {
      setStatusModal({ event: ev, status, note: ev.statusNote || '' });
      return;
    }
    setStatusBusyId(ev.id);
    try {
      await onUpdateEventStatus(ev, status, status === 'published' ? '' : undefined);
      await audit(`event.status.${status}`, 'event', ev.id, `Changed "${ev.title}" to ${status}`);
      void loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not update event status.'), 'error');
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleConfirmStatusModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModal || statusBusyId) return;
    const { event: ev, status, note } = statusModal;
    const reason = note.trim().slice(0, 300);
    const affectedCount = bookings.filter((b) => b.eventId === ev.id && b.status === 'confirmed').length;
    setStatusBusyId(ev.id);
    try {
      await onUpdateEventStatus(ev, status, reason);
      await audit(
        `event.status.${status}`,
        'event',
        ev.id,
        `Changed "${ev.title}" to ${status} (affected confirmed bookings: ${affectedCount}${reason ? `, note: ${reason}` : ''})`
      );
      setStatusModal(null);
      void loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not update event status.'), 'error');
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildGuestCsv(bookings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jashnika-bookings-financial-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Exported full booking & financial CSV.', 'success');
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingStaff) return;
    const trimmedUid = staffUid.trim();
    const trimmedEmail = staffEmail.trim();
    if (!trimmedUid || !trimmedEmail) {
      notify('Enter an existing Firebase User UID and email from the Customers tab.', 'error');
      return;
    }
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(trimmedUid)) {
      notify('Invalid Firebase User UID format. Copy the exact UID from the Customers tab.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      notify('Enter a valid email address for the staff account.', 'error');
      return;
    }
    if (staffActive && staffPerms.length === 0) {
      notify('Select at least one permission for an active staff member (or uncheck Active).', 'error');
      return;
    }
    setSavingStaff(true);
    try {
      await upsertStaffRecord({
        uid: trimmedUid,
        email: trimmedEmail,
        displayName: staffName.trim() || trimmedEmail.split('@')[0],
        title: staffTitle.trim() || 'Event Staff',
        active: staffActive,
        permissions: staffPerms,
        assignedBy: user.uid,
        assignedByEmail: user.email || '',
      });
      await audit('staff.upsert', 'staff', trimmedUid, `Saved staff permissions (${staffPerms.join(', ') || 'none'}) for ${trimmedEmail}`);
      notify('Staff permission record saved.', 'success');
      setStaffUid('');
      setStaffEmail('');
      setStaffName('');
      await loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not save staff record.'), 'error');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleRevokeStaff = async (s: StaffRecord) => {
    if (!window.confirm(`Revoke all staff permissions for ${s.email}?`)) return;
    await runGuardedAction(
      `revoke-staff-${s.uid}`,
      async () => {
        await deleteStaffRecord(s.uid);
        await audit('staff.revoke', 'staff', s.uid, `Revoked staff access for ${s.email}`);
        notify(`Revoked staff access for ${s.email}.`, 'info');
        await loadAdminModules();
      },
      'Could not revoke staff record.'
    );
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const base = LEGAL_POLICIES.find((p) => p.slug === selectedPolicySlug);
    if (!base) return;
    setSavingPolicy(true);
    try {
      const blocks = policyBodyInput.split(/\n##\s+/).filter(Boolean);
      const sections = blocks.map((block, idx) => {
        const lines = block.replace(/^##\s+/, '').split('\n');
        const heading = (lines[0] || `Section ${idx + 1}`).trim();
        const rest = lines.slice(1).map((l) => l.trim()).filter(Boolean);
        const bullets = rest.filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
        const paragraphs = rest.filter((l) => !l.startsWith('- '));
        return {
          heading,
          paragraphs: paragraphs.length > 0 ? paragraphs : ['Updated policy clause.'],
          ...(bullets.length > 0 ? { bullets } : {}),
        };
      });
      const updatedPolicy: PolicyDocument = {
        ...base,
        version: policyVersionInput.trim() || base.version,
        effectiveDate: policyEffectiveInput.trim() || base.effectiveDate,
        summary: policySummaryInput.trim() || base.summary,
        isDraftPendingLegalReview: policyDraftFlag,
        sections: sections.length > 0 ? sections : base.sections,
      };
      await savePolicyWithVersion({
        policy: updatedPolicy,
        updatedByUid: user.uid,
        updatedByEmail: user.email || '',
      });
      await audit('policy.update', 'policy', base.slug, `Updated ${base.shortTitle} to v${updatedPolicy.version}`);
      const fresh = await fetchPoliciesOverrides();
      setPolicyOverrides(fresh);
      onPoliciesSaved(fresh);
      notify(`Saved ${base.shortTitle} v${updatedPolicy.version} with version snapshot.`, 'success');
      await loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not save policy update.'), 'error');
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await saveSiteConfig(siteConfig, user.email || '');
      await audit('siteConfig.update', 'siteConfig', 'main', 'Updated public website copy & announcement banner');
      onSiteConfigSaved(siteConfig);
      notify('Website content updated live!', 'success');
      await loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not save website content.'), 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const runGuardedAction = useCallback(
    async (key: string, fn: () => Promise<void>, fallbackErr: string) => {
      if (busyActionKey) return;
      setBusyActionKey(key);
      try {
        await fn();
      } catch (err) {
        notify(parseFriendlyError(err, fallbackErr), 'error');
      } finally {
        setBusyActionKey(null);
      }
    },
    [busyActionKey, notify]
  );

  // UI display & accidental-action guard only — real Admin/Owner authority is
  // enforced strictly by Firebase Auth custom claims and firestore.rules.
  const isProtectedAdminRow = (target: UserProfileRecord) =>
    target.uid === user.uid ||
    target.role === 'admin' ||
    (target.email || '').trim().toLowerCase() === SUPPORT_EMAIL.toLowerCase();

  const handleToggleUserStatus = async (u: UserProfileRecord) => {
    if (u.uid === user.uid) {
      notify('You cannot deactivate your own active Admin account.', 'error');
      return;
    }
    if (isProtectedAdminRow(u)) {
      notify('Admin/Owner accounts cannot be deactivated from the customer table.', 'error');
      return;
    }
    const next = u.accountStatus === 'deactivated' ? 'active' : 'deactivated';
    if (!window.confirm(`Set account ${u.email} to ${next.toUpperCase()}?`)) return;
    await runGuardedAction(
      `user-status-${u.uid}`,
      async () => {
        await updateUserAccountStatus(u.uid, next);
        await audit(`user.${next}`, 'user', u.uid, `Marked ${u.email} as ${next}`);
        notify(`${u.email} marked ${next}.`, 'info');
        await loadAdminModules();
      },
      'Could not update user status.'
    );
  };

  const handleConfirmDeleteUser = async () => {
    const target = deleteTargetUser;
    if (!target || deletingUser) return;
    if (target.uid === user.uid) {
      notify('Safety block: You cannot delete your own active Admin account.', 'error');
      return;
    }
    if (isProtectedAdminRow(target)) {
      notify('Safety block: Admin/Owner accounts cannot be deleted from this panel.', 'error');
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      notify('Type DELETE to confirm removing this customer account.', 'error');
      return;
    }
    setDeletingUser(true);
    try {
      const { revokedStaff } = await disableAndRevokeUserAccount(target.uid);
      await audit(
        'user.delete_deactivate',
        'user',
        target.uid,
        `Deactivated customer ${target.email}${revokedStaff ? ' and revoked staff permissions' : ''} (financial/booking/consent records retained)`
      );
      notify(
        `${target.email} deactivated${revokedStaff ? ' & staff access revoked' : ''}. Financial/booking records preserved.`,
        'info'
      );
      setDeleteTargetUser(null);
      setDeleteConfirmText('');
      await loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not deactivate customer account.'), 'error');
    } finally {
      setDeletingUser(false);
    }
  };

  const handleConfirmBookingNoteModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingNoteModal || savingBookingNote) return;
    const { booking, mode, note } = bookingNoteModal;
    const cleanNote = note.trim().slice(0, 300);
    setSavingBookingNote(true);
    try {
      if (mode === 'cancel_refund') {
        await onCancelRefundBooking(booking, cleanNote);
        await audit(
          'booking.cancel_refund',
          'booking',
          booking.id,
          `Cancelled & refunded ${booking.bookingCode}${cleanNote ? ` (note: ${cleanNote})` : ''}`
        );
      } else if (mode === 'mark_refunded') {
        await onIssueRefund(booking, cleanNote);
        await audit(
          'booking.refund_complete',
          'booking',
          booking.id,
          `Marked ${booking.bookingCode} refunded${cleanNote ? ` (note: ${cleanNote})` : ''}`
        );
      } else {
        const previousNote = (booking.refundNote || '').trim();
        if (cleanNote === previousNote) {
          notify('No changes to save.', 'info');
          setBookingNoteModal(null);
          return;
        }
        await updateBookingNote(booking.id, cleanNote);
        await audit(
          'booking.note',
          'booking',
          booking.id,
          `Updated refund/reschedule note on ${booking.bookingCode}`
        );
        notify(`Saved note on ${booking.bookingCode}.`, 'success');
        await onRefresh();
      }
      setBookingNoteModal(null);
      void loadAdminModules();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not update booking note.'), 'error');
    } finally {
      setSavingBookingNote(false);
    }
  };

  const handleSaveFaqs = async (itemsToSave: FaqItem[]): Promise<boolean> => {
    if (savingFaqs) return false;
    setSavingFaqs(true);
    try {
      const sections = serializeFaqsToPolicySections(itemsToSave);
      const faqPolicy: PolicyDocument = {
        slug: CUSTOM_FAQ_DOC_SLUG,
        title: 'Frequently Asked Questions',
        shortTitle: 'FAQs',
        category: 'Core Legal',
        version: `${new Date().getFullYear()}.${Date.now().toString().slice(-4)}`,
        effectiveDate: new Date().toISOString().slice(0, 10),
        summary: 'Public FAQs covering bookings, QR passes, postponements, rescheduling, refunds, pricing, and events.',
        statutoryReferences: [],
        isDraftPendingLegalReview: false,
        sections,
      };
      await savePolicyWithVersion({
        policy: faqPolicy,
        updatedByUid: user.uid,
        updatedByEmail: user.email || '',
      });
      await audit('faq.update', 'policy', CUSTOM_FAQ_DOC_SLUG, `Updated public FAQs (${itemsToSave.length} items)`);
      const fresh = await fetchPoliciesOverrides();
      setPolicyOverrides(fresh);
      onPoliciesSaved(fresh);
      setFaqItems(itemsToSave);
      notify(`Saved ${itemsToSave.length} FAQs live on the website!`, 'success');
      return true;
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not save FAQs.'), 'error');
      return false;
    } finally {
      setSavingFaqs(false);
    }
  };

  const handleExpandQuery = async (queryId: string) => {
    if (expandedQueryId === queryId) {
      setExpandedQueryId(null);
      return;
    }
    setExpandedQueryId(queryId);
    const msgs = await fetchQueryMessages(queryId).catch(() => []);
    setQueryMessages((prev) => ({ ...prev, [queryId]: msgs }));
  };

  const handleSendAdminReply = async (q: QueryRecord) => {
    const body = (queryReplyDrafts[q.id] || '').trim();
    if (!body) return;
    await runGuardedAction(
      `query-reply-${q.id}`,
      async () => {
        await addQueryMessage({
          queryId: q.id,
          senderUid: user.uid,
          senderName: user.displayName || user.email || 'Admin',
          senderRole: 'admin',
          body,
          nextStatus: queryNextStatus,
        });
        await audit('query.reply', 'query', q.id, `Replied to ${q.refCode || q.id} (status: ${queryNextStatus})`);
        setQueryReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
        const msgs = await fetchQueryMessages(q.id).catch(() => []);
        setQueryMessages((prev) => ({ ...prev, [q.id]: msgs }));
        await onRefresh();
        await loadAdminModules();
        notify('Reply posted & status updated.', 'success');
      },
      'Could not send reply.'
    );
  };

  const handleAssignStaffToQuery = async (q: QueryRecord, targetUid: string) => {
    const member = staffList.find((s) => s.uid === targetUid);
    await runGuardedAction(
      `query-assign-${q.id}`,
      async () => {
        await assignQueryToStaff(q.id, targetUid, member?.displayName || '');
        await audit('query.assign', 'query', q.id, `Assigned ${q.refCode || q.id} to ${member?.email || 'unassigned'}`);
        await onRefresh();
        notify(member ? `Assigned to ${member.displayName}.` : 'Query unassigned.', 'info');
      },
      'Could not assign query.'
    );
  };

  const handleUpdateAccountReq = async (req: AccountRequestRecord, status: AccountRequestRecord['status']) => {
    const note = window.prompt('Optional Admin resolution note:', req.resolutionNote || '');
    if (note === null) return;
    await runGuardedAction(
      `req-${req.id}`,
      async () => {
        await updateAccountRequestStatus({
          id: req.id,
          status,
          resolutionNote: note,
          handledBy: user.email || 'Admin',
        });
        await audit('accountRequest.update', 'accountRequest', req.id, `Set ${req.requestType} request for ${req.email} to ${status}`);
        await loadAdminModules();
        notify('Privacy request updated.', 'success');
      },
      'Could not update privacy request.'
    );
  };

  const handleBulkClearCancelled = async () => {
    if (!window.confirm('Permanently delete all cancelled booking records?')) return;
    await runGuardedAction(
      'bulk-clear-cancelled',
      async () => {
        const count = await bulkDeleteCancelledBookings(bookings);
        await audit('booking.bulkDeleteCancelled', 'booking', 'bulk', `Cleared ${count} cancelled bookings`);
        await onRefresh();
        notify(`Cleared ${count} cancelled booking(s).`, 'info');
      },
      'Could not clear cancelled bookings.'
    );
  };

  const pendingRefundsCount = bookings.filter(
    (b) => b.status === 'cancelled' && b.refundStatus === 'requested'
  ).length;
  const activeStaffCount = staffList.filter((s) => s.active).length;
  const openAccountRequestsCount = accountRequests.filter((r) => r.status === 'open').length;

  const getTabBadge = (id: AdminTab): { value: number; highlight?: boolean } | null => {
    switch (id) {
      case 'events':
        return { value: events.length };
      case 'bookings':
        return pendingRefundsCount > 0
          ? { value: pendingRefundsCount, highlight: true }
          : { value: bookings.length };
      case 'customers':
        return { value: users.length };
      case 'staff':
        return { value: activeStaffCount };
      case 'queries':
        return openQueriesCount > 0 ? { value: openQueriesCount, highlight: true } : null;
      case 'faqs':
        return { value: faqItems.length };
      default:
        return null;
    }
  };

  return (
    <section className="max-w-[1380px] mx-auto px-5 md:px-10 py-8 md:py-12 space-y-6">
      {/* Unified Atelier Admin Header */}
      <div className="rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={logoSrc}
            alt="JASHNIKA EVENTS logo"
            width={52}
            height={52}
            className="w-12 h-12 md:w-13 md:h-13 rounded-xl border border-[#E9B95C]/45 bg-[#0B0A09] object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#E9B95C] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Admin Control Center
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#FAF5EE] truncate">
              JASHNIKA Management
            </h1>
            <p className="text-xs text-[#B8ADA0] truncate">
              Signed in as <strong className="text-[#FAF5EE]">{user.email}</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9B95C]/45 bg-[#1C1915] hover:bg-[#E9B95C]/12 text-[#E9B95C] px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            QR Scanner
          </button>
          <button
            type="button"
            onClick={() => {
              void onRefresh();
              void loadAdminModules();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF5EE]/18 bg-[#1C1915] hover:border-[#E9B95C]/50 text-[#FAF5EE] px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleOpenCreateEvent}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D93860] hover:bg-[#EC4A72] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Event
          </button>
        </div>
      </div>

      {/* Single-line Horizontal Scrollable Tabs with Live Count Badges */}
      <nav
        aria-label="Admin sections"
        className="flex items-center gap-1.5 overflow-x-auto jashnika-hide-scrollbar pb-1 border-b border-[#FAF5EE]/10"
      >
        {TABS.map((t) => {
          const badge = getTabBadge(t.id);
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-t-xl px-3.5 py-2.5 text-[11px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border-[#E9B95C] text-[#FAF5EE] bg-[#1C1915]/80'
                  : 'border-transparent text-[#B8ADA0] hover:text-[#FAF5EE]'
              }`}
            >
              <t.icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#E9B95C]' : ''}`} aria-hidden="true" />
              <span>{t.label}</span>
              {badge && (
                <span
                  className={`font-mono text-[10px] rounded-full px-1.5 py-0.5 leading-none tabular-nums ${
                    badge.highlight
                      ? 'bg-[#D93860]/25 text-[#F7B2BC] border border-[#D93860]/45'
                      : 'bg-[#0B0A09]/60 text-[#B8ADA0]'
                  }`}
                >
                  {badge.value}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {loading && <p className="font-mono text-xs text-[#B8ADA0]">Syncing live Firestore data…</p>}

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 1-Click Quick Actions */}
          <div className="rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] p-4 sm:p-5 space-y-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E9B95C]">
              Quick Actions
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={handleOpenCreateEvent}
                className="flex items-center gap-2 rounded-xl border border-[#D93860]/40 bg-[#D93860]/12 hover:bg-[#D93860]/22 text-[#FAF5EE] px-3.5 py-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#F26D7D] shrink-0" aria-hidden="true" />
                <span className="truncate">Create Event</span>
              </button>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-[#E9B95C]/35 bg-[#E9B95C]/10 hover:bg-[#E9B95C]/18 text-[#FAF5EE] px-3.5 py-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4 text-[#E9B95C] shrink-0" aria-hidden="true" />
                <span className="truncate">Scan QR Pass</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="flex items-center gap-2 rounded-xl border border-[#FAF5EE]/14 bg-[#1C1915] hover:border-[#E9B95C]/45 text-[#FAF5EE] px-3.5 py-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Ticket className="w-4 h-4 text-[#E9B95C] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Refunds ({pendingRefundsCount})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('queries')}
                className="flex items-center gap-2 rounded-xl border border-[#FAF5EE]/14 bg-[#1C1915] hover:border-[#E9B95C]/45 text-[#FAF5EE] px-3.5 py-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#E9B95C] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Queries ({openQueriesCount})
                </span>
              </button>
            </div>
          </div>

          {/* Clickable KPIs — Tap any card to jump directly to its section */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(
              [
                { label: 'Published Events', value: events.filter((e) => e.status === 'published').length, target: 'events' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Total Events', value: events.length, target: 'events' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Total Bookings', value: bookings.length, target: 'bookings' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Tickets Sold', value: events.reduce((s, e) => s + e.totalSold, 0), target: 'bookings' as AdminTab, tone: 'text-[#E9B95C]' },
                { label: 'Gross Revenue (incl. fee/GST)', value: formatINR(finance.grossTotal), target: 'reports' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Total Refunded', value: formatINR(finance.totalRefunded), target: 'bookings' as AdminTab, tone: 'text-[#F26D7D]' },
                { label: 'Net Collected', value: formatINR(finance.netTotal), target: 'reports' as AdminTab, tone: 'text-[#4CC38A]' },
                { label: 'Pending Refunds', value: pendingRefundsCount, target: 'bookings' as AdminTab, tone: pendingRefundsCount > 0 ? 'text-[#F26D7D]' : 'text-[#FAF5EE]' },
                { label: 'Open Queries', value: openQueriesCount, target: 'queries' as AdminTab, tone: openQueriesCount > 0 ? 'text-[#E9B95C]' : 'text-[#FAF5EE]' },
                { label: 'Registered Customers', value: users.length, target: 'customers' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Active Staff', value: activeStaffCount, target: 'staff' as AdminTab, tone: 'text-[#FAF5EE]' },
                { label: 'Open Account Requests', value: openAccountRequestsCount, target: 'customers' as AdminTab, tone: openAccountRequestsCount > 0 ? 'text-[#E9B95C]' : 'text-[#FAF5EE]' },
              ]
            ).map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => setActiveTab(m.target)}
                className="text-left rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 hover:border-[#E9B95C]/40 p-4 space-y-1 transition-colors cursor-pointer"
              >
                <p className="text-[11px] text-[#B8ADA0]">{m.label}</p>
                <p className={`font-mono text-xl font-semibold tabular-nums ${m.tone}`}>{m.value}</p>
              </button>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-[#141210] border border-[#E9B95C]/30 p-4 text-xs text-[#E3D9EC] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Preview &amp; Honesty Disclosure:</strong> Payment captures, gateway refunds,
              automated email/SMS dispatch, and brand-new Staff Auth email/password creation require
              external backend credentials (Razorpay / SendGrid / Admin SDK Cloud Function). All
              metrics above reflect real Firestore records — zero fabricated figures.
            </span>
          </div>
        </div>
      )}

      {/* TAB: EVENTS */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#B8ADA0]">
              Clicking <strong className="text-[#E9B95C]">Postpone</strong>,{' '}
              <strong className="text-[#F26D7D]">Cancel</strong>, or <strong>Archive</strong> opens a
              guided public note dialog visible on the event page and to pass holders.
            </p>
            {!programAlreadySeeded && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onSeedSampleProgram()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9B95C]/40 text-[#E9B95C] hover:bg-[#E9B95C]/10 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {seeding ? 'Seeding…' : 'Seed Curated 6 Events'}
              </button>
            )}
          </div>
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 hover:border-[#E9B95C]/30 p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 transition-colors">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className="rounded-full border border-[#E9B95C]/40 bg-[#E9B95C]/10 px-2.5 py-0.5 text-[#E9B95C] uppercase">{ev.status}</span>
                    {ev.featured && <span className="rounded-full bg-[#D93860]/20 border border-[#D93860]/50 px-2.5 py-0.5 text-[#F7B2BC]">FEATURED</span>}
                    <span className="text-[#B8ADA0]">Sold {ev.totalSold}/{ev.totalCapacity}</span>
                  </div>
                  <p className="font-display text-xl font-medium text-[#FAF5EE]">{ev.title}</p>
                  <p className="text-xs text-[#B8ADA0]">{formatEventDisplayDate(ev)} · {ev.venue}, {ev.city}</p>
                  {ev.statusNote && <p className="text-[11px] text-[#E9B95C]">Status Note: {ev.statusNote}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button type="button" onClick={() => void handleOpenEditEvent(ev)} className="rounded-lg border border-[#FAF5EE]/22 bg-[#1C1915] px-3 py-2 text-[#FAF5EE] font-medium hover:border-[#E9B95C] cursor-pointer">Edit</button>
                  <button type="button" disabled={busyActionKey !== null} onClick={() => void runGuardedAction(`ev-dup-${ev.id}`, () => onDuplicateEvent(ev), 'Could not duplicate event.')} className="rounded-lg border border-[#FAF5EE]/16 px-3 py-2 text-[#B8ADA0] hover:text-[#FAF5EE] disabled:opacity-50 cursor-pointer">Duplicate</button>
                  {ev.status !== 'published' && <button type="button" disabled={statusBusyId === ev.id} onClick={() => void handleEventStatusAction(ev, 'published')} className="rounded-lg border border-[#4CC38A]/45 bg-[#4CC38A]/10 text-[#4CC38A] px-3 py-2 font-medium disabled:opacity-50 cursor-pointer">Publish</button>}
                  {ev.status === 'published' && <button type="button" disabled={statusBusyId === ev.id} onClick={() => void handleEventStatusAction(ev, 'draft')} className="rounded-lg border border-[#FAF5EE]/18 text-[#B8ADA0] px-3 py-2 disabled:opacity-50 cursor-pointer">Unpublish</button>}
                  <button type="button" disabled={statusBusyId === ev.id} onClick={() => void handleEventStatusAction(ev, 'postponed')} className="rounded-lg border border-[#E9B95C]/40 text-[#E9B95C] px-3 py-2 disabled:opacity-50 cursor-pointer">Postpone</button>
                  <button type="button" disabled={statusBusyId === ev.id} onClick={() => void handleEventStatusAction(ev, 'cancelled')} className="rounded-lg border border-[#F26D7D]/40 text-[#F26D7D] px-3 py-2 disabled:opacity-50 cursor-pointer">Cancel</button>
                  <button type="button" disabled={statusBusyId === ev.id} onClick={() => void handleEventStatusAction(ev, 'archived')} className="rounded-lg border border-[#FAF5EE]/14 text-[#8B7E70] px-3 py-2 disabled:opacity-50 cursor-pointer">Archive</button>
                  <button type="button" disabled={busyActionKey !== null} onClick={() => { if (window.confirm(`Delete event "${ev.title}"? Only unused events with 0 sold passes can be deleted.`)) void runGuardedAction(`ev-del-${ev.id}`, () => onDeleteEvent(ev), 'Could not delete event.'); }} className="inline-flex items-center gap-1 rounded-lg border border-[#F26D7D]/30 text-[#F26D7D] px-3 py-2 disabled:opacity-50 cursor-pointer"><Trash2 className="w-3 h-3" aria-hidden="true" />Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: BOOKINGS & REFUNDS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search booking code, name, email…"
                className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] w-64"
              />
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value as 'all' | BookingRecord['status'])}
                className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="checked_in">Checked In</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 border border-[#F3BF48]/40 text-[#F3BF48] px-3 py-2 text-xs cursor-pointer">
                <Download className="w-3.5 h-3.5" aria-hidden="true" />Export CSV
              </button>
              <button type="button" disabled={busyActionKey !== null} onClick={() => void handleBulkClearCancelled()} className="border border-[#FF6B8B]/40 text-[#FF6B8B] px-3 py-2 text-xs disabled:opacity-50 cursor-pointer">
                Clear Cancelled
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredBookings.map((b) => (
              <div key={b.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-2 font-mono text-[10px]">
                    <span className="border border-[#F3BF48]/40 px-2 py-0.5 text-[#F3BF48]">{b.bookingCode}</span>
                    <span className="border border-[#F6F1F8]/15 px-2 py-0.5 uppercase">{b.status}</span>
                    {b.quantity > 1 && normalizeCheckedInSlots(b).length > 0 && b.status === 'confirmed' && (
                      <span className="border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                        {normalizeCheckedInSlots(b).length}/{b.quantity} Entered
                      </span>
                    )}
                    <span className="border border-[#8E24DB]/40 px-2 py-0.5">{b.paymentStatus ?? 'preview'}</span>
                    {b.refundStatus && b.refundStatus !== 'none' && <span className="text-[#FF6B8B]">Refund: {b.refundStatus}</span>}
                  </div>
                  <p className="text-sm text-[#F6F1F8] font-semibold">{b.attendeeName} · {b.attendeeEmail}</p>
                  <p className="text-[#B8A9C7]">{b.eventTitle} — {b.tierName} × {b.quantity} · Total {formatINR(b.totalAmount)}</p>
                  {b.refundNote && (
                    <p className="text-[11px] text-[#F3BF48]">Note: {b.refundNote}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busyActionKey !== null}
                    onClick={() => setBookingNoteModal({ booking: b, mode: 'edit_note', note: b.refundNote || '' })}
                    className="border border-[#F3BF48]/35 text-[#F3BF48] px-2.5 py-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {b.refundNote ? 'Edit Note' : 'Add Note'}
                  </button>
                  {b.status === 'confirmed' && (
                    <>
                      <button type="button" disabled={busyActionKey !== null} onClick={() => void runGuardedAction(`ci-${b.id}`, async () => { await onCheckIn(b.id); await audit('booking.checkin', 'booking', b.id, `Checked in ${b.bookingCode}`); }, 'Could not check in booking.')} className="bg-emerald-500 text-[#14091E] px-2.5 py-1.5 font-semibold disabled:opacity-50 cursor-pointer">Check In</button>
                      <button type="button" disabled={busyActionKey !== null} onClick={() => setBookingNoteModal({ booking: b, mode: 'cancel_refund', note: b.refundNote || '' })} className="border border-[#FF6B8B]/40 text-[#FF6B8B] px-2.5 py-1.5 disabled:opacity-50 cursor-pointer">Cancel &amp; Refund</button>
                    </>
                  )}
                  {b.status === 'checked_in' && (
                    <button type="button" disabled={busyActionKey !== null} onClick={() => void runGuardedAction(`uci-${b.id}`, async () => { await onUndoCheckIn(b.id); await audit('booking.undoCheckin', 'booking', b.id, `Reverted check-in for ${b.bookingCode}`); }, 'Could not revert check-in.')} className="inline-flex items-center gap-1 border border-[#F6F1F8]/20 px-2.5 py-1.5 disabled:opacity-50 cursor-pointer"><Undo2 className="w-3 h-3" aria-hidden="true" />Undo Check-In</button>
                  )}
                  {b.status === 'cancelled' && b.refundStatus !== 'refunded' && (
                    <button type="button" disabled={busyActionKey !== null} onClick={() => setBookingNoteModal({ booking: b, mode: 'mark_refunded', note: b.refundNote || '' })} className="border border-emerald-400/40 text-emerald-300 px-2.5 py-1.5 disabled:opacity-50 cursor-pointer">Mark Refunded</button>
                  )}
                  {b.status !== 'checked_in' && (
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() => {
                        if (window.confirm(`Permanently delete booking ${b.bookingCode}?`)) {
                          void runGuardedAction(
                            `del-b-${b.id}`,
                            async () => {
                              await onDeleteBooking(b);
                              await audit('booking.delete', 'booking', b.id, `Deleted booking ${b.bookingCode}`);
                            },
                            'Could not delete booking.'
                          );
                        }
                      }}
                      className="border border-[#FF6B8B]/30 text-[#FF6B8B] px-2.5 py-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filteredBookings.length === 0 && <p className="text-xs text-[#B8A9C7] py-6">No bookings found.</p>}
          </div>
        </div>
      )}

      {/* TAB: CUSTOMERS & ACCOUNT REQUESTS */}
      {activeTab === 'customers' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Registered Users ({users.length})</h2>
            <p className="text-[11px] text-[#B8A9C7]">
              Badges show your verified session (<span className="text-[#F3BF48]">YOU · ADMIN</span>), founder/owner record, active <span className="font-mono">/staff</span> entries, and customer profiles. True Admin/Owner authority is enforced strictly by Firebase Auth custom claims — not Firestore <span className="font-mono">/users</span> docs.
            </p>
            <div className="overflow-x-auto border border-[#F6F1F8]/12">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#14091E] text-[#F3BF48] font-mono uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">UID (for Staff Assignment)</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F6F1F8]/10 bg-[#281035]/70">
                  {users.map((u) => {
                    const isSelf = u.uid === user.uid;
                    const isAdminRow = isProtectedAdminRow(u);
                    const staffEntry = staffList.find((s) => s.uid === u.uid);
                    const hasQrScan = Boolean(staffEntry && staffEntry.active && staffEntry.permissions.includes('checkin.manage'));
                    return (
                      <tr key={u.uid}>
                        <td className="p-3 text-[#F6F1F8] font-medium">
                          {u.displayName}
                          {isSelf && <span className="ml-1.5 font-mono text-[9px] text-[#F3BF48]">(YOU · ADMIN)</span>}
                          {isAdminRow && !isSelf && <span className="ml-1.5 font-mono text-[9px] text-[#F3BF48]">(OWNER / ADMIN)</span>}
                          {!isAdminRow && staffEntry && staffEntry.active && (
                            <span className="ml-1.5 font-mono text-[9px] text-[#4CC38A]">(STAFF)</span>
                          )}
                          {!isAdminRow && (!staffEntry || !staffEntry.active) && (
                            <span className="ml-1.5 font-mono text-[9px] text-[#B8A9C7]">(CUSTOMER)</span>
                          )}
                        </td>
                        <td className="p-3 text-[#E3D9EC]">{u.email}</td>
                        <td className="p-3 font-mono text-[10px] text-[#B8A9C7]">{u.uid}</td>
                        <td className="p-3 font-mono uppercase text-[10px]">
                          <span className={u.accountStatus === 'deactivated' ? 'text-[#FF6B8B]' : 'text-emerald-300'}>
                            {u.accountStatus || 'active'}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={busyActionKey !== null || isSelf || isAdminRow}
                              onClick={() => void handleToggleUserStatus(u)}
                              className="border border-[#F6F1F8]/20 px-2 py-1 text-[10px] cursor-pointer hover:border-[#F3BF48] disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {u.accountStatus === 'deactivated' ? 'Reactivate' : 'Deactivate'}
                            </button>
                            {!isSelf && !isAdminRow && (
                              <button
                                type="button"
                                onClick={() => {
                                  const existing = staffList.find((s) => s.uid === u.uid);
                                  setStaffUid(u.uid);
                                  setStaffEmail(u.email);
                                  setStaffName(u.displayName);
                                  if (existing) {
                                    setStaffTitle(existing.title);
                                    setStaffActive(existing.active);
                                    setStaffPerms(existing.permissions);
                                  } else {
                                    setStaffTitle('Event Staff');
                                    setStaffActive(true);
                                    setStaffPerms([]);
                                  }
                                  setActiveTab('staff');
                                }}
                                className="border border-[#F3BF48]/35 text-[#F3BF48] px-2 py-1 text-[10px] cursor-pointer"
                              >
                                Staff Permissions{hasQrScan ? ' (QR)' : ''}
                              </button>
                            )}
                            {!isSelf && !isAdminRow && (
                              <button
                                type="button"
                                disabled={busyActionKey !== null}
                                onClick={() => {
                                  setDeleteTargetUser(u);
                                  setDeleteConfirmText('');
                                }}
                                className="inline-flex items-center gap-1 border border-[#FF6B8B]/45 text-[#FF6B8B] hover:bg-[#FF6B8B]/15 px-2 py-1 text-[10px] cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                Delete Account
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Account Deletion Requests ({accountRequests.length})</h2>
            <div className="space-y-2">
              {accountRequests.map((r) => (
                <div key={r.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-mono text-[#F3BF48] uppercase text-[10px]">{r.requestType.replace('_', ' ')} · {r.status}</p>
                    <p className="text-[#F6F1F8] font-semibold">{r.displayName} ({r.email})</p>
                    <p className="text-[#B8A9C7]">{r.reason}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => void handleUpdateAccountReq(r, 'in_review')} className="border border-[#F3BF48]/40 text-[#F3BF48] px-2.5 py-1 cursor-pointer">Review</button>
                    <button type="button" onClick={() => void handleUpdateAccountReq(r, 'completed')} className="border border-emerald-400/40 text-emerald-300 px-2.5 py-1 cursor-pointer">Complete</button>
                    <button type="button" onClick={() => void handleUpdateAccountReq(r, 'rejected')} className="border border-[#FF6B8B]/40 text-[#FF6B8B] px-2.5 py-1 cursor-pointer">Reject</button>
                  </div>
                </div>
              ))}
              {accountRequests.length === 0 && <p className="text-xs text-[#B8A9C7]">No privacy requests submitted yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB: STAFF PERMISSIONS */}
      {activeTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveStaff} className="lg:col-span-5 bg-[#281035]/80 border border-[#F6F1F8]/12 p-5 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Assign / Edit Staff Permissions</h2>
            <p className="text-[11px] text-[#F3BF48] bg-[#14091E] border border-[#F3BF48]/30 p-3 leading-relaxed">
              <strong>Honest Note:</strong> Creating brand-new email/password Auth accounts from the browser requires a server-side Firebase Admin SDK Cloud Function. Assign permissions to any verified Google user from the Customers tab below.
            </p>
            <input type="text" value={staffUid} onChange={(e) => setStaffUid(e.target.value)} placeholder="Firebase User UID" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] font-mono" />
            <input type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Google Email" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
            <input type="text" value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Display Name" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
            <input type="text" value={staffTitle} onChange={(e) => setStaffTitle(e.target.value)} placeholder="Role Title (e.g. Gate Check-In Lead)" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
            <label className="flex items-center gap-2 text-xs text-[#E3D9EC] cursor-pointer">
              <input type="checkbox" checked={staffActive} onChange={(e) => setStaffActive(e.target.checked)} className="accent-[#E00087]" />
              Account Active (can access Staff Dashboard)
            </label>
            <div className="space-y-1.5 pt-2 border-t border-[#F6F1F8]/10">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">Granular Module Permissions</p>
              {STAFF_PERMISSION_META.map((pm) => (
                <label key={pm.key} className="flex items-start gap-2 text-xs text-[#E3D9EC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={staffPerms.includes(pm.key)}
                    onChange={(e) =>
                      setStaffPerms((prev) =>
                        e.target.checked ? Array.from(new Set([...prev, pm.key])) : prev.filter((x) => x !== pm.key)
                      )
                    }
                    className="mt-0.5 accent-[#E00087]"
                  />
                  <span><strong>{pm.label}</strong> — <span className="text-[#B8A9C7]">{pm.description}</span></span>
                </label>
              ))}
            </div>
            <button type="submit" disabled={savingStaff} className="w-full bg-[#E00087] text-white py-2.5 text-xs font-semibold cursor-pointer">
              {savingStaff ? 'Saving…' : 'Save Staff Permissions'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Authorized Staff ({staffList.length})</h2>
            {staffList.map((s) => (
              <div key={s.uid} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-[#F6F1F8]">{s.displayName} — {s.title}</p>
                    <p className="text-[#B8A9C7]">{s.email} · UID: <span className="font-mono">{s.uid}</span></p>
                  </div>
                  <span className={`font-mono text-[10px] border px-2 py-0.5 ${s.active ? 'border-emerald-400/40 text-emerald-300' : 'border-[#FF6B8B]/40 text-[#FF6B8B]'}`}>
                    {s.active ? 'ACTIVE' : 'PAUSED'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {s.permissions.map((p) => (
                    <span key={p} className="font-mono text-[10px] bg-[#14091E] border border-[#F6F1F8]/15 px-2 py-0.5 text-[#F3BF48]">{p}</span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStaffUid(s.uid);
                      setStaffEmail(s.email);
                      setStaffName(s.displayName);
                      setStaffTitle(s.title);
                      setStaffActive(s.active);
                      setStaffPerms(s.permissions);
                    }}
                    className="border border-[#F6F1F8]/20 px-2.5 py-1 hover:border-[#F3BF48] cursor-pointer"
                  >
                    Edit Permissions
                  </button>
                  <button type="button" onClick={() => void handleRevokeStaff(s)} className="border border-[#FF6B8B]/40 text-[#FF6B8B] px-2.5 py-1 cursor-pointer">
                    Revoke All
                  </button>
                </div>
              </div>
            ))}
            {staffList.length === 0 && <p className="text-xs text-[#B8A9C7]">No staff accounts assigned yet.</p>}
          </div>
        </div>
      )}

      {/* TAB: QUERIES */}
      {activeTab === 'queries' && (
        <div className="space-y-3">
          {queries.map((q) => {
            const expanded = expandedQueryId === q.id;
            const msgs = queryMessages[q.id] || [];
            return (
              <div key={q.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className="border border-[#F3BF48]/40 px-2 py-0.5 text-[#F3BF48]">{q.refCode || q.id}</span>
                      <span className="border border-[#F6F1F8]/15 px-2 py-0.5 uppercase">{q.status.replace('_', ' ')}</span>
                      {q.escalated && <span className="bg-[#E00087]/25 border border-[#E00087] px-2 py-0.5 text-white">ESCALATED</span>}
                      {q.assignedToName && <span className="text-emerald-300">Assigned: {q.assignedToName}</span>}
                    </div>
                    <p className="text-sm font-semibold text-[#F6F1F8]">{q.name} ({q.email} · {q.phone}) — {q.subject || q.eventType}</p>
                    <p className="text-[#B8A9C7]">{q.message}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <select
                      value={q.assignedToUid || ''}
                      onChange={(e) => void handleAssignStaffToQuery(q, e.target.value)}
                      className="bg-[#14091E] border border-[#F6F1F8]/15 px-2 py-1 text-[11px] text-[#F6F1F8]"
                    >
                      <option value="">Unassigned</option>
                      {staffList.filter((s) => s.active).map((s) => (
                        <option key={s.uid} value={s.uid}>{s.displayName}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() =>
                        void runGuardedAction(
                          `q-esc-${q.id}`,
                          async () => {
                            await toggleQueryEscalation(q.id, !q.escalated);
                            await onRefresh();
                          },
                          'Could not update escalation status.'
                        )
                      }
                      className="border border-[#E00087]/40 text-[#F51D9E] px-2.5 py-1 disabled:opacity-50 cursor-pointer"
                    >
                      {q.escalated ? 'De-escalate' : 'Escalate'}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() =>
                        void runGuardedAction(
                          `q-cls-${q.id}`,
                          async () => {
                            await updateQueryStatus(q.id, q.status === 'closed' ? 'open' : 'closed');
                            await onRefresh();
                          },
                          'Could not update query status.'
                        )
                      }
                      className="border border-[#F6F1F8]/20 px-2.5 py-1 disabled:opacity-50 cursor-pointer"
                    >
                      {q.status === 'closed' ? 'Reopen' : 'Close'}
                    </button>
                    <button type="button" onClick={() => void handleExpandQuery(q.id)} className="border border-[#F3BF48]/40 text-[#F3BF48] px-2.5 py-1 cursor-pointer">
                      {expanded ? 'Hide' : 'Thread / Reply'}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionKey !== null}
                      onClick={() => {
                        if (window.confirm(`Delete support query ${q.refCode || q.id}?`)) {
                          void runGuardedAction(`q-del-${q.id}`, () => onDeleteQuery(q.id), 'Could not delete query.');
                        }
                      }}
                      className="border border-[#FF6B8B]/30 text-[#FF6B8B] px-2.5 py-1 disabled:opacity-50 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="pt-3 border-t border-[#F6F1F8]/10 space-y-2.5">
                    {msgs.map((m) => (
                      <div key={m.id} className="bg-[#14091E] border border-[#F6F1F8]/12 p-3">
                        <p className="font-mono text-[10px] text-[#F3BF48]">{m.senderName} ({m.senderRole}) · {formatTimestampIST(m.createdAt)}</p>
                        <p className="text-[#E3D9EC] mt-0.5">{m.body}</p>
                      </div>
                    ))}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={queryReplyDrafts[q.id] || ''}
                        onChange={(e) =>
                          setQueryReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Write threaded reply…"
                        className="flex-1 bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                      />
                      <select
                        value={queryNextStatus}
                        onChange={(e) => setQueryNextStatus(e.target.value as QueryStatus)}
                        className="bg-[#14091E] border border-[#F6F1F8]/15 px-2.5 py-2 text-xs text-[#F6F1F8]"
                      >
                        <option value="in_progress">in_progress</option>
                        <option value="awaiting_customer">awaiting_customer</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyActionKey !== null || !(queryReplyDrafts[q.id] || '').trim()}
                        onClick={() => void handleSendAdminReply(q)}
                        className="bg-[#E00087] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        {busyActionKey === `query-reply-${q.id}` ? 'Sending…' : 'Send'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {queries.length === 0 && <p className="text-xs text-[#B8A9C7]">No support queries yet.</p>}
        </div>
      )}

      {/* TAB: FAQS MANAGER (Live via /policies/faqs) */}
      {activeTab === 'faqs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (savingFaqs) return;
              const q = newFaqQuestion.trim();
              const a = newFaqAnswer.trim();
              if (q.length < 5 || a.length < 5) {
                notify('Enter both a question and answer (at least 5 characters each).', 'error');
                return;
              }
              const catCount = faqItems.filter((f) => f.category === newFaqCategory).length;
              if (catCount >= 20) {
                notify(`Maximum 20 FAQs allowed in "${newFaqCategory}". Remove one or pick another category.`, 'error');
                return;
              }
              const next: FaqItem[] = [
                {
                  id: `faq-${Date.now().toString(36)}`,
                  category: newFaqCategory,
                  question: q,
                  answer: a,
                },
                ...faqItems,
              ];
              const ok = await handleSaveFaqs(next);
              if (ok) {
                setNewFaqQuestion('');
                setNewFaqAnswer('');
              }
            }}
            className="lg:col-span-5 bg-[#281035]/80 border border-[#F6F1F8]/12 p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Add FAQ &amp; Answer</h2>
              <p className="text-xs text-[#B8A9C7] mt-1">
                Cover common customer confusions (refunds, reschedules, QR entry, parking, custom events). Changes publish live immediately.
              </p>
            </div>
            <div>
              <label htmlFor="faq-new-category" className="block text-[11px] text-[#B8A9C7] mb-1">Category</label>
              <select
                id="faq-new-category"
                value={newFaqCategory}
                onChange={(e) => setNewFaqCategory(e.target.value as FaqCategory)}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              >
                {FAQ_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="faq-new-question" className="block text-[11px] text-[#B8A9C7] mb-1">Question</label>
              <input
                id="faq-new-question"
                type="text"
                maxLength={200}
                value={newFaqQuestion}
                onChange={(e) => setNewFaqQuestion(e.target.value)}
                placeholder="e.g. When will my refund arrive after event cancellation?"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
            </div>
            <div>
              <label htmlFor="faq-new-answer" className="block text-[11px] text-[#B8A9C7] mb-1">Answer</label>
              <textarea
                id="faq-new-answer"
                rows={4}
                maxLength={600}
                value={newFaqAnswer}
                onChange={(e) => setNewFaqAnswer(e.target.value)}
                placeholder="Write a clear, honest answer that resolves the confusion completely…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={savingFaqs}
                className="flex-1 bg-[#E00087] hover:bg-[#F51D9E] disabled:opacity-60 text-white py-2.5 text-xs font-semibold cursor-pointer"
              >
                {savingFaqs ? 'Publishing…' : 'Add & Publish FAQ'}
              </button>
              <button
                type="button"
                disabled={savingFaqs}
                onClick={() => {
                  if (window.confirm('Reset public FAQs back to the comprehensive default set (22 Q&As)?')) {
                    void handleSaveFaqs(DEFAULT_FAQS);
                  }
                }}
                className="border border-[#F3BF48]/40 text-[#F3BF48] px-3.5 py-2 text-xs disabled:opacity-50 cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">
              Published FAQs ({faqItems.length})
            </h2>
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {faqItems.map((item) => (
                <div key={item.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F3BF48]">
                        {item.category}
                      </span>
                      <p className="font-semibold text-sm text-[#F6F1F8]">{item.question}</p>
                      <p className="text-[#B8A9C7] leading-relaxed">{item.answer}</p>
                    </div>
                    <button
                      type="button"
                      disabled={savingFaqs}
                      onClick={() => {
                        if (window.confirm(`Delete FAQ: "${item.question}"?`)) {
                          void handleSaveFaqs(faqItems.filter((f) => f.id !== item.id));
                        }
                      }}
                      className="text-[#FF6B8B] hover:underline shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              {faqItems.length === 0 && (
                <p className="text-xs text-[#B8A9C7] bg-[#281035]/60 border border-[#F6F1F8]/10 p-4">
                  No FAQs published yet. Add one on the left or click Reset Defaults.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: POLICIES & CONSENTS */}
      {activeTab === 'policies' && (
        <div className="space-y-6">
          <form onSubmit={handleSavePolicy} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-[#F6F1F8] flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
                Edit Legal Policy (Versioned)
              </h2>
              <select
                value={selectedPolicySlug}
                onChange={(e) => setSelectedPolicySlug(e.target.value)}
                className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              >
                {LEGAL_POLICIES.map((p) => (
                  <option key={p.slug} value={p.slug}>{p.shortTitle} ({p.slug})</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#B8A9C7] mb-1">Version</label>
                <input type="text" value={policyVersionInput} onChange={(e) => setPolicyVersionInput(e.target.value)} className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
              </div>
              <div>
                <label className="block text-[11px] text-[#B8A9C7] mb-1">Effective Date</label>
                <input type="date" value={policyEffectiveInput} onChange={(e) => setPolicyEffectiveInput(e.target.value)} className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
              </div>
            </div>
            <input type="text" value={policySummaryInput} onChange={(e) => setPolicySummaryInput(e.target.value)} placeholder="Policy summary" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]" />
            <textarea rows={9} value={policyBodyInput} onChange={(e) => setPolicyBodyInput(e.target.value)} className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs font-mono text-[#F6F1F8]" />
            <label className="flex items-center gap-2 text-xs text-[#E3D9EC]">
              <input type="checkbox" checked={policyDraftFlag} onChange={(e) => setPolicyDraftFlag(e.target.checked)} className="accent-[#F3BF48]" />
              Display &ldquo;Starter Draft — Pending Legal Review&rdquo; warning banner
            </label>
            <button type="submit" disabled={savingPolicy} className="bg-[#E00087] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer">
              {savingPolicy ? 'Publishing Version…' : 'Publish New Policy Version'}
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#281035]/70 border border-[#F6F1F8]/12 p-4 space-y-2">
              <h3 className="font-display text-xl font-bold text-[#F6F1F8]">Policy Version History ({policyVersions.length})</h3>
              <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
                {policyVersions.map((v) => (
                  <div key={v.id} className="bg-[#14091E] border border-[#F6F1F8]/10 p-3">
                    <p className="font-mono text-[#F3BF48]">{v.slug} · v{v.version} · {v.effectiveDate}</p>
                    <p className="text-[#B8A9C7]">{v.updatedByEmail} · {formatTimestampIST(v.createdAt)}</p>
                  </div>
                ))}
                {policyVersions.length === 0 && <p className="text-[#B8A9C7]">No policy overrides published yet (using default 16 templates v1.0).</p>}
              </div>
            </div>
            <div className="bg-[#281035]/70 border border-[#F6F1F8]/12 p-4 space-y-2">
              <h3 className="font-display text-xl font-bold text-[#F6F1F8]">Immutable Checkout Consents ({consents.length})</h3>
              <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
                {consents.map((c) => (
                  <div key={c.id} className="bg-[#14091E] border border-[#F6F1F8]/10 p-3 space-y-1">
                    <p className="font-mono text-[#F3BF48]">{c.bookingCode} · {c.email}</p>
                    <p className="text-[#E3D9EC]">
                      {c.eventTitle} · Status: <span className="text-emerald-300 uppercase">{c.consentStatus || 'accepted'}</span>
                    </p>
                    <p className="text-[#B8A9C7] text-[10px] font-mono">
                      Versions: {Object.entries(c.policyVersions || {}).map(([k, v]) => `${k}@${v}`).join(', ') || '—'}
                    </p>
                    <p className="text-[#9582AA] text-[10px]">
                      Accepted (UTC): {c.acceptedAtUtc || formatTimestampIST(c.acceptedAt)}
                    </p>
                  </div>
                ))}
                {consents.length === 0 && <p className="text-[#B8A9C7]">No booking consents recorded yet.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SITE CONTENT CMS */}
      {activeTab === 'content' && (
        <form onSubmit={handleSaveSiteConfig} className="max-w-3xl bg-[#281035]/80 border border-[#F6F1F8]/12 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Website Content &amp; Announcement Banner</h2>
          <input type="text" value={siteConfig.announcementBanner} onChange={(e) => setSiteConfig((s) => ({ ...s, announcementBanner: e.target.value }))} placeholder="Top announcement banner (leave empty to hide)" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <input type="text" value={siteConfig.brandTagline} onChange={(e) => setSiteConfig((s) => ({ ...s, brandTagline: e.target.value }))} placeholder="Brand tagline" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <input type="text" value={siteConfig.heroEyebrow} onChange={(e) => setSiteConfig((s) => ({ ...s, heroEyebrow: e.target.value }))} placeholder="Hero eyebrow" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <input type="text" value={siteConfig.heroHeadline} onChange={(e) => setSiteConfig((s) => ({ ...s, heroHeadline: e.target.value }))} placeholder="Hero headline" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <textarea rows={3} value={siteConfig.heroDescription} onChange={(e) => setSiteConfig((s) => ({ ...s, heroDescription: e.target.value }))} placeholder="Hero description" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="email" value={siteConfig.supportEmail} onChange={(e) => setSiteConfig((s) => ({ ...s, supportEmail: e.target.value }))} placeholder="Support Email" className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
            <input type="text" value={siteConfig.supportPhoneDisplay} onChange={(e) => setSiteConfig((s) => ({ ...s, supportPhoneDisplay: e.target.value }))} placeholder="Support Phone" className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          </div>
          <input type="text" value={siteConfig.officeAddress} onChange={(e) => setSiteConfig((s) => ({ ...s, officeAddress: e.target.value }))} placeholder="Office City / Address" className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]" />
          <button type="submit" disabled={savingConfig} className="bg-[#E00087] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer">
            {savingConfig ? 'Saving…' : 'Save Live Website Content'}
          </button>
        </form>
      )}

      {/* TAB: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-2.5">
          <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Immutable Audit Logs ({auditLogs.length})</h2>
          {auditLogs.map((log) => (
            <div key={log.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[#F3BF48] text-[10px]">{log.action} · {log.entityType}/{log.entityId}</p>
                <p className="text-[#F6F1F8]">{log.summary}</p>
                <p className="text-[#9582AA] text-[10px]">{log.actorEmail} ({log.actorRole})</p>
              </div>
              <span className="font-mono text-[10px] text-[#B8A9C7] shrink-0">{formatTimestampIST(log.createdAt)}</span>
            </div>
          ))}
          {auditLogs.length === 0 && <p className="text-xs text-[#B8A9C7]">Audit events will appear here as Admin and Staff perform actions.</p>}
        </div>
      )}

      {/* TAB: REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Financial Breakdown Report</h2>
            <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 bg-[#F3BF48] text-[#14091E] px-4 py-2 text-xs font-semibold cursor-pointer">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Full Financial CSV
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Ticket Subtotal (Gross)', value: formatINR(finance.grossSubtotal), tone: 'text-[#F6F1F8]' },
              { label: 'Platform Service Fees (4%)', value: formatINR(finance.serviceFees), tone: 'text-[#F3BF48]' },
              { label: 'GST (18% indicative)', value: formatINR(finance.gstAmount), tone: 'text-[#F3BF48]' },
              { label: 'Gross Total', value: formatINR(finance.grossTotal), tone: 'text-[#F6F1F8]' },
              { label: 'Pending Refund Requests', value: formatINR(finance.pendingRefunds), tone: 'text-[#F51D9E]' },
              { label: 'Refunds Marked Completed', value: formatINR(finance.totalRefunded), tone: 'text-[#FF6B8B]' },
              { label: 'Net Revenue (After Refunds)', value: formatINR(finance.netTotal), tone: 'text-emerald-300' },
            ].map((item) => (
              <div key={item.label} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-5 space-y-1">
                <p className="text-xs text-[#B8A9C7]">{item.label}</p>
                <p className={`font-mono text-2xl font-bold tabular-nums ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Event Editor Modal */}
      {editorOpen && (
        <EventEditorModal
          existingEvent={editingEvent}
          existingTiers={editingTiers}
          defaultOrganizerName={FOUNDERS_NAMES}
          getIdToken={() => user.getIdToken()}
          onClose={() => setEditorOpen(false)}
          onSave={async (draft) => {
            await onSaveEvent(draft, editingEvent?.id, editingTiers);
            await audit(editingEvent ? 'event.update' : 'event.create', 'event', editingEvent?.id || 'new', `${editingEvent ? 'Updated' : 'Created'} event "${draft.title}"`);
            setEditorOpen(false);
            void loadAdminModules();
          }}
        />
      )}

      {/* Guided Event Postpone / Cancel / Archive Note Modal */}
      {statusModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="event-status-modal-title"
        >
          <form
            onSubmit={handleConfirmStatusModal}
            className="w-full max-w-lg bg-[#281035] border border-[#F3BF48]/50 shadow-2xl p-6 space-y-4"
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F3BF48]">
                Public Event Update · {statusModal.status.toUpperCase()}
              </p>
              <h2 id="event-status-modal-title" className="font-display text-2xl font-bold text-[#F6F1F8]">
                {statusModal.event.title}
              </h2>
              <p className="text-xs text-[#B8A9C7] mt-1">
                Affects{' '}
                <strong className="text-[#F6F1F8]">
                  {bookings.filter((b) => b.eventId === statusModal.event.id && b.status === 'confirmed').length}
                </strong>{' '}
                confirmed booking(s). Your note appears immediately on the event page, My Passes, and Digital Pass modal.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(statusModal.status === 'postponed'
                ? [
                    'Postponed due to weather forecast. Revised date will be announced soon; existing QR passes remain valid.',
                    'Rescheduled to avoid date conflict. Guests may keep valid passes or request refund per policy.',
                  ]
                : statusModal.status === 'cancelled'
                  ? [
                      'Cancelled due to unforeseen circumstances. Affected confirmed passes are eligible for full refund review.',
                      'Cancelled by venue/weather advisory. Contact support desk with booking code for refund updates.',
                    ]
                  : ['Event completed and archived for historical records.']
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setStatusModal((prev) => (prev ? { ...prev, note: preset } : prev))}
                  className="text-left text-[11px] border border-[#F3BF48]/30 bg-[#14091E] px-2.5 py-1.5 text-[#E3D9EC] hover:border-[#F3BF48] cursor-pointer"
                >
                  Use template: “{preset.slice(0, 52)}…”
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="ev-status-note-input" className="block text-xs text-[#B8A9C7] mb-1">
                Public Note (Reason, revised date / refund guidance — max 300 chars)
              </label>
              <textarea
                id="ev-status-note-input"
                rows={4}
                maxLength={300}
                value={statusModal.note}
                onChange={(e) => setStatusModal((prev) => (prev ? { ...prev, note: e.target.value } : prev))}
                placeholder="Write a clear explanation for guests & pass holders…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]"
              />
              <p className="text-[10px] font-mono text-[#9582AA] text-right mt-1">
                {statusModal.note.length}/300
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F6F1F8]/10">
              <button
                type="button"
                disabled={statusBusyId !== null}
                onClick={() => setStatusModal(null)}
                className="border border-[#F6F1F8]/20 px-4 py-2 text-xs text-[#E3D9EC] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={statusBusyId !== null}
                className="bg-[#F3BF48] text-[#14091E] px-5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {statusBusyId ? 'Updating…' : `Confirm ${statusModal.status.toUpperCase()}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Guided Booking Payment Refund / Reschedule Note Modal */}
      {bookingNoteModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-note-modal-title"
        >
          <form
            onSubmit={handleConfirmBookingNoteModal}
            className="w-full max-w-lg bg-[#281035] border border-[#F3BF48]/50 shadow-2xl p-6 space-y-4"
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F3BF48]">
                {bookingNoteModal.mode === 'cancel_refund'
                  ? 'Cancel Booking & Refund Note'
                  : bookingNoteModal.mode === 'mark_refunded'
                    ? 'Complete Refund & Note'
                    : 'Refund / Reschedule Note'}
              </p>
              <h2 id="booking-note-modal-title" className="font-display text-2xl font-bold text-[#F6F1F8]">
                {bookingNoteModal.booking.bookingCode} · {bookingNoteModal.booking.attendeeName}
              </h2>
              <p className="text-xs text-[#B8A9C7] mt-1">
                {bookingNoteModal.booking.eventTitle} ({formatINR(bookingNoteModal.booking.totalAmount)}) — note is shown directly to the customer in My Passes &amp; PDF pass.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'Refund approved in Preview Mode (no bank charge was collected).',
                'Refund initiated to original payment method; allow 5–7 business days.',
                'Pass rescheduled to revised event date. Same QR pass remains valid.',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBookingNoteModal((prev) => (prev ? { ...prev, note: preset } : prev))}
                  className="text-left text-[11px] border border-[#F3BF48]/30 bg-[#14091E] px-2.5 py-1.5 text-[#E3D9EC] hover:border-[#F3BF48] cursor-pointer"
                >
                  “{preset.slice(0, 48)}…”
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="bkg-note-input" className="block text-xs text-[#B8A9C7] mb-1">
                Note for Customer (max 300 chars)
              </label>
              <textarea
                id="bkg-note-input"
                rows={4}
                maxLength={300}
                value={bookingNoteModal.note}
                onChange={(e) => setBookingNoteModal((prev) => (prev ? { ...prev, note: e.target.value } : prev))}
                placeholder="Add payment refund reference, timeline, or reschedule details…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-xs text-[#F6F1F8]"
              />
              <p className="text-[10px] font-mono text-[#9582AA] text-right mt-1">
                {bookingNoteModal.note.length}/300
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F6F1F8]/10">
              <button
                type="button"
                disabled={savingBookingNote}
                onClick={() => setBookingNoteModal(null)}
                className="border border-[#F6F1F8]/20 px-4 py-2 text-xs text-[#E3D9EC] disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBookingNote}
                className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-5 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {savingBookingNote
                  ? 'Saving…'
                  : bookingNoteModal.mode === 'cancel_refund'
                    ? 'Cancel & Refund'
                    : bookingNoteModal.mode === 'mark_refunded'
                      ? 'Mark Refunded'
                      : 'Save Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QR Scanner Modal */}
      {scannerOpen && (
        <QrScannerModal
          bookings={bookings}
          events={events}
          onClose={() => setScannerOpen(false)}
          onLookupBookingByCode={onLookupBookingByCode}
          onAdminCancelRefund={async (b) => {
            setScannerOpen(false);
            setBookingNoteModal({ booking: b, mode: 'cancel_refund', note: b.refundNote || '' });
            return false;
          }}
          onUndoCheckIn={onUndoCheckIn}
          onDeleteBooking={onDeleteBooking}
          onCheckIn={async (id) => {
            await onCheckIn(id);
            await audit('booking.checkin', 'booking', id, `Checked in booking ${id} via QR scanner`);
          }}
          onCheckInSlot={
            onCheckInSlot
              ? async (id, slot) => {
                  const res = await onCheckInSlot(id, slot);
                  await audit('booking.checkin_slot', 'booking', id, `Checked in pass ${slot} for booking ${id} via QR scanner`);
                  return res;
                }
              : undefined
          }
          onUndoCheckInSlot={
            onUndoCheckInSlot
              ? async (id, slot) => {
                  const res = await onUndoCheckInSlot(id, slot);
                  await audit('booking.undo_slot', 'booking', id, `Reverted pass ${slot} for booking ${id} via QR scanner`);
                  return res;
                }
              : undefined
          }
        />
      )}

      {/* Delete / Deactivate Customer Confirmation Modal */}
      {deleteTargetUser && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-customer-title"
        >
          <div className="w-full max-w-lg bg-[#281035] border border-[#FF6B8B]/55 shadow-2xl p-6 space-y-4">
            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF6B8B]">
                High-Impact Admin Action
              </p>
              <h2 id="delete-customer-title" className="font-display text-2xl font-bold text-[#F6F1F8]">
                Delete / Deactivate Customer Account
              </h2>
            </div>

            <div className="bg-[#14091E] border border-[#F6F1F8]/12 p-3.5 text-xs space-y-1">
              <p className="text-[#F6F1F8] font-semibold">{deleteTargetUser.displayName}</p>
              <p className="text-[#E3D9EC]">{deleteTargetUser.email}</p>
              <p className="font-mono text-[10px] text-[#B8A9C7]">UID: {deleteTargetUser.uid}</p>
            </div>

            <div className="text-xs text-[#E3D9EC] space-y-2 leading-relaxed">
              <p>
                <strong>What happens immediately (enforced in Firestore):</strong> This account is
                marked <code className="font-mono text-[#FF6B8B]">deactivated</code>, any assigned
                Staff permissions are revoked immediately, access to dashboards/bookings/check-in is
                blocked in the app, and an immutable entry is saved in Audit Logs.
              </p>
              <p className="text-[#B8A9C7]">
                <strong>Records retained for compliance:</strong> Existing bookings, payment records,
                immutable consent records, and audit logs are preserved as required for financial
                and legal accountability.
              </p>
              <p className="text-[11px] text-[#F3BF48] bg-[#14091E] border border-[#F3BF48]/30 p-3">
                <strong>Honest Backend Note:</strong> Permanent deletion from Firebase
                Authentication, PII anonymization, and server-side refresh-token revocation require
                a backend Firebase Admin SDK endpoint (cannot run from a static browser app).
              </p>
            </div>

            <div>
              <label htmlFor="delete-user-confirm-input" className="block text-xs text-[#B8A9C7] mb-1">
                Type <strong className="text-[#FF6B8B] font-mono">DELETE</strong> to confirm:
              </label>
              <input
                id="delete-user-confirm-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/20 px-3 py-2 text-xs font-mono text-[#F6F1F8] focus:border-[#FF6B8B]"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => {
                  setDeleteTargetUser(null);
                  setDeleteConfirmText('');
                }}
                className="border border-[#F6F1F8]/20 px-4 py-2 text-xs text-[#E3D9EC] hover:border-[#F3BF48] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleConfirmDeleteUser()}
                className="bg-[#FF6B8B] hover:opacity-90 disabled:opacity-45 text-[#14091E] px-4 py-2 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                {deletingUser ? 'Deactivating…' : 'Confirm Delete / Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
