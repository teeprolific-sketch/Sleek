/**
 * Sleek core domain types.
 *
 * These types are the single source of truth for the trust rules. The mobile
 * app uses them for optimistic UI, and the backend must enforce the exact same
 * rules (see docs/BACKEND_CONTRACT.md). Amounts are whole Naira (NGN).
 */

export type ID = string;
export type ISODate = string;

export type Role = 'customer' | 'artisan' | 'seller' | 'rider' | 'admin';
export type ArtisanAccountType = 'individual' | 'team' | 'agency';

export type ThemeMode = 'white' | 'black' | 'blue';

// ---------------------------------------------------------------------------
// Categories / skills
// ---------------------------------------------------------------------------

export type RiskLevel = 'standard' | 'high';

/** The one upfront fee a customer pays before an artisan engages: set per trade by Sleek, changeable by the artisan. */
export type FeeType = 'booking' | 'consultancy' | 'inspection';

/** The kind of request a customer sends. The artisan decides which fee (if any) each kind needs. */
export type RequestKind = 'repair' | 'install' | 'project' | 'advice';

/** What the customer pays before anything happens, for one kind of request. */
export interface FeeRule {
  type: FeeType | 'none';
  amount: number;
  /** The fee is taken off the job price if the customer goes ahead. */
  credit?: boolean;
}

/** The artisan's own fees for one trade. booking 0 = no booking fee. Inspection/consultancy are prefills for the chat. */
export interface TradeFees {
  booking: number;
  inspection?: number;
  consultancy?: number;
  /** Fee before work, per kind of request. When set, it replaces the plain booking fee. */
  byKind?: Partial<Record<RequestKind, FeeRule>>;
}

export interface JobFee {
  id: ID;
  type: FeeType;
  /** The agreed amount (for the booking fee: the artisan's set amount). */
  amount: number;
  /** negotiating → unpaid (agreed) → held (in Sleek Protect Pay) → released (minus commission), or refunded. */
  status: 'negotiating' | 'unpaid' | 'held' | 'released' | 'refunded';
  /** In-chat negotiation for inspection / consultancy fees. */
  pool: PricePool;
  paidAt?: ISODate;
  reference?: string;
  releasedAt?: ISODate;
  commission?: number;
  toArtisan?: number;
  refundedAt?: ISODate;
  /** Set by the artisan's fee rules and paid before the chat opens (not negotiated). */
  upfront?: boolean;
  /** Taken off the job price if the customer goes ahead. */
  credit?: boolean;
  /** First reply from the artisan after the fee was paid (stops the 6-hour refund clock). */
  engagedAt?: ISODate;
  /** Customer cancelled while the fee was protected: half back to them, half kept by the artisan. */
  keptByArtisan?: number;
  refundedAmount?: number;
}

export type AuthProvider = 'phone' | 'google' | 'apple' | 'email';

export interface MaterialLine {
  name: string;
  qty: number;
  note?: string;
}

/**
 * Someone who vouches for an artisan, team, agency, seller or rider.
 * Phase 1: they read back an SMS code (the person can carry on with onboarding).
 * Phase 2: a private live link (valid 48 hours) where, on camera, they say their
 * full name, their occupation and answer one random question, then photograph
 * their physical ID. The Sleek team reviews it. No jobs, sales or deliveries
 * until the guarantor is verified.
 */
export type GuarantorCheck = 'not_sent' | 'link_sent' | 'submitted' | 'verified' | 'rejected';

export interface GuarantorSubmission {
  statedName: string;
  statedOccupation: string;
  /** Their home address, said on the video and typed (missing on old records). */
  statedAddress?: string;
  question: string;
  answer: string;
  videoSec: number;
  /** The recording (private storage; staff get a short-lived link to watch it). */
  videoUri?: string;
  /** For an under-18 professional: the parent or guardian confirmed their consent. */
  guardianConsent?: boolean;
  /** Liveness and face match between the live video and the ID photo. */
  livenessPassed: boolean;
  faceMatchScore: number;
  idType: string;
  idLast4: string;
  /** Photo of the physical ID (hard copy), taken with the Sleek camera. */
  idPhotoUri?: string;
  idPhotoOk: boolean;
  submittedAt: ISODate;
}

export interface Guarantor {
  name: string;
  phone: string;
  relationship: string;
  occupation: string;
  /** Phase 1 (SMS code). */
  status: 'pending' | 'confirmed';
  confirmedAt?: ISODate;
  /** Phase 2 (live link + ID). Missing on old records = not sent. */
  check?: GuarantorCheck;
  link?: { token: string; sentAt: ISODate; expiresAt: ISODate; openedAt?: ISODate };
  question?: string;
  submission?: GuarantorSubmission;
  reviewedAt?: ISODate;
  reviewedBy?: string;
  reviewNote?: string;
}

/** A policy the person agreed to, and which version. */
export interface PolicyConsent {
  policyId: string;
  version: string;
  at: ISODate;
}
export type JobSize = 'short' | 'normal' | 'large';

export interface Category {
  id: ID;
  name: string;
  group: string;
  icon: string; // Ionicons glyph name
  risk: RiskLevel;
  /** Typical job size; used for auto-release windows when nothing else applies. */
  defaultSize: JobSize;
  /** Suited to stacking many short, non-overlapping jobs in one day. */
  multiJobFriendly?: boolean;
  /** What the skill video must clearly show. */
  videoBrief: string;
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------

export type CheckStatus = 'not_started' | 'pending' | 'passed' | 'failed';

export interface IdentityVerification {
  /** Document check with the issuing authority (named `nin` for history: it covers every ID type). */
  nin: CheckStatus;
  /** Which document was used. Missing on older records = NIN. */
  idType?: string;
  idCountry?: string;
  /** Photo of the physical document (hard copy), taken in the Sleek camera. */
  docPhotoUri?: string;
  docPhotoOk?: boolean;
  ninLast4?: string; // never store the full NIN on device
  liveness: CheckStatus;
  faceMatch: CheckStatus;
  faceMatchScore?: number; // 0..1
  verifiedAt?: ISODate;
  fullNameOnRecord?: string;
  /** Reference to the live face check selfie, kept so the ID can be matched to the face later. */
  selfieRef?: string;
  /** One-way hash of the full NIN, used only to stop one NIN opening several accounts. */
  ninHash?: string;
  /** Failed NIN / face attempts. 3 failures lock self-service verification until Trust reviews it. */
  failedAttempts?: number;
  /** Instant checks pass first; the Trust team audits afterwards and can revoke. */
  postReview?: PostReview;
}

export type PostReview = 'pending' | 'confirmed' | 'revoked';

export type SkillVerificationStatus =
  | 'not_started'
  | 'submitted' // video uploaded, automated checks running
  | 'in_review' // waiting for human review (always for high-risk skills)
  | 'approved'
  | 'rejected'
  | 'needs_more'; // reviewer requested another video

export interface SkillVideo {
  id: ID;
  uri: string;
  durationSec: number;
  /** Recorded live in the Sleek camera; false = a video they posted from their phone (face must show, the Sleek team checks it). */
  recordedInApp: boolean;
  livenessPassed: boolean;
  faceMatchScore: number; // 0..1 vs. the identity selfie
  recordedAt: ISODate;
  /** Device integrity hash computed at capture time. */
  captureHash: string;
}

/** One proof-of-work photo: the artisan themselves, face visible, doing the work. Taken in the Sleek camera. */
export interface SkillPhoto {
  id: ID;
  uri: string;
  takenInApp: true;
  /** A face was found in the photo… */
  faceVisible: boolean;
  /** …and it matches the verified identity (0..1). */
  faceMatchScore: number;
  takenAt: ISODate;
  captureHash: string;
}

export interface SkillVerification {
  categoryId: ID;
  status: SkillVerificationStatus;
  /** Proof of work: 3–6 photos of the artisan at work (face visible). Replaces skill videos. */
  photos?: SkillPhoto[];
  /** Older records: proof-of-work video. */
  video?: SkillVideo;
  /** Reviewer quality score 0..5 of the proof of work. */
  qualityScore?: number;
  reviewerNote?: string;
  submittedAt?: ISODate;
  decidedAt?: ISODate;
  /** Extra evidence required for high-risk trades (e.g. COREN/NABTEB certificate). */
  certificateRequired?: boolean;
  certificateProvided?: boolean;
  /** Photo of the trade certificate/licence, captured in-app (high-risk trades). */
  certificate?: CapturedMedia;
  /** Older records: approved instantly, then audited. New videos are reviewed before approval. */
  postReview?: PostReview;
  /** The Sleek team reviews every skill video within 24 hours of submission. */
  reviewDueAt?: ISODate;
  reviewedBy?: string;
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

export interface Address {
  label: string;
  line1: string;
  area: string;
  city: string;
  state: string;
  landmark?: string;
  /** Exact point from the maps provider, when known (otherwise the area centre is used). */
  lat?: number;
  lng?: number;
}

export interface Customer {
  id: ID;
  role: 'customer';
  name: string;
  phone: string;
  area: string;
  city: string;
  addresses: Address[];
  joinedAt: ISODate;
  /** Date of birth (YYYY-MM-DD). Nobody under 16 can use Sleek; 16–17-year-olds get extra protections. */
  dateOfBirth?: string;
  identity?: IdentityVerification;
  /** Customers aged 16–17: the parent or guardian who consented (told by SMS). */
  guardian?: { name: string; phone: string; consentAt: ISODate };
  /** Saved / favourite artisans. */
  favourites?: ID[];
  prefs?: MatchingPrefs;
  /** Ratings artisans gave this customer (two-way reviews). */
  customerStats?: CustomerStats;
  /** Someone the customer can share live job details with in an emergency. */
  trustedContact?: { name: string; phone: string };
  /** Sleek credit (referral rewards), usable on Sleek Services. */
  credit?: number;
  referralCode?: string;
  email?: string;
  suspended?: boolean;
  suspendedReason?: string;
  authProvider?: AuthProvider;
  consents?: PolicyConsent[];
  phoneVerified?: boolean;
  emailVerified?: boolean;
  /** Personal (default) or Family account. No ID check needed for either: a profile photo is enough. */
  accountKind?: 'personal' | 'family';
  /** Profile photo, taken in the Sleek camera at sign-up. */
  photoUri?: string;
  /** Family accounts: up to 30 members. */
  family?: FamilyMember[];
}

/** Someone on a family account. By default the head approves every booking they make. */
export interface FamilyMember {
  id: ID;
  name: string;
  relation: string;
  phone?: string;
  /** The family head must approve each booking this member makes (default true). */
  needsApproval: boolean;
  addedAt: ISODate;
}

export type GenderPreference = 'any' | 'female' | 'male';

export interface MatchingPrefs {
  genderPreference: GenderPreference;
  minRating: number; // 0 = any
  trustedOnly: boolean;
  maxDistanceKm: number | null;
  availableToday: boolean;
  priceMin?: number;
  priceMax?: number;
}

export interface CustomerStats {
  ratingCount: number;
  professionalismSum: number;
  claritySum: number;
  paymentSum: number;
}

export interface Worker {
  id: ID;
  name: string;
  /** Workers in teams/agencies are individually verified. */
  identity: IdentityVerification;
  skills: SkillVerification[];
  active: boolean;
  avatarColor: string;
  /** Supervisors can accept jobs and manage the shared calendar. */
  role?: 'member' | 'supervisor';
  joinedAt?: ISODate;
  /** Internal note from the owner (not shown to customers). */
  ownerNote?: string;
}

export interface TrustStats {
  completedJobs: number;
  cancelledByArtisan: number;
  disputesOpened: number;
  disputesLost: number;
  ruleViolations: number;
  lastViolationAt?: ISODate;
  ratingSum: number;
  ratingCount: number;
  onTimeRate: number; // 0..1
  /** Typical minutes from a new request to the artisan accepting it (rolling average). */
  responseMinutes?: number;
}

export interface Artisan {
  id: ID;
  role: 'artisan';
  accountType: ArtisanAccountType;
  businessName?: string;
  name: string;
  phone: string;
  bio: string;
  area: string;
  city: string;
  yearsExperience: number;
  /** Online/offline switch controlled by the artisan. */
  online: boolean;
  identity: IdentityVerification;
  skills: SkillVerification[];
  /** Starting prices per category (guide only — real price agreed in Price Pool). */
  startingPrices: Record<ID, number>;
  stats: TrustStats;
  /** For team/agency accounts. Individuals have a single implicit worker = themselves. */
  workers: Worker[];
  /** Team/Agency: shared calendar (all workers visible to admins) or individual. */
  calendarMode?: 'shared' | 'individual';
  /** Weekly working hours, 0 = Sunday. */
  workingHours: Record<number, { start: number; end: number } | null>;
  joinedAt: ISODate;
  /** Date of birth (YYYY-MM-DD). Nobody under 16 can use Sleek; 16–17-year-olds get extra protections. */
  dateOfBirth?: string;
  avatarColor: string;
  payoutAccount?: PayoutAccount;
  payoutSchedule?: PayoutSchedule;
  gender?: 'female' | 'male';
  /** Days/periods the artisan is not taking jobs (holiday, sick, travel). */
  timeOff?: TimeOff[];
  referralCode?: string;
  /** Team/Agency business details collected in the dedicated onboarding flow. */
  business?: BusinessDetails;
  /** Verified email: used for verification results and important account notices. */
  email?: string;
  suspended?: boolean;
  suspendedReason?: string;
  /** The artisan's own fees per trade. */
  fees?: Record<ID, TradeFees>;
  authProvider?: AuthProvider;
  guarantor?: Guarantor;
  /** Set when every onboarding check has passed; the dashboard opens only then. */
  activatedAt?: ISODate;
  /** Last reminder to finish verification (after the first transaction, until the ID and the rest are done). */
  starterRemindedAt?: ISODate;
  /** Listings made on Sleek Services: the first one counts as the first transaction, like a first job. */
  listingsMade?: number;
  consents?: PolicyConsent[];
  phoneVerified?: boolean;
  emailVerified?: boolean;
  /** Profile photo, cover, colour theme, tagline and a portfolio of work (photos and videos). */
  shop?: ShopProfile;
}

/** The artisan's online shop window: how their profile looks to customers. */
export type ShopTheme = 'sky' | 'ocean' | 'royal' | 'teal' | 'forest' | 'sunset' | 'rose' | 'violet' | 'gold' | 'midnight';

export interface PortfolioItem {
  id: ID;
  kind: 'photo' | 'video';
  /** Taken with the Sleek camera, or proof-of-work from a Sleek job. */
  uri: string;
  caption: string;
  categoryId?: ID;
  durationSec?: number;
  at: ISODate;
  /** Came from the proof of work of a completed Sleek job. */
  fromJobId?: ID;
}

export interface ShopProfile {
  photoUri?: string;
  coverUri?: string;
  theme?: ShopTheme;
  tagline?: string;
  portfolio: PortfolioItem[];
}

export interface TimeOff {
  id: ID;
  start: ISODate;
  end: ISODate;
  reason: string;
}

export interface BusinessDetails {
  cacNumber?: string; // CAC registration (asked of teams and agencies)
  /** Not registered with CAC yet: allowed, but flagged for the Trust team. */
  cacPending?: boolean;
  serviceAreas: string[];
  teamSize: number;
  completedOnboarding: boolean;
}

export interface PayoutSchedule {
  /** manual = withdraw when you want; daily/weekly = automatic sweep of the available balance. */
  mode: 'manual' | 'daily' | 'weekly';
  weekday?: number; // 0..6 for weekly
  minimum: number; // don't auto-pay below this amount
  lastAutoPayoutAt?: ISODate;
}

export interface PayoutAccount {
  bankName: string;
  accountNumberLast4: string;
  accountName: string;
  verified: boolean;
}

export interface Admin {
  id: ID;
  role: 'admin';
  name: string;
  phone: string;
}

/** Sells products or rents out equipment on Sleek Services. Verified like artisans (NIN + face). */
export interface Seller {
  id: ID;
  role: 'seller';
  name: string;
  businessName: string;
  phone: string;
  email: string;
  area: string;
  city: string;
  joinedAt: ISODate;
  /** Date of birth (YYYY-MM-DD). Nobody under 16 can use Sleek; 16–17-year-olds get extra protections. */
  dateOfBirth?: string;
  identity: IdentityVerification;
  cacNumber?: string;
  /** Becomes true the moment identity verification passes. */
  storeLive: boolean;
  avatarColor: string;
  payoutAccount?: PayoutAccount;
  suspended?: boolean;
  suspendedReason?: string;
  authProvider?: AuthProvider;
  guarantor?: Guarantor;
  activatedAt?: ISODate;
  consents?: PolicyConsent[];
  /** True when the seller says they aren't registered with CAC yet (allowed, but flagged for review). */
  cacPending?: boolean;
  /** The seller's own delivery fee per order (naira). Sleek sets no delivery price; 0 or unset means free delivery. */
  deliveryFee?: number;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  /** Shops opened from a customer, artisan, team or agency profile: the owner's account id. (Anyone can list on Sleek Services.) */
  ownerId?: ID;
}

/** Sleek Services delivery partner (rider or driver). */
export interface Courier {
  id: ID;
  role: 'rider';
  /** The customer or artisan account this delivery profile belongs to (one person, one account, one ID check). */
  ownerId?: ID;
  name: string;
  phone: string;
  email: string;
  area: string;
  city: string;
  joinedAt: ISODate;
  /** Date of birth (YYYY-MM-DD). Nobody under 16 can use Sleek; 16–17-year-olds get extra protections. */
  dateOfBirth?: string;
  identity: IdentityVerification;
  guarantor?: Guarantor;
  vehicle?: { type: 'motorbike' | 'car' | 'van' | 'bicycle'; plate: string; licence: string };
  online: boolean;
  activatedAt?: ISODate;
  consents?: PolicyConsent[];
  payoutAccount?: PayoutAccount;
  avatarColor: string;
  rating: number;
  deliveries: number;
  suspended?: boolean;
  suspendedReason?: string;
  authProvider?: AuthProvider;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

export type User = Customer | Artisan | Seller | Courier | Admin;

// ---------------------------------------------------------------------------
// Support, email, provider log
// ---------------------------------------------------------------------------

export type TicketStatus = 'open' | 'waiting_on_you' | 'resolved';
export type TicketCategory = 'payment' | 'job' | 'order' | 'account' | 'verification' | 'safety' | 'other';

export interface TicketMessage {
  id: ID;
  from: 'user' | 'agent' | 'system';
  name?: string;
  text: string;
  at: ISODate;
}

export interface SupportTicket {
  id: ID;
  userId: ID;
  userRole: 'customer' | 'artisan' | 'seller';
  subject: string;
  category: TicketCategory;
  jobId?: ID;
  orderId?: ID;
  status: TicketStatus;
  priority: 'normal' | 'high' | 'urgent';
  assignedTo?: string;
  /** Language the user wants replies in (en, pcm, yo, ha, ig). */
  language?: string;
  messages: TicketMessage[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface EmailMessage {
  id: ID;
  to: string;
  userId?: ID;
  subject: string;
  body: string;
  at: ISODate;
}

export type ProviderKey = 'payments' | 'identity' | 'sms' | 'email' | 'maps' | 'storage' | 'vision';

/** A record of each call to an outside provider (simulated in demo builds). */
export interface ProviderEvent {
  id: ID;
  provider: ProviderKey;
  action: string;
  summary: string;
  ok: boolean;
  at: ISODate;
}

/** Platform settings the admin console can change. */
export interface PlatformConfig {
  commissionRate: number;
  offAppStrikesToSuspend: number;
  autoReleaseHours: { short: number; normal: number; large: number };
  protectionDays: number;
  protectionCap: number;
  /** Retired: sellers now set their own delivery fee (Section 1a). Kept so old saved settings still load. */
  deliveryFee?: number;
  /** Sleek's fee type per trade, overriding the built-in default. */
  tradeFeeTypes?: Record<ID, FeeType>;
  /** Most an artisan can charge before work, per fee type (naira). */
  feeCaps?: Partial<Record<FeeType, number>>;
}

// ---------------------------------------------------------------------------
// Jobs, price pool, escrow
// ---------------------------------------------------------------------------

export interface TimeWindow {
  start: ISODate;
  end: ISODate;
}

export type OfferStatus = 'pending' | 'accepted' | 'superseded' | 'withdrawn';

export interface PriceOffer {
  id: ID;
  by: 'customer' | 'artisan';
  amount: number;
  note?: string;
  at: ISODate;
  status: OfferStatus;
}

export interface PricePool {
  offers: PriceOffer[];
  locked?: { amount: number; lockedAt: ISODate; offerId: ID };
}

export type JobStatus =
  | 'requested' // customer sent request, negotiating in chat
  | 'price_agreed' // price locked, waiting for customer to fund escrow
  | 'funded' // escrow funded, location disclosed, waiting for scheduled time  → "Upcoming"
  | 'in_progress' // artisan has started → "On Job"
  | 'proof_submitted' // proof of work uploaded → "Pending Approval"
  | 'completed' // money released
  | 'disputed' // → "In Dispute"
  | 'resolved' // dispute resolved by Sleek
  | 'cancelled'
  | 'declined';

export type EscrowState = 'none' | 'held' | 'released' | 'refunded' | 'partially_refunded' | 'frozen';

export interface Escrow {
  state: EscrowState;
  amount: number;
  fundedAt?: ISODate;
  paymentRef?: string;
  releasedAt?: ISODate;
  releasedToArtisan?: number;
  commission?: number;
  refundedToCustomer?: number;
  releaseReason?: 'customer_approved' | 'auto_release' | 'dispute_resolution';
}

export interface ProofOfWork {
  photos: CapturedMedia[];
  note: string;
  submittedAt: ISODate;
  autoReleaseAt: ISODate;
}

/**
 * An artisan's trade that isn't on Sleek's list ("Other"). Sleek reviews it, can
 * edit the name, description and group, and approves it: the trade then goes
 * live for everyone and the artisan is verified for it.
 */
export interface TradeRequest {
  id: ID;
  artisanId: ID;
  workerId?: ID;
  name: string;
  description: string;
  group: string;
  photos: SkillPhoto[];
  /** Certificate, licence or other accreditation (optional). */
  certificate?: CapturedMedia;
  status: 'in_review' | 'approved' | 'rejected';
  submittedAt: ISODate;
  decidedAt?: ISODate;
  reviewedBy?: string;
  reviewerNote?: string;
  /** The live trade, once approved. */
  categoryId?: ID;
}

/** A trade Sleek added from an approved request. */
export interface CustomTrade {
  category: Category;
  description: string;
  keywords: string[];
  requestId?: ID;
  approvedAt: ISODate;
  approvedBy: string;
}

export interface CapturedMedia {
  id: ID;
  uri: string;
  purpose: UploadPurpose;
  capturedAt: ISODate;
  /** Every controlled upload is logged with who, what for, and when. */
  loggedBy: ID;
}

export type UploadPurpose =
  | 'issue_photo' // customer: "Upload photo of the issue"
  | 'site_before' // artisan: before starting
  | 'proof_of_work' // artisan: after finishing
  | 'dispute_evidence'
  | 'delivery_confirmation'
  | 'certificate'
  | 'id_document' // the physical ID card / passport (hard copy), for anyone verifying
  | 'portfolio' // a photo of work for the shop page
  | 'profile_photo'
  | 'cover_photo'
  | 'skill_proof' // artisan: themselves at work, face visible (skill verification)
  | 'arrival_selfie'; // artisan: live selfie at the customer's door, before work

export interface JobTimelineEvent {
  at: ISODate;
  label: string;
  by: 'customer' | 'artisan' | 'system' | 'admin' | 'ugent';
}

export interface Review {
  id: ID;
  jobId: ID;
  artisanId: ID;
  customerName: string;
  rating: number; // 1..5
  comment: string;
  categoryId: ID;
  at: ISODate;
}

export interface Job {
  id: ID;
  customerId: ID;
  artisanId: ID;
  /** For team/agency jobs: which verified worker is assigned. */
  workerId?: ID;
  categoryId: ID;
  title: string;
  description: string;
  window: TimeWindow;
  /** Disclosed to the artisan ONLY when escrow is held. */
  address: Address;
  size: JobSize;
  status: JobStatus;
  pricePool: PricePool;
  escrow: Escrow;
  issuePhotos: CapturedMedia[];
  proof?: ProofOfWork;
  disputeId?: ID;
  reviewId?: ID;
  cancellation?: CancellationRecord;
  createdAt: ISODate;
  updatedAt: ISODate;
  timeline: JobTimelineEvent[];
  /** Set when the booking was initiated by Ugent on the user's behalf. */
  origin: 'app' | 'ugent' | 'match';
  /** Booking fee (before chat) and any inspection / consultancy fees agreed in chat. */
  fees?: JobFee[];
  inspectedAt?: ISODate;
  /** The artisan accepted the request; the chat can open. */
  acceptedAt?: ISODate;
  /** The customer's voice note describing the problem. */
  voiceNote?: { uri: string; durationSec: number; transcript?: string };
  /** Sleek AI's view of which fee the problem needs. */
  feeSuggestion?: { type: 'inspection' | 'consultancy' | 'none'; reason: string };
  /** Materials the artisan listed for the customer to buy. */
  materials?: MaterialLine[];
  /** Artisan tapped "I'm on my way". */
  enRouteAt?: ISODate;
  /** The customer was told the pro is almost there (once per trip). */
  arrivingNotifiedAt?: ISODate;
  /** The pro's latest position, kept only while they're on the way (cleared when work starts). */
  live?: { lat: number; lng: number; heading?: number; at: ISODate };
  startedAt?: ISODate;
  extensions?: ExtensionRequest[];
  tip?: { amount: number; at: ISODate; reference: string };
  /** The artisan's rating of the customer (two-way reviews). */
  customerReviewId?: ID;
  safetyAlertIds?: ID[];
  guaranteeClaimId?: ID;
  /** The kind of request; picks the artisan's fee before work. */
  requestKind?: RequestKind;
  /** Working days for jobs that run over several days (1 = same day). */
  days?: number;
  dayUpdates?: DayUpdate[];
  /** Paying in parts (big jobs). Absent = paid in full. */
  payPlan?: PayPlan;
  /** Who meets the artisan, the door code, and the artisan's check-in at the door. */
  arrival?: ArrivalCheck;
  /** Nobody met the artisan at the door: how the money was settled, and any appeal. */
  noShow?: NoShowRecord;
}

/** Who meets the artisan at the door. */
export type MeetBy = 'me' | 'someone' | 'remote';

/**
 * Arrival check, before any work starts: the artisan checks in at the address (location),
 * takes a live selfie matched to their verified ID, then enters the customer's 4-digit door
 * code (or the customer lets them start from their phone).
 */
export interface ArrivalCheck {
  meet: MeetBy;
  /** "Someone else": the person who meets the artisan. They get the code by SMS. */
  contact?: { name: string; phone: string; familyMemberId?: ID };
  /** 4 digits, shown only to the customer (and sent to the contact). */
  code: string;
  codeSentAt?: ISODate;
  arrivedAt?: ISODate;
  /** Where the artisan checked in. distanceKm is null when the address couldn't be placed on the map. */
  location?: { lat: number; lng: number; distanceKm: number | null; at: ISODate };
  /** The live selfie and its match against the verified ID (the assigned worker's on team jobs). */
  selfie?: { uri: string; score: number; passed: boolean; at: ISODate; workerId?: ID; tries: number };
  wrongCodes: number;
  /** Blocked: support was alerted and must clear it. */
  lockedAt?: ISODate;
  lockReason?: 'codes' | 'face' | 'not_them';
  alertId?: ID;
  clearedAt?: ISODate;
  clearedBy?: 'code' | 'customer' | 'support';
  /** The artisan reported nobody at the door; the 30-minute wait started. */
  nobodyAt?: ISODate;
  noShowReadyNotified?: boolean;
  /** The customer said they're running late (once per job): the artisan waits this much longer. */
  late?: { minutes: number; at: ISODate };
}

export interface NoShowRecord {
  at: ISODate;
  /** When the artisan reported nobody at the door. */
  waitedFrom: ISODate;
  /** Booking / inspection fee that went to the artisan (before commission). */
  feeToArtisan: number;
  /** Trip payment from the job money (before commission). */
  tripToArtisan: number;
  /** What the artisan received after commission. */
  artisanNet: number;
  refunded: number;
  /**
   * The artisan's no-show money (fees released at close + trip, after commission) stays in
   * Sleek Protect Pay for the 14-day appeal window, then is paid out, or returned if the appeal wins.
   * Missing on old records: paid straight away.
   */
  payout?: { amount: number; status: 'held' | 'paid' | 'returned'; releaseAt: ISODate; paidAt?: ISODate; feeIds: ID[] };
  appeal?: {
    text: string;
    evidence: CapturedMedia[];
    at: ISODate;
    status: 'open' | 'upheld' | 'reversed';
    decidedAt?: ISODate;
    by?: string;
    note?: string;
    /** Returned to the customer when the appeal succeeds. */
    returned?: number;
  };
}

/** One part of a job paid in parts. Each part is protected before its stage of work starts. */
export interface PayPart {
  id: ID;
  /** 1-based. */
  n: number;
  amount: number;
  /** due → held (in Sleek Protect Pay) → released to the artisan, or refunded. */
  status: 'due' | 'held' | 'released' | 'refunded';
  paidAt?: ISODate;
  reference?: string;
  /** The artisan finished this stage and asked for the next part. */
  askedAt?: ISODate;
  askNote?: string;
  /** Reminders sent while the next part is unpaid (the last one is Sleek following up). */
  reminders?: number;
  releasedAt?: ISODate;
  toArtisan?: number;
  commission?: number;
}

export interface PayPlan {
  parts: PayPart[];
  chosenAt: ISODate;
}

/** A daily progress update on a job that runs over several days. */
export interface DayUpdate {
  id: ID;
  day: number;
  at: ISODate;
  note: string;
  photo?: CapturedMedia;
}

export interface ExtensionRequest {
  id: ID;
  extraMinutes: number;
  newEnd: ISODate;
  reason: string;
  status: 'pending' | 'approved' | 'declined';
  at: ISODate;
  decidedAt?: ISODate;
}

export interface CustomerReview {
  id: ID;
  jobId: ID;
  customerId: ID;
  artisanId: ID;
  professionalism: number; // 1..5
  clarity: number; // 1..5 — was the job described clearly?
  payment: number; // 1..5 — paid promptly, approved fairly
  comment: string;
  at: ISODate;
}

export type SafetyAlertKind = 'sos' | 'unsafe' | 'emergency_call' | 'shared_with_contact' | 'arrival_check';

export interface SafetyAlert {
  id: ID;
  userId: ID;
  role: 'customer' | 'artisan';
  jobId?: ID;
  kind: SafetyAlertKind;
  note: string;
  at: ISODate;
  status: 'open' | 'acknowledged' | 'resolved';
  handledBy?: ID;
  handledAt?: ISODate;
}

export interface GuaranteeClaim {
  id: ID;
  jobId: ID;
  customerId: ID;
  details: string;
  evidence: CapturedMedia[];
  status: 'submitted' | 'approved' | 'declined';
  at: ISODate;
  payout?: number;
}

export interface Referral {
  id: ID;
  code: string;
  referrerId: ID;
  refereeId: ID;
  refereeName: string;
  refereeRole: 'customer' | 'artisan';
  status: 'pending' | 'qualified';
  reward: number;
  at: ISODate;
  qualifiedAt?: ISODate;
}

export interface AdminNote {
  id: ID;
  targetType: 'user' | 'job' | 'dispute' | 'safety';
  targetId: ID;
  by: ID;
  text: string;
  at: ISODate;
}

export type NotificationCategory =
  | 'job_requests'
  | 'price_offers'
  | 'escrow'
  | 'job_progress'
  | 'proof'
  | 'payments'
  | 'disputes'
  | 'safety'
  | 'reviews'
  | 'verification'
  | 'orders'
  | 'referrals'
  | 'promotions'
  | 'messages'
  | 'system';

export interface NotificationPrefs {
  enabled: Partial<Record<NotificationCategory, boolean>>;
  quietHours: { enabled: boolean; start: number; end: number };
}

export interface CancellationRecord {
  by: 'customer' | 'artisan' | 'admin';
  reason: string;
  at: ISODate;
  refundAmount: number;
  artisanCompensation: number;
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export type MessageKind = 'text' | 'system' | 'price' | 'media' | 'fee' | 'materials' | 'voice' | 'price_check';

export interface ChatMessage {
  id: ID;
  jobId: ID;
  from: 'customer' | 'artisan' | 'system';
  kind: MessageKind;
  text: string;
  at: ISODate;
  media?: CapturedMedia;
  offerId?: ID;
  /** For 'fee' messages: which fee and which offer in its pool. */
  feeId?: ID;
  materials?: MaterialLine[];
  voice?: { durationSec: number; transcript?: string };
  /** For 'price_check' messages: Sleek's usual-price warning when an offer is well above the range. */
  priceCheck?: { amount: number; low: number; high: number; place: string; trade: string; overPct: number };
}

export type ViolationType = 'phone_number' | 'email' | 'off_app' | 'link' | 'off_app_payment';

export interface RuleViolation {
  id: ID;
  userId: ID;
  role: 'customer' | 'artisan';
  jobId: ID;
  types: ViolationType[];
  /** Redacted excerpt kept for admin review. */
  excerpt: string;
  at: ISODate;
  reviewed: boolean;
}

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

export type DisputeReason =
  | 'not_completed'
  | 'poor_quality'
  | 'no_show'
  | 'damage'
  | 'overcharge_request'
  | 'other';

export type DisputeStatus = 'open' | 'under_review' | 'resolved';
export type DisputeOutcome = 'release_to_artisan' | 'refund_customer' | 'split';

export interface Dispute {
  id: ID;
  jobId: ID;
  openedBy: 'customer' | 'artisan';
  reason: DisputeReason;
  details: string;
  evidence: CapturedMedia[];
  status: DisputeStatus;
  openedAt: ISODate;
  artisanResponse?: string;
  resolution?: {
    outcome: DisputeOutcome;
    artisanShare: number; // 0..1 of escrow amount (before commission)
    note: string;
    by: ID;
    at: ISODate;
  };
}

// ---------------------------------------------------------------------------
// Sleek Services (shop & rentals)
// ---------------------------------------------------------------------------

export type ServiceItemKind = 'product' | 'rental';

export interface ServiceItem {
  id: ID;
  kind: ServiceItemKind;
  name: string;
  group: string;
  icon: string;
  price: number; // product: per unit, rental: per day
  listPrice?: number; // to show discount
  unit: string;
  description: string;
  vendor: string;
  vendorArea: string;
  stock: number;
  /** The Sleek Services seller who listed it (seed items belong to demo sellers). */
  sellerId?: ID;
  /** live = visible in the shop; unlisted = hidden by the seller or by Sleek. */
  status?: 'live' | 'unlisted';
  deposit?: number; // rentals: refundable deposit
  relatedCategoryIds: ID[];
  /** The seller's own photo of the item (every new listing has one). Seed items use the photo library (item.<id>). */
  photo?: string;
}

export interface CartLine {
  itemId: ID;
  qty: number;
  rentalDays?: number;
  rentalStart?: ISODate;
}

export type DeliveryTarget = 'customer' | 'artisan';
export type OrderStatus = 'placed' | 'confirmed' | 'dispatched' | 'delivered' | 'returned' | 'cancelled';

export interface Order {
  id: ID;
  userId: ID;
  lines: CartLine[];
  subtotal: number;
  deposit: number;
  deliveryFee: number;
  total: number;
  deliverTo: DeliveryTarget;
  deliveryAddress: string;
  /** If linked to a booked job (materials for that job). */
  jobId?: ID;
  status: OrderStatus;
  placedAt: ISODate;
  timeline: { at: ISODate; label: string }[];
  eta?: ISODate;
  /** The Sleek rider delivering it. Their number is shown only after payment. */
  rider?: Rider;
  confirmedAt?: ISODate;
  assignedAt?: ISODate;
  pickedUpAt?: ISODate;
  deliveredAt?: ISODate;
  /** Demo: a simulated rider who moves the order along on their own. */
  riderAuto?: boolean;
}

export interface Rider {
  id: ID;
  name: string;
  phone: string;
  bike: string;
  plate: string;
  rating: number;
}

// ---------------------------------------------------------------------------
// Notifications / payouts
// ---------------------------------------------------------------------------

export interface AppNotification {
  id: ID;
  userId: ID;
  title: string;
  body: string;
  at: ISODate;
  read: boolean;
  link?: string;
  category?: NotificationCategory;
  /** Delivered to the inbox only (muted by the user's preferences or quiet hours). */
  silent?: boolean;
}

export interface Payout {
  id: ID;
  artisanId: ID;
  amount: number;
  status: 'processing' | 'paid' | 'failed';
  requestedAt: ISODate;
  paidAt?: ISODate;
}

export interface LedgerEntry {
  id: ID;
  artisanId: ID;
  jobId?: ID;
  type: 'escrow_release' | 'payout' | 'cancellation_fee' | 'tip' | 'referral_bonus' | 'payout_reversal' | 'fee_release' | 'delivery_fee' | 'sale' | 'no_show_reversal' | 'no_show_payout';
  amount: number; // positive credit, negative debit
  at: ISODate;
  note: string;
}

