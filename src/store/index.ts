import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { category, categoryName, CATEGORIES, CATEGORY_GROUPS, defaultFeeType, makeTrade, registerTrade, tradeIdFor } from '../data/categories';
import { registerTradeInfo } from '../data/tradeInfo';
import { directoryArtisans, directoryReviews, PRISTINE } from '../data/directory';
import { demoShop, MAX_PORTFOLIO, MAX_PORTFOLIO_VIDEO_SEC } from '../data/shop';
import { stateOf } from '../data/locations';
import { checkGuarantorSubmission, linkExpiresAt, pickQuestion } from '../domain/guarantor';
import { checkDocPhoto, cleanIdNumber, idSummary, idType as idTypeInfo, validateIdNumber, type IdTypeId } from '../domain/idDocuments';
import { canWork, proGateOf, readyForWork, workBlockers } from '../domain/activation';
import { CUSTOMER_FACE_CHECK, customerNeedsFaceCheck, faceChecked, idChecked, LIST_NEEDS_ID, proTransactions, PRO_LOCKED, PRO_NOT_TAKING, STARTER_REMIND_HOURS, STARTER_TRANSACTIONS, starterMessage, todoList } from '../domain/starter';
import { reviewDueAt } from '../domain/verification';
import type { Lang } from '../i18n';
import { supportAgent, supportCopy } from '../i18n/support';
import { addressFollowsSaved, addressProblem, isPlaceholderAddress, MAX_ADDRESSES, PLACEHOLDER_LINE, pinProblem, sameAddress } from '../domain/address';
import { ageProblem, clampMinorHours, GUARDIAN_RELATIONSHIP, isMinor, minorExtensionProblem, minorHoursProblem, tradeAllowedFor } from '../domain/age';
import {
  DEMO_ADMIN_ID,
  DEMO_ARTISAN_ID,
  DEMO_CUSTOMER_ID,
  DEMO_SELLER_ID,
  DEMO_RIDER_ID,
  RIDERS,
  seedCouriers,
  SEED_ADMIN,
  seedProducts,
  seedSellers,
  seedArtisans,
  seedCustomers,
  seedJobs,
  seedCustomerReviews,
  seedDisputes,
  seedReviews,
} from '../data/seed';
import { validateCustomerReview } from '../domain/customerRating';
import { extensionClashes, pendingExtension, validateExtension } from '../domain/extensions';
import { DEFAULT_PREFS } from '../domain/matching';
import { categoryFromLink, DEFAULT_NOTIFICATION_PREFS, shouldPush } from '../domain/notifications';
import { amountsIn, priceCheck, priceRange } from '../domain/priceGuide';
import { autoPayoutDue, DEFAULT_SCHEDULE } from '../domain/payouts';
import { protectionCover, protectionEligible, protectionWindow } from '../domain/protection';
import { makeReferralCode, referralQualifies, REFERRAL_REWARD, WELCOME_REWARD } from '../domain/referrals';
import { canMarkEnRoute } from '../domain/timeline';
import { validateTip } from '../domain/tips';
import { bookableFor, freeWorkersFor, workerFreeFor, workerSkillApproved } from '../domain/availability';
import * as Esc from '../domain/escrow';
import { moderateMessage, type ModerationResult } from '../domain/moderation';
import { MAX_FAMILY_MEMBERS } from '../domain/customerTrust';
import * as Pool from '../domain/pricePool';
import { isTrusted } from '../domain/trust';
import type {
  Address,
  PayPart,
  CustomTrade,
  TradeRequest,
  DayUpdate,
  FeeRule,
  RequestKind,
  Admin,
  Guarantor,
  ShopProfile,
  AdminNote,
  AppNotification,
  BusinessDetails,
  CustomerReview,
  GuaranteeClaim,
  MatchingPrefs,
  NotificationCategory,
  NotificationPrefs,
  PayoutSchedule,
  Referral,
  SafetyAlert,
  SafetyAlertKind,
  TimeOff,
  Worker as WorkerT,
  Artisan,
  ArtisanAccountType,
  CapturedMedia,
  CartLine,
  ChatMessage,
  Customer,
  DeliveryTarget,
  Dispute,
  DisputeReason,
  ID,
  Job,
  LedgerEntry,
  Order,
  Payout,
  PayoutAccount,
  Review,
  Role,
  RuleViolation,
  SkillPhoto,
  SkillVerification,
  FamilyMember,
  ThemeMode,
  TimeWindow,
  UploadPurpose,
  User,
  Worker,
  EmailMessage,
  PlatformConfig,
  ProviderEvent,
  ProviderKey,
  Seller,
  ServiceItem,
  SupportTicket,
  TicketCategory,
  IdentityVerification,
  TradeFees,
  MaterialLine,
  MeetBy,
  JobFee,
  Courier,
  AuthProvider,
  PolicyConsent,
} from '../domain/types';
import { allDone, artisanSteps, courierSteps, sellerSteps } from '../domain/activation';
import { ACCEPT_HOURS, bookingFeeOf, chatOpen, DEFAULT_FEE_CAPS, detectKind, FEE_LABEL, FEE_LINE, type FeeCloseBy, feeOnClose, feeReleasable, feeSplit, ENGAGE_HOURS, newUpfrontFee, requestExpired, STALE_DAYS, ruleError, suggestFee, upfrontRule, validateFeeAmount } from '../domain/fees';
import { amountToFund, canAskNextPart, canPayNextPart, heldPart, makePlan, nextDuePart, owedPart, PART_BLOCK_DAYS, partFollowUp, type PartCount, planOptions } from '../domain/payPlan';
import { canPostUpdate, dayOf, firstDay, jobDays, validDays, windowForDays } from '../domain/longJob';
import { liveView, sharingActive, validPosition } from '../domain/tracking';
import { ARRIVAL_FACE_MIN, arrivalCleared, arrivalStage, canAppealNoShow, canCloseNoShow, checkDistance, codeTriesLeft, DOOR_CODE_TRIES, FACE_TRIES, makeDoorCode, maskPhone, codeInMessage, DOOR_CODE_IN_CHAT, mustPayInFull, newArrival, NO_SHOW_APPEAL_DAYS, NO_SHOW_WAIT_MIN, noShowCounts, noShowReadyAt, runningLateProblem, noShowReleaseAt, noShowReleaseDue, noShowReversalDebit, noShowSplit, NO_SHOW_HOLD_DAYS, validContact } from '../domain/arrival';
import { checkSkillPhotos, checkSkillVideo, emptyIdentity, FACE_MATCH_THRESHOLD, hashNIN, MAX_VERIFICATION_FAILURES, namesMatch, statusAfterAutoCheck } from '../domain/verification';
import { demoCode, providerInfo } from '../services/providers';
import { captureHash, identity as identityProvider } from '../services/identity';
import { payments, type PaymentMethod } from '../services/payments';
import type { UgentActionName, UgentRequest } from '../ugent/types';
import { day, naira, time, uid } from '../utils/format';
import { splitNaira } from '../domain/money';

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });
/** Payment and camera actions run once at a time: a double tap can't charge twice or pay out twice. */
const inFlight = new Set<string>();
const single = async <T,>(key: string, fn: () => Promise<Result<T>>): Promise<Result<T>> => {
  if (inFlight.has(key)) return fail('Already in progress. Wait a moment.');
  inFlight.add(key);
  try {
    return await fn();
  } finally {
    inFlight.delete(key);
  }
};

export interface Session {
  userId?: ID;
  role?: Role;
  phone?: string;
  /** Opaque token; production stores it in expo-secure-store. */
  token?: string;
}

export interface Settings {
  themeMode: ThemeMode;
  notifications: boolean;
  dataSaver: boolean;
  ugentLinked: boolean;
  language: 'en' | 'pcm' | 'yo' | 'ha' | 'ig';
  /** First-run tooltips already dismissed. */
  seenTips: string[];
  /** Demo/QA: force the offline experience regardless of the real connection. */
  simulateOffline?: boolean;
  /** Users who have seen the welcome sheet (notifications and location) on this phone. */
  welcomed?: ID[];
  /** The location prompt on the live map was answered on this phone. */
  locationAsked?: boolean;
  /** Extra sign-in methods linked per user (Google, Apple, email). */
  linkedSignIns?: Record<ID, AuthProvider[]>;
  /** This phone's push token per signed-in user (sent to the backend). */
  pushTokens?: Record<ID, string>;
}

export interface OutboxMessage {
  id: ID;
  jobId: ID;
  from: 'customer' | 'artisan';
  text: string;
  at: string;
}

interface Data {
  onboarded: boolean;
  session: Session;
  settings: Settings;
  customers: Customer[];
  artisans: Artisan[];
  admins: Admin[];
  jobs: Job[];
  messages: ChatMessage[];
  reviews: Review[];
  disputes: Dispute[];
  violations: RuleViolation[];
  /** Trades artisans asked Sleek to add ("Other"). */
  tradeRequests: TradeRequest[];
  /** Trades Sleek approved from those requests: live for everyone. */
  customTrades: CustomTrade[];
  notifications: AppNotification[];
  cart: CartLine[];
  orders: Order[];
  ledger: LedgerEntry[];
  payouts: Payout[];
  ugentRequests: UgentRequest[];
  /** Audit log of every controlled upload. */
  uploadLog: CapturedMedia[];
  customerReviews: CustomerReview[];
  safetyAlerts: SafetyAlert[];
  guaranteeClaims: GuaranteeClaim[];
  referrals: Referral[];
  adminNotes: AdminNote[];
  notificationPrefs: Record<ID, NotificationPrefs>;
  /** Chat messages written while offline; sent automatically when the network returns. */
  outbox: OutboxMessage[];
  network: { online: boolean; weak: boolean };
  sellers: Seller[];
  /** Sleek Services delivery partners. */
  couriers: Courier[];
  /** Sleek Services catalogue (seller listings). */
  products: ServiceItem[];
  tickets: SupportTicket[];
  /** Simulated email outbox (Resend in production). */
  emails: EmailMessage[];
  /** Every simulated provider call, newest first. */
  providerLog: ProviderEvent[];
  platformConfig: PlatformConfig;
}

export const DEFAULT_CONFIG: PlatformConfig = {
  feeCaps: { ...DEFAULT_FEE_CAPS },
  commissionRate: Esc.COMMISSION_RATE,
  offAppStrikesToSuspend: 5,
  autoReleaseHours: { ...Esc.AUTO_RELEASE_HOURS },
  protectionDays: 14,
  protectionCap: 50_000,
};

/** Who is acting in the admin console. Never persisted and never set by the mobile app. */
export interface AdminActor {
  id: string;
  name: string;
  role: string;
}
let adminActor: AdminActor | null = null;
export function setAdminActor(a: AdminActor | null) {
  adminActor = a;
}

export interface NewJobInput {
  artisanId: ID;
  categoryId: ID;
  title: string;
  description: string;
  window: TimeWindow;
  addressIndex: number;
  issuePhotos: CapturedMedia[];
  origin?: 'app' | 'ugent' | 'match';
  workerId?: ID;
  voiceNote?: Job['voiceNote'];
  /** Picks the artisan's fee before work. Guessed from the description when not given. */
  requestKind?: RequestKind;
  /** Working days (1 = same day). */
  days?: number;
}

/** Any accepted ID: type, number, the name on it and a photo of the physical document. */
export interface IdInput {
  idType: IdTypeId;
  country: string;
  number: string;
  name: string;
  docPhotoUri: string;
  /** Taken with the Sleek camera (gallery uploads are refused). */
  capturedInApp: boolean;
}

export interface GuarantorCheckInput {
  statedName: string;
  statedOccupation: string;
  statedAddress: string;
  answer: string;
  videoUri: string;
  videoSec: number;
  idType: IdTypeId;
  idNumber: string;
  idPhotoUri: string;
  capturedInApp: boolean;
  /** Parent or guardian of an under-18 professional: consents to them working on Sleek. */
  guardianConsent?: boolean;
}

/** The professional who named this guarantor, found by the link token. */
export function findByGuarantorToken(s: { artisans: Artisan[]; sellers: Seller[]; couriers: Courier[] }, token: string): Artisan | Seller | Courier | undefined {
  return [...s.artisans, ...s.sellers, ...s.couriers].find((u) => u.guarantor?.link?.token === token);
}

export interface Actions {
  completeOnboarding(): void;
  signInDemo(kind: 'customer' | 'artisan' | 'team' | 'agency' | 'seller' | 'rider'): void;
  register(input: { phone: string; name: string; role: 'customer' | 'artisan' | 'seller' | 'rider'; accountType?: ArtisanAccountType; businessName?: string; dateOfBirth?: string; guardian?: { name: string; phone: string }; email?: string; city: string; area: string; referralCode?: string; authProvider?: AuthProvider; consents?: PolicyConsent[]; customerKind?: 'personal' | 'family' }): Result;
  /** Customer profile photo (taken in the Sleek camera). */
  setCustomerPhoto(uri: string): Result;
  addFamilyMember(m: { name: string; relation: string; phone?: string }): Result<ID>;
  updateFamilyMember(id: ID, p: Partial<Pick<FamilyMember, 'needsApproval' | 'relation'>>): void;
  removeFamilyMember(id: ID): void;
  /** Guarantor for professional accounts; they confirm with an SMS code. Returns the (simulated) code sent to them. */
  setGuarantor(g: { name: string; phone: string; relationship: string; occupation: string }): Result<string>;
  confirmGuarantor(code: string): Result;
  /** Phase 2: (re)send the guarantor their private live link (valid 48 hours). */
  sendGuarantorLink(): Result<{ token: string; url: string }>;
  /** Called from the guarantor's own link page (no sign-in). */
  submitGuarantorCheck(token: string, input: GuarantorCheckInput): Promise<Result>;
  adminReviewGuarantor(userId: ID, decision: 'verified' | 'rejected', note: string): Result;
  /** Demo builds only: plays the Sleek team and decides everything waiting for review on this account. */
  demoSleekReview(): Result<string>;
  /** CAC details for teams, agencies and sellers. `notRegistered` is allowed but flagged for review. */
  setBusinessRegistration(i: { cacNumber?: string; notRegistered: boolean; serviceAreas?: string[]; teamSize?: number }): Result;
  /** Opens the account once every verification step has passed. */
  activateAccount(): Result;
  /** Sends a simulated sign-in code by SMS (Termii) and returns it for the demo. */
  sendSignInCode(phone: string): string;
  /** Sends a simulated email code (Resend) and returns it for the demo. */
  sendEmailCode(email: string): string;
  signOut(): void;
  setTheme(mode: ThemeMode): void;
  updateSettings(p: Partial<Settings>): void;
  resetDemo(): void;

  // Jobs & chat
  createJob(input: NewJobInput): Result<ID>;
  sendMessage(jobId: ID, text: string): ModerationResult;
  proposePrice(jobId: ID, amount: number, note?: string): Result;
  acceptPrice(jobId: ID): Result;
  withdrawOffer(jobId: ID): Result;
  declineJob(jobId: ID, reason: string): Result;
  /** `parts` 2 or 3 pays the first part now (big jobs). */
  fundEscrow(jobId: ID, method: PaymentMethod, parts?: PartCount): Promise<Result<string>>;
  /** Artisan: confirm how many working days the job takes (before payment). */
  setJobDays(jobId: ID, days: number): Result;
  /** Artisan: today's progress update on a job that runs over several days. */
  postDayUpdate(jobId: ID, note: string, photo?: CapturedMedia): Result;
  /** Artisan: this stage is done, ask for the next part. */
  askNextPart(jobId: ID, note?: string): Result;
  /** Customer: approve the finished stage and pay the next part. */
  payNextPart(jobId: ID, method: PaymentMethod): Promise<Result>;
  assignWorker(jobId: ID, workerId: ID): Result;
  startJob(jobId: ID): Result;
  /** Customer: who meets the artisan at the door (before the artisan arrives). */
  setMeetPlan(jobId: ID, meet: MeetBy, contact?: { name: string; phone: string; familyMemberId?: ID }): Result;
  /** Customer: text the door code to the person meeting the artisan again. */
  resendDoorCode(jobId: ID): Result;
  /** Artisan at the door: check in at the address with their phone's position. */
  arriveAtJob(jobId: ID, pos: { lat: number; lng: number; mocked?: boolean } | null): Result;
  /** Artisan: live selfie matched to their verified ID. */
  arrivalSelfie(jobId: ID, uri: string): Promise<Result<{ passed: boolean; score: number }>>;
  /** Artisan: the customer's 4-digit door code. */
  enterDoorCode(jobId: ID, code: string): Result<{ triesLeft: number }>;
  /** Customer, from anywhere: "Yes, let them start" or "That's not them". */
  confirmArrival(jobId: ID, itsThem: boolean): Result;
  /** Artisan: nobody at the door; the 30-minute wait starts. */
  reportNobodyHere(jobId: ID): Result;
  /** Artisan, after 30 minutes: close the job as a customer no-show. */
  closeNoShow(jobId: ID): Result;
  /** Customer: appeal a no-show within 14 days. */
  appealNoShow(jobId: ID, text: string, evidence: CapturedMedia[]): Result;
  logCapture(purpose: UploadPurpose, uri: string, jobId?: ID): CapturedMedia;
  addIssuePhoto(jobId: ID, media: CapturedMedia): Result;
  submitProof(jobId: ID, photos: CapturedMedia[], note: string): Result;
  approveJob(jobId: ID): Result;
  cancelJob(jobId: ID, reason: string): Result;
  /** Customer: use another saved address for a job, before it's paid (the address isn't shared yet). */
  setJobAddress(jobId: ID, addressIndex: number): Result;
  /** Add (index null) or edit a saved address. Returns its index. */
  saveAddress(index: number | null, address: Address): Result<number>;
  removeAddress(index: number): Result;
  /** Pin the exact door. Unpaid jobs at this address follow; paid jobs keep their pin. */
  pinAddress(index: number, point: { lat: number; lng: number } | null): Result;
  /** "I'm running late": the artisan waits 15 or 30 more minutes (once per job). */
  runningLate(jobId: ID, minutes: number): Result;
  submitReview(jobId: ID, rating: number, comment: string): Result;
  openDispute(jobId: ID, reason: DisputeReason, details: string, evidence: CapturedMedia[]): Result<ID>;
  respondDispute(disputeId: ID, text: string): Result;
  tick(now?: number): void;

  // Artisan
  setOnline(online: boolean): Result;
  setWorkingHours(day: number, hours: { start: number; end: number } | null): void;
  /** Shop page: profile photo, cover, colour theme and tagline. */
  updateShop(p: Partial<Pick<ShopProfile, 'photoUri' | 'coverUri' | 'theme' | 'tagline'>>): Result;
  addPortfolioItem(item: { kind: 'photo' | 'video'; uri: string; caption: string; categoryId?: ID; durationSec?: number; fromJobId?: ID }): Result<ID>;
  removePortfolioItem(id: ID): void;
  /** Put a job's proof-of-work photos on the artisan's shop page (marked “Sleek job”). Returns how many were added. */
  addProofToShop(jobId: ID): Result<number>;
  movePortfolioItemFirst(id: ID): void;
  updateArtisanProfile(p: Partial<Pick<Artisan, 'bio' | 'area' | 'city' | 'yearsExperience' | 'businessName' | 'startingPrices' | 'calendarMode'>>): void;
  verifyId(input: IdInput, workerId?: ID): Promise<Result>;
  completeLiveness(frames: string[], challenges: string[], workerId?: ID): Promise<Result>;
  /** Proof of work: a video recorded live in Sleek, or `uploaded` from the phone. Face must show either way. */
  submitSkillVideo(input: { categoryId: ID; uri: string; durationSec: number; workerId?: ID; uploaded?: boolean }): Promise<Result<SkillVerification['status']>>;
  /** The trades a new artisan offers. Each needs a proof-of-work video approved by the Sleek team before it can be booked. */
  chooseTrades(categoryIds: ID[], workerId?: ID): Result;
  /** Remove a trade picked by mistake (or no longer offered). It can be added again later, with new proof. */
  removeTrade(categoryId: ID, workerId?: ID): Result;
  /** Proof of work for one skill: 3–6 photos taken in the Sleek camera, the artisan's face visible in each. */
  submitSkillPhotos(input: { categoryId: ID; uris: string[]; workerId?: ID }): Promise<Result<SkillVerification['status']>>;
  /** "Other": ask Sleek to add a trade that isn't on the list, with proof-of-work photos and any accreditation. */
  proposeTrade(input: { name: string; description: string; group: string; uris: string[]; certificate?: CapturedMedia; workerId?: ID }): Promise<Result<ID>>;
  addWorker(name: string): Result<ID>;
  setWorkerActive(workerId: ID, active: boolean): void;
  setPayoutAccount(acct: PayoutAccount): void;
  requestPayout(amount: number): Promise<Result>;

  // Admin
  reviewSkill(input: { artisanId: ID; workerId?: ID; categoryId: ID; decision: 'approved' | 'rejected' | 'needs_more'; quality?: number; note: string }): Result;
  /** Admin: edit and approve (the trade goes live and the artisan is verified for it) or reject a new trade. */
  reviewTradeRequest(input: { requestId: ID; decision: 'approved' | 'rejected'; name: string; description: string; group: string; risk: 'standard' | 'high'; keywords?: string[]; note: string }): Result<ID | undefined>;
  startDisputeReview(disputeId: ID): void;
  resolveDispute(disputeId: ID, outcome: 'release_to_artisan' | 'refund_customer' | 'split', artisanShare: number, note: string): Result;
  markViolationReviewed(id: ID): void;

  // Services
  addToCart(line: CartLine): void;
  updateCartLine(itemId: ID, p: Partial<CartLine>): void;
  removeFromCart(itemId: ID): void;
  placeOrder(input: { deliverTo: DeliveryTarget; jobId?: ID; address: string; method: PaymentMethod }): Promise<Result<ID>>;

  // Notifications
  markRead(id: ID): void;
  markAllRead(): void;

  // Customer extras
  toggleFavourite(artisanId: ID): boolean;
  setMatchingPrefs(p: Partial<MatchingPrefs>): void;
  setTrustedContact(c: { name: string; phone: string } | undefined): Result;
  addTip(jobId: ID, amount: number, method: PaymentMethod): Promise<Result>;
  decideExtension(jobId: ID, approve: boolean): Result;
  submitGuaranteeClaim(jobId: ID, details: string, evidence: CapturedMedia[]): Result<ID>;
  addDisputeEvidence(disputeId: ID, media: CapturedMedia): Result;

  // Artisan extras
  markEnRoute(jobId: ID): Result;
  /** The pro's phone sends its position while on the way (production: POST /v1/jobs/:id/location). */
  shareLiveLocation(jobId: ID, p: { lat: number; lng: number; heading?: number }): Result;
  requestExtension(jobId: ID, extraMinutes: number, reason: string): Result;
  rateCustomer(jobId: ID, r: { professionalism: number; clarity: number; payment: number; comment: string }): Result;
  setPayoutSchedule(s: PayoutSchedule): void;
  addTimeOff(t: Omit<TimeOff, 'id'>): Result;
  removeTimeOff(id: ID): void;
  updateWorker(workerId: ID, p: Partial<Pick<WorkerT, 'role' | 'ownerNote'>>): void;
  removeWorker(workerId: ID): Result;
  completeBusinessOnboarding(d: BusinessDetails): Result;
  submitCertificate(categoryId: ID, media: CapturedMedia, workerId?: ID): Result;

  // Shared
  raiseSafetyAlert(kind: SafetyAlertKind, note: string, jobId?: ID): SafetyAlert;
  setNotificationPref(category: NotificationCategory, enabled: boolean): void;
  setQuietHours(q: NotificationPrefs['quietHours']): void;
  setLanguage(l: Settings['language']): void;
  dismissTip(id: string): void;
  setNetwork(n: { online: boolean; weak: boolean }): void;
  /** The sender's last few chat texts in a job (last 15 min), used to catch numbers split across messages. */
  recentTextsBy(jobId: ID, from: 'customer' | 'artisan'): string[];
  flushOutbox(): void;

  // Admin extras
  updateSafetyAlert(id: ID, status: SafetyAlert['status']): void;
  addAdminNote(targetType: AdminNote['targetType'], targetId: ID, text: string): Result;
  decideGuaranteeClaim(id: ID, approve: boolean, payout: number): Result;

  // Upfront fees (booking / consultancy / inspection)
  setArtisanFees(categoryId: ID, fees: TradeFees): Result;
  /** The artisan accepts a request; the chat opens (after the booking fee, if they charge one). */
  acceptRequest(jobId: ID): Result;
  /** In chat: the artisan asks for an inspection or consultancy fee; it is agreed like the job price. */
  requestFee(jobId: ID, type: 'inspection' | 'consultancy', amount: number): Result;
  counterFee(jobId: ID, feeId: ID, amount: number): Result;
  acceptFee(jobId: ID, feeId: ID): Result;
  payFee(jobId: ID, feeId: ID, method: PaymentMethod): Promise<Result>;
  /** Artisan marks the inspection or consultation done; that fee is released. */
  markFeeDone(jobId: ID, feeId: ID): Result;
  sendMaterials(jobId: ID, lines: MaterialLine[]): Result;

  // Customer verification (simple: NIN with matching name)
  verifyCustomer(input: IdInput): Promise<Result>;

  // Support (in-app help desk)
  openTicket(input: { subject: string; category: TicketCategory; text: string; jobId?: ID; orderId?: ID; language?: Lang }): Result<ID>;
  replyTicket(ticketId: ID, text: string): Result;
  closeTicket(ticketId: ID): Result;

  // Sleek Services sellers
  addProduct(p: Pick<ServiceItem, 'kind' | 'name' | 'group' | 'price' | 'unit' | 'description' | 'stock'> & { deposit?: number; photo?: string }): Result<ID>;
  updateProduct(id: ID, p: Partial<Pick<ServiceItem, 'price' | 'stock' | 'status' | 'description' | 'photo'>>): Result;
  sellerConfirmOrder(orderId: ID): Result;
  setSellerPayoutAccount(acct: PayoutAccount): void;
  /** The seller sets their own delivery fee per order (₦0 = free delivery). */
  setSellerDeliveryFee(amount: number): Result;
  /** Opens a Sleek Services shop on the signed-in customer, artisan, team or agency profile. */
  openShop(name?: string): Result<ID>;
  /** Start delivering from your own account: a delivery profile on the same account and ID check. */
  startDelivering(): Result<ID>;
  /** From the delivery profile, back to your customer or artisan account. */
  backToAccount(): void;

  // Sleek Services delivery partners
  setVehicle(v: NonNullable<Courier['vehicle']>): Result;
  setCourierOnline(online: boolean): Result;
  acceptDelivery(orderId: ID): Result;
  markPickedUp(orderId: ID): Result;
  markDelivered(orderId: ID): Result;

  // Providers
  logProvider(provider: ProviderKey, action: string, summary: string, ok?: boolean): void;

  // Admin console (actor set with setAdminActor; refused otherwise)
  adminSetSuspended(userId: ID, suspended: boolean, reason: string): Result;
  adminSetIdentityReview(userId: ID, review: 'confirmed' | 'revoked' | 'pending', reason: string, workerId?: ID): Result;
  adminSetSkillReview(artisanId: ID, categoryId: ID, review: 'confirmed' | 'revoked' | 'pending', reason: string, workerId?: ID): Result;
  adminSetProductStatus(productId: ID, status: 'live' | 'unlisted', reason: string): Result;
  adminReplyTicket(ticketId: ID, text: string): Result;
  adminSetTicketStatus(ticketId: ID, status: SupportTicket['status']): Result;
  adminSetConfig(p: Partial<PlatformConfig>): Result;
  adminRefundJob(jobId: ID, reason: string): Result;
  /** Support, after calling both sides: let the job start, or send a new door code and let the artisan try again. */
  adminArrival(jobId: ID, action: 'let_start' | 'new_code', note: string): Result;
  /** Decide a customer's no-show appeal. Reversed: the fee and trip money go back to the customer. */
  adminDecideNoShowAppeal(jobId: ID, decision: 'upheld' | 'reversed', note: string): Result;
  adminSetOrderStatus(orderId: ID, status: Order['status'], reason: string): Result;

  // Ugent
  queueUgentRequest(action: UgentActionName, args: Record<string, unknown>, summary: string): UgentRequest;
  decideUgentRequest(id: ID, decision: 'confirmed' | 'rejected', result?: unknown, error?: string): void;
}

export type State = Data & Actions & { hydrated: boolean };

const nowIso = () => new Date().toISOString();

/** Recently verified artisans the Trust team hasn't audited yet (instant verification, reviewed afterwards). */
function withAuditQueue(list: Artisan[]): Artisan[] {
  const fresh: Record<string, string> = { art_kelechi: 'kelechi.eze@example.com', art_femi: 'femi.ogunleye@example.com', art_sola: 'sola.akinwale@example.com' };
  return list.map((a) =>
    fresh[a.id]
      ? { ...a, email: fresh[a.id], identity: { ...a.identity, postReview: a.id === 'art_sola' ? 'confirmed' : 'pending' }, skills: a.skills.map((k, i) => (k.status === 'approved' && (i === 0 || a.id === 'art_femi') ? { ...k, postReview: 'pending' as const, decidedAt: new Date(Date.now() - (i + 1) * 3_600_000).toISOString() } : k)) }
      : a,
  );
}

/** Seeded professionals already passed every onboarding check (guarantor included). */
function withOnboarding<T extends Artisan | Seller>(list: T[]): T[] {
  return list.map((u) => (u.identity.faceMatch === 'passed' ? { ...u, activatedAt: u.joinedAt, phoneVerified: true, emailVerified: true, email: u.email ?? `${u.id.replace(/^[a-z]+_/, '')}@demo.sleek.ng`, guarantor: { name: 'Adebayo Ogunleye', phone: `+23481${u.id.length}0000${String(u.joinedAt.length).padStart(3, '0')}`, relationship: 'Former employer', occupation: 'Trade association chairman', status: 'confirmed' as const, confirmedAt: u.joinedAt, check: 'verified' as const, reviewedAt: u.joinedAt, reviewedBy: 'Sleek Verification' } } : u));
}

/** Demo stand-in for a guarantor's photo of their physical ID card (clearly marked as a sample). */
const SAMPLE_ID_PHOTO = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280" viewBox="0 0 440 280"><rect width="440" height="280" rx="18" fill="#E7EEF8"/><rect x="0" y="0" width="440" height="54" rx="18" fill="#0B3D91"/><rect x="0" y="36" width="440" height="18" fill="#0B3D91"/><text x="20" y="35" font-family="Arial" font-size="18" font-weight="700" fill="#fff">DRIVER\'S LICENCE (SAMPLE)</text><rect x="20" y="76" width="110" height="140" rx="8" fill="#9DB0CC"/><circle cx="75" cy="128" r="28" fill="#E7EEF8"/><rect x="40" y="166" width="70" height="40" rx="20" fill="#E7EEF8"/><g font-family="Arial" fill="#0C2340"><text x="150" y="96" font-size="13" fill="#5A6B82">NAME</text><text x="150" y="116" font-size="17" font-weight="700">OGHENEKARO IYAMU</text><text x="150" y="146" font-size="13" fill="#5A6B82">LICENCE NO.</text><text x="150" y="166" font-size="17" font-weight="700">•••• •••• 7A21</text><text x="150" y="196" font-size="13" fill="#5A6B82">EXPIRES</text><text x="150" y="216" font-size="17" font-weight="700">2029</text></g><text x="220" y="262" text-anchor="middle" font-family="Arial" font-size="13" fill="#B45309">Sample photo for the demo only</text></svg>')}`;

/** A few things waiting for the Sleek team in the demo: skill videos and guarantor live checks (due within 24 hours). */
function withReviewQueue(list: Artisan[]): Artisan[] {
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  return list.map((a) => {
    // Seeded skills still in review were sent a few hours ago.
    const fresh = (k: SkillVerification, h: number, sec: number): SkillVerification => (k.status === 'in_review' ? { ...k, submittedAt: ago(h), reviewDueAt: ago(h - 24), video: k.video ?? { id: `vid_${a.id}_${k.categoryId}`, uri: 'demo-skill-video', durationSec: sec, recordedInApp: true as const, livenessPassed: true, faceMatchScore: 0.92, recordedAt: ago(h), captureHash: `demo_${a.id}_${k.categoryId}` } } : k);
    if ([...a.skills, ...a.workers.flatMap((w) => w.skills)].some((k) => k.status === 'in_review')) return { ...a, skills: a.skills.map((k) => fresh(k, 5, 312)), workers: a.workers.map((w) => ({ ...w, skills: w.skills.map((k) => fresh(k, 9, 228)) })) };
    if (a.id === 'art_d_plumber_2' && a.guarantor) {
      return { ...a, guarantor: { ...a.guarantor, check: 'submitted' as const, link: { token: 'gdemo_plumber', sentAt: ago(20), expiresAt: ago(20 - 48) }, question: 'What is the name of the street you live on?', submission: { statedName: a.guarantor.name, statedOccupation: a.guarantor.occupation, statedAddress: '7 Ogunlana Drive, Surulere, Lagos', question: 'What is the name of the street you live on?', answer: 'I live on Adeniran Ogunsanya Street', videoSec: 41, livenessPassed: true, faceMatchScore: 0.91, idType: 'ng_drivers_licence', idLast4: '7A21', idPhotoUri: SAMPLE_ID_PHOTO, idPhotoOk: true, submittedAt: ago(3) }, reviewedAt: undefined, reviewedBy: undefined } };
    }
    if (a.id === 'art_d_tiler_2') {
      return { ...a, skills: a.skills.map((k) => ({ ...k, status: 'in_review' as const, decidedAt: undefined, reviewedBy: undefined, submittedAt: ago(21), reviewDueAt: ago(-3), video: { id: 'vid_demo_tiler', uri: 'demo-skill-video', durationSec: 486, recordedInApp: true as const, livenessPassed: true, faceMatchScore: 0.9, recordedAt: ago(21), captureHash: 'demo2' } })) };
    }
    return a;
  });
}

/** Seed artisans set their own fees, like real ones would. */
/** Demo: pros who set a fee before work per kind of request (the rest keep a simple booking fee). */
const DEMO_FEE_RULES: Record<string, TradeFees['byKind']> = {
  art_tunde: { repair: { type: 'inspection', amount: 5000, credit: true }, install: { type: 'booking', amount: 2000 }, project: { type: 'consultancy', amount: 10000, credit: true }, advice: { type: 'none', amount: 0 } },
  art_femi: { repair: { type: 'inspection', amount: 4000, credit: true }, install: { type: 'booking', amount: 3000 }, project: { type: 'consultancy', amount: 15000, credit: true }, advice: { type: 'none', amount: 0 } },
  art_musa: { repair: { type: 'inspection', amount: 3000, credit: true }, install: { type: 'none', amount: 0 }, project: { type: 'consultancy', amount: 10000, credit: true }, advice: { type: 'none', amount: 0 } },
  art_buildpro: { repair: { type: 'inspection', amount: 7500, credit: true }, install: { type: 'booking', amount: 5000 }, project: { type: 'consultancy', amount: 25000, credit: true }, advice: { type: 'consultancy', amount: 15000 } },
};

function withFees(list: Artisan[]): Artisan[] {
  return list.map((a, i) => {
    const fees: Record<string, TradeFees> = {};
    for (const k of a.skills) {
      const usual = defaultFeeType(k.categoryId);
      fees[k.categoryId] = usual === 'booking' ? { booking: [1500, 2000, 2500, 3000][i % 4] } : usual === 'inspection' ? { booking: 0, inspection: [3000, 5000, 4000][i % 3] } : { booking: 0, consultancy: [5000, 10000][i % 2] };
      const rules = DEMO_FEE_RULES[a.id];
      if (rules) fees[k.categoryId] = { ...fees[k.categoryId], booking: 0, byKind: rules };
    }
    return { ...a, fees };
  });
}

/** A plain placeholder face for demo selfies (no network, works in the admin console too). */
const DEMO_SELFIE = `data:image/svg+xml;base64,${typeof btoa === 'function' ? btoa('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="380"><rect width="300" height="380" fill="#0B3D91"/><circle cx="150" cy="150" r="70" fill="#7CC4F4"/><rect x="60" y="240" width="180" height="140" rx="70" fill="#7CC4F4"/></svg>') : ''}`;

/**
 * Two arrival cases for the admin console demo (other customers, so the demo customer's app stays clean):
 * a blocked arrival waiting for support, and a no-show the customer has appealed.
 */
function demoArrivalCases(jobs: Job[], customers: Customer[]): { jobs: Job[]; alerts: SafetyAlert[]; messages: ChatMessage[] } {
  const up = jobs.find((j) => j.id === 'job_demo_upcoming');
  const er = jobs.find((j) => j.id === 'job_demo_enroute');
  const tobi = customers.find((c) => c.id === 'cus_tobi');
  const ngozi = customers.find((c) => c.id === 'cus_ngozi');
  if (!up || !er || !tobi?.addresses[0] || !ngozi?.addresses[0]) return { jobs: [], alerts: [], messages: [] };
  const t = Date.now();
  const ago = (min: number) => new Date(t - min * 60_000).toISOString();
  const locked: Job = {
    ...up,
    id: 'job_dm_k7q2rx',
    customerId: tobi.id,
    address: tobi.addresses[0],
    window: { start: ago(10), end: ago(-110) },
    arrival: {
      meet: 'someone',
      contact: { name: 'Mr Okafor (gateman)', phone: '0805 551 2345' },
      code: '5937',
      codeSentAt: ago(70),
      arrivedAt: ago(14),
      location: { lat: 6.5, lng: 3.37, distanceKm: 0.04, at: ago(14) },
      selfie: { uri: DEMO_SELFIE, score: 0.38, passed: false, at: ago(9), tries: 2 },
      wrongCodes: 0,
      lockedAt: ago(9),
      lockReason: 'face',
      alertId: 'sos_demo_arrival',
    },
    safetyAlertIds: ['sos_demo_arrival'],
    timeline: [
      { at: ago(70), label: '₦25,000 paid into Sleek Protect Pay', by: 'customer' },
      { at: ago(14), label: 'Artisan checked in at the address (40 m away)', by: 'artisan' },
      { at: ago(12), label: 'Arrival selfie didn’t match the verified ID (41%)', by: 'artisan' },
      { at: ago(9), label: 'Arrival selfie didn’t match the verified ID (38%)', by: 'artisan' },
      { at: ago(9), label: 'Start blocked, Sleek support alerted: Arrival selfie didn’t match the verified ID twice (38%).', by: 'system' },
    ],
  };
  const fee = { id: 'fee_demo_noshow', type: 'booking' as const, amount: 3000, status: 'released' as const, upfront: true, pool: { offers: [] }, paidAt: ago(2 * 1440 + 300), releasedAt: ago(2 * 1440), commission: 600, toArtisan: 2400, engagedAt: ago(2 * 1440 + 280) };
  const noShow: Job = {
    ...er,
    id: 'job_dm_p4w9ns',
    customerId: ngozi.id,
    address: ngozi.addresses[0],
    window: { start: ago(2 * 1440 + 40), end: ago(2 * 1440 - 80) },
    status: 'cancelled',
    escrow: { state: 'partially_refunded', amount: 14000, fundedAt: ago(3 * 1440), paymentRef: 'ESC_demo_noshow', refundedToCustomer: 12600, releasedToArtisan: 1120, commission: 280, releasedAt: ago(2 * 1440) },
    fees: [fee],
    enRouteAt: ago(2 * 1440 + 75),
    arrival: { meet: 'me', code: '4826', arrivedAt: ago(2 * 1440 + 38), location: { lat: 6.6, lng: 3.35, distanceKm: 0.03, at: ago(2 * 1440 + 38) }, selfie: { uri: DEMO_SELFIE, score: 0.94, passed: true, at: ago(2 * 1440 + 37), tries: 1 }, wrongCodes: 0, nobodyAt: ago(2 * 1440 + 32), noShowReadyNotified: true },
    cancellation: { by: 'customer', reason: 'Nobody at the door: customer no-show', at: ago(2 * 1440), refundAmount: 12600, artisanCompensation: 1400 },
    noShow: { at: ago(2 * 1440), waitedFrom: ago(2 * 1440 + 32), feeToArtisan: 3000, tripToArtisan: 1400, artisanNet: 3520, refunded: 12600, appeal: { text: 'I was home the whole afternoon. Nobody rang the bell or called me, and my gate was open.', evidence: [], at: ago(1440), status: 'open' } },
    timeline: [
      { at: ago(3 * 1440), label: '₦14,000 paid into Sleek Protect Pay', by: 'customer' },
      { at: ago(2 * 1440 + 38), label: 'Artisan checked in at the address (30 m away)', by: 'artisan' },
      { at: ago(2 * 1440 + 37), label: 'Arrival selfie matched the verified ID (94%)', by: 'artisan' },
      { at: ago(2 * 1440 + 32), label: 'Artisan reported nobody at the door; 30-minute wait started', by: 'artisan' },
      { at: ago(2 * 1440), label: 'Closed as a customer no-show after a 30-minute wait', by: 'artisan' },
      { at: ago(1440), label: 'Customer appealed the no-show', by: 'customer' },
    ],
  };
  const messages: ChatMessage[] = [
    { id: 'msg_ns1', jobId: noShow.id, from: 'artisan', kind: 'text', text: 'Good afternoon ma, I’m at your gate now.', at: ago(2 * 1440 + 36) },
    { id: 'msg_ns2', jobId: noShow.id, from: 'system', kind: 'system', text: 'Musa is at the door and nobody has answered. They’ll wait 30 minutes. If nobody comes, it counts as a no-show.', at: ago(2 * 1440 + 32) },
    { id: 'msg_ns3', jobId: noShow.id, from: 'artisan', kind: 'text', text: 'I’ve knocked and called twice. Still waiting outside.', at: ago(2 * 1440 + 15) },
  ];
  const alerts: SafetyAlert[] = [{ id: 'sos_demo_arrival', userId: tobi.id, role: 'customer', jobId: locked.id, kind: 'arrival_check', note: 'Arrival selfie didn’t match the verified ID twice (38%).', at: ago(9), status: 'open' }];
  return { jobs: [locked, noShow], alerts, messages };
}

/** Paid jobs waiting to start get a door code (the same one for a job every time, so the demo is repeatable). */
function withDoorCodes(jobs: Job[]): Job[] {
  return jobs.map((j) => {
    if (j.status !== 'funded' || j.arrival) return j;
    let h = 0;
    for (const ch of j.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return { ...j, arrival: newArrival('me', undefined, () => ((h = (h * 1103515245 + 12345) >>> 0) % 10_000) / 10_000) };
  });
}

function initialData(): Data {
  const artisans = withReviewQueue([...withFees(withOnboarding(withAuditQueue(seedArtisans()))).map((a) => (a.identity.faceMatch === 'passed' ? { ...a, shop: demoShop(a) } : a)), ...directoryArtisans()]);
  const customers = seedCustomers();
  const seeded = seedJobs(customers[0]);
  // Demo: requests were accepted 10–40 minutes after they came in.
  const jobs = withDoorCodes(seeded.jobs.map((j, i) => ({ ...j, acceptedAt: j.acceptedAt ?? new Date(new Date(j.createdAt).getTime() + (10 + i * 7) * 60_000).toISOString() })));
  const arrivalCases = demoArrivalCases(jobs, customers);
  jobs.push(...arrivalCases.jobs);
  const messages = [...seeded.messages, ...arrivalCases.messages];
  return {
    onboarded: false,
    session: {},
    settings: { themeMode: 'white', notifications: true, dataSaver: false, ugentLinked: false, language: 'en', seenTips: [] },
    customers,
    artisans,
    admins: [SEED_ADMIN],
    jobs,
    messages,
    reviews: [...seedReviews(artisans.filter((a) => !PRISTINE.has(a) && !a.id.startsWith('art_d_'))), ...directoryReviews()],
    disputes: seedDisputes(),
    tradeRequests: [],
    customTrades: [],
    violations: [
      { id: 'vio_demo1', userId: 'art_sola', role: 'artisan', jobId: 'job_demo_ac', types: ['phone_number'], excerpt: 'call me on 0 8 0 [number removed]', at: new Date(Date.now() - 2 * 3_600_000).toISOString(), reviewed: false },
      { id: 'vio_demo2', userId: DEMO_CUSTOMER_ID, role: 'customer', jobId: 'job_demo_ac', types: ['off_app_payment'], excerpt: 'can I just [payment request removed] directly', at: new Date(Date.now() - 26 * 3_600_000).toISOString(), reviewed: false },
    ],
    notifications: [
      { id: 'n_welcome', userId: DEMO_CUSTOMER_ID, title: 'Welcome to Sleek', body: 'Your money is protected by Sleek Protect Pay until you approve the work.', at: nowIso(), read: false },
      { id: 'n_offer', userId: DEMO_CUSTOMER_ID, title: 'New price offer', body: 'Femi proposed ₦18,000 for “AC not cooling”.', at: nowIso(), read: false, link: '/chat/job_demo_ac' },
      { id: 'n_art', userId: 'art_femi', title: 'New job request', body: 'Amaka Johnson needs AC Repair & Install.', at: nowIso(), read: false, link: '/chat/job_demo_ac' },
    ],
    cart: [],
    orders: seedOrders(),
    ledger: [
      { id: 'l1', artisanId: DEMO_ARTISAN_ID, type: 'escrow_release', amount: 16200, at: new Date(Date.now() - 3 * 86_400_000).toISOString(), note: 'Brake pad replacement' },
      { id: 'l2', artisanId: DEMO_ARTISAN_ID, type: 'escrow_release', amount: 27000, at: new Date(Date.now() - 6 * 86_400_000).toISOString(), note: 'Engine diagnosis & plugs' },
      { id: 'l3', artisanId: DEMO_ARTISAN_ID, type: 'payout', amount: -20000, at: new Date(Date.now() - 5 * 86_400_000).toISOString(), note: 'Payout to GTBank ••4417' },
    ],
    payouts: [{ id: 'po1', artisanId: DEMO_ARTISAN_ID, amount: 20000, status: 'paid', requestedAt: new Date(Date.now() - 5 * 86_400_000).toISOString(), paidAt: new Date(Date.now() - 5 * 86_400_000).toISOString() }],
    ugentRequests: [],
    uploadLog: [],
    customerReviews: seedCustomerReviews(),
    safetyAlerts: [...arrivalCases.alerts, { id: 'sos_demo1', userId: 'cus_ngozi', role: 'customer', kind: 'unsafe', note: 'Artisan arrived with a second person I did not expect.', at: new Date(Date.now() - 40 * 60_000).toISOString(), status: 'open' }],
    guaranteeClaims: [],
    referrals: [
      { id: 'ref_demo1', code: makeReferralCode('Amaka Johnson', DEMO_CUSTOMER_ID), referrerId: DEMO_CUSTOMER_ID, refereeId: 'cus_demo_friend', refereeName: 'Tolu A.', refereeRole: 'customer', status: 'qualified', reward: REFERRAL_REWARD.customer, at: new Date(Date.now() - 20 * 86_400_000).toISOString(), qualifiedAt: new Date(Date.now() - 12 * 86_400_000).toISOString() },
      { id: 'ref_demo2', code: makeReferralCode('Amaka Johnson', DEMO_CUSTOMER_ID), referrerId: DEMO_CUSTOMER_ID, refereeId: 'art_demo_friend', refereeName: 'Segun O.', refereeRole: 'artisan', status: 'pending', reward: REFERRAL_REWARD.artisan, at: new Date(Date.now() - 4 * 86_400_000).toISOString() },
    ],
    adminNotes: [],
    notificationPrefs: {},
    outbox: [],
    network: { online: true, weak: false },
    sellers: withOnboarding(seedSellers()),
    couriers: seedCouriers(),
    products: seedProducts(),
    tickets: seedTickets(),
    emails: [],
    providerLog: [],
    platformConfig: { ...DEFAULT_CONFIG },
  };
}

function seedOrders(): Order[] {
  const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  return [
    {
      id: 'ord_demo_brakes',
      userId: DEMO_CUSTOMER_ID,
      lines: [{ itemId: 'p_brake_pads', qty: 1 }],
      subtotal: 16000,
      deposit: 0,
      deliveryFee: 2500,
      total: 18500,
      deliverTo: 'customer',
      deliveryAddress: '12 Herbert Macaulay Way, Yaba',
      status: 'confirmed',
      placedAt: ago(6),
      confirmedAt: ago(1),
      timeline: [{ at: ago(6), label: 'Order placed and paid' }, { at: ago(1), label: 'Ladipo Spares packed your order. Finding a Sleek rider' }],
      eta: new Date(Date.now() + 2 * 3_600_000).toISOString(),
    },
    {
      id: 'ord_demo_toolbox',
      userId: 'cus_tobi',
      lines: [{ itemId: 'p_toolbox', qty: 1 }],
      subtotal: 42000,
      deposit: 0,
      deliveryFee: 2500,
      total: 44500,
      deliverTo: 'customer',
      deliveryAddress: 'Surulere, Lagos',
      status: 'delivered',
      placedAt: ago(3 * 24 * 60),
      timeline: [{ at: ago(3 * 24 * 60), label: 'Order placed and paid' }, { at: ago(3 * 24 * 60 - 90), label: 'Delivered' }],
      rider: RIDERS[1],
    },
  ];
}

function seedTickets(): SupportTicket[] {
  const t = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  return [
    {
      id: 'tk_demo1',
      userId: DEMO_CUSTOMER_ID,
      userRole: 'customer',
      subject: 'How long does a refund take?',
      category: 'payment',
      status: 'resolved',
      priority: 'normal',
      assignedTo: 'Sleek Support',
      messages: [
        { id: 'tm1', from: 'user', text: 'My job was cancelled yesterday. When will I get my money back?', at: t(30) },
        { id: 'tm2', from: 'agent', name: 'Zainab (Sleek Support)', text: 'Hi Amaka, refunds go back to your original payment method within 24 hours. Yours was sent this morning.', at: t(29) },
      ],
      createdAt: t(30),
      updatedAt: t(29),
    },
    {
      id: 'tk_demo2',
      userId: DEMO_ARTISAN_ID,
      userRole: 'artisan',
      subject: 'Change my payout bank',
      category: 'account',
      status: 'open',
      priority: 'normal',
      messages: [{ id: 'tm3', from: 'user', text: 'I want to move my payouts from GTBank to Opay. What do I need to do?', at: t(3) }],
      createdAt: t(3),
      updatedAt: t(3),
    },
  ];
}

// Web preview only: each new preview build opens fresh on the sign-in page with
// clean demo data. Within one build, progress is kept between reloads.
if (process.env.EXPO_PUBLIC_DEMO === '1' && process.env.EXPO_PUBLIC_BUILD_ID && typeof localStorage !== 'undefined') {
  try {
    if (localStorage.getItem('sleek-build') !== process.env.EXPO_PUBLIC_BUILD_ID) {
      localStorage.removeItem('sleek-store');
      localStorage.setItem('sleek-build', process.env.EXPO_PUBLIC_BUILD_ID);
    }
  } catch {
    // Storage blocked: the preview simply starts fresh anyway.
  }
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      // ---- helpers ---------------------------------------------------------
      const me = () => get().session;
      const job = (id: ID) => get().jobs.find((j) => j.id === id);
      const artisanById = (id: ID) => get().artisans.find((a) => a.id === id);
      const myParty = (j: Job): 'customer' | 'artisan' | null => {
        const s = me();
        if (s.userId === j.customerId) return 'customer';
        if (s.userId === j.artisanId) return 'artisan';
        return null;
      };
      const patchJob = (id: ID, fn: (j: Job) => Partial<Job>) =>
        set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...fn(j), updatedAt: nowIso() } : j)) }));
      const patchArtisan = (id: ID, fn: (a: Artisan) => Partial<Artisan>) =>
        set((s) => ({ artisans: s.artisans.map((a) => (a.id === id ? { ...a, ...fn(a) } : a)) }));
      const timeline = (j: Job, label: string, by: Job['timeline'][number]['by']) => [...j.timeline, { at: nowIso(), label, by }];
      const sys = (jobId: ID, text: string, extra: Partial<ChatMessage> = {}) =>
        set((s) => ({ messages: [...s.messages, { id: uid('msg'), jobId, from: 'system', kind: 'system', text, at: nowIso(), ...extra }] }));
      /**
       * Sleek price check: when the artisan asks for well above the usual price (in an offer or in a
       * message), the customer is shown the usual range so they can counter. Once per amount per job.
       */
      const checkPrice = (j: Job, amount: number) => {
        const cu = get().customers.find((x) => x.id === j.customerId);
        if (!cu || j.status !== 'requested') return;
        const cat = category(j.categoryId);
        const pc = priceCheck(priceRange(get().artisans, get().jobs, cat, { city: cu.city, area: cu.area }), amount);
        if (!pc || get().messages.some((m) => m.jobId === j.id && m.kind === 'price_check' && m.priceCheck?.amount === amount)) return;
        sys(j.id, `Sleek price check: ${naira(amount)} is above the usual ${naira(pc.low)} – ${naira(pc.high)} for ${cat.name} in ${pc.place}.`, {
          kind: 'price_check',
          priceCheck: { amount, low: pc.low, high: pc.high, place: pc.place, trade: cat.name, overPct: pc.overPct },
        });
        notify(j.customerId, 'Sleek price check', `${naira(amount)} is above the usual ${naira(pc.low)} – ${naira(pc.high)} for ${cat.name}. You don’t have to accept: you can counter.`, `/chat/${j.id}`, 'job_progress');
      };
      const notify = (userId: ID, title: string, body: string, link?: string, category?: NotificationCategory) =>
        set((s) => {
          const cat = category ?? categoryFromLink(link, title);
          const silent = !shouldPush(s.notificationPrefs[userId], cat, Date.now());
          // Production: when !silent, also send an Expo push to the user's devices.
          return { notifications: [{ id: uid('n'), userId, title, body, at: nowIso(), read: false, link, category: cat, silent }, ...s.notifications] };
        });
      const adminIds = () => get().admins.map((a) => a.id);
      const providerFirst = (a: Artisan) => a.businessName ?? a.name.split(' ')[0];
      /** A new chat message: one notification per chat, updated with the latest message until it's read. */
      const messageNotice = (j: Job, from: 'customer' | 'artisan', text: string) => {
        const to = from === 'customer' ? j.artisanId : j.customerId;
        const a = artisanById(j.artisanId);
        const who = from === 'artisan' ? (a ? providerFirst(a) : 'Your pro') : (get().customers.find((c) => c.id === j.customerId)?.name.split(' ')[0] ?? 'Your customer');
        const link = `/chat/${j.id}`;
        set((s) => ({ notifications: s.notifications.filter((n) => !(n.userId === to && n.link === link && n.category === 'messages' && !n.read)) }));
        notify(to, who, text.length > 90 ? `${text.slice(0, 87)}…` : text, link, 'messages');
      };
      const sellerById = (id: ID) => get().sellers.find((x) => x.id === id);
      /** The signed-in user's shop: a seller account, or the shop opened from their customer/artisan profile. */
      const myShop = () => {
        const uid0 = me().userId ?? '';
        return get().sellers.find((x) => x.id === uid0 || x.ownerId === uid0);
      };
      const courierById = (id: ID) => get().couriers.find((x) => x.id === id);
      const patchCourier = (id: ID, fn: (x: Courier) => Partial<Courier>) => set((st) => ({ couriers: st.couriers.map((x) => (x.id === id ? { ...x, ...fn(x) } : x)) }));
      const logProvider = (provider: ProviderKey, action: string, summary: string, okFlag = true) =>
        set((s) => ({ providerLog: [{ id: uid('pv'), provider, action, summary, ok: okFlag, at: nowIso() }, ...s.providerLog].slice(0, 300) }));
      const sendEmail = (to: string | undefined, subject: string, body: string, userId?: ID) => {
        if (!to) return;
        set((s) => ({ emails: [{ id: uid('em'), to, userId, subject, body, at: nowIso() }, ...s.emails].slice(0, 200) }));
        logProvider('email', 'send', `${providerInfo('email').name}: “${subject}” to ${to}`);
      };
      const rate = () => get().platformConfig?.commissionRate ?? Esc.COMMISSION_RATE;
      const isSuspended = (id?: ID) => !!id && !!(get().customers.find((c) => c.id === id)?.suspended || artisanById(id)?.suspended || sellerById(id)?.suspended || courierById(id)?.suspended);
      const SUSPENDED = 'Your account is suspended. Open Help to talk to Sleek Support.';
      const requireAdmin = (): Result<AdminActor> => (adminActor ? ok(adminActor) : fail('Only Sleek staff can do this, from the admin console.'));
      const patchGuarantor = (id: ID, fn: (g: Guarantor) => Guarantor) => {
        if (artisanById(id)) patchArtisan(id, (a) => ({ guarantor: a.guarantor && fn(a.guarantor) }));
        else if (courierById(id)) patchCourier(id, (x) => ({ guarantor: x.guarantor && fn(x.guarantor) }));
        else set((st) => ({ sellers: st.sellers.map((x) => (x.id === id && x.guarantor ? { ...x, guarantor: fn(x.guarantor) } : x)) }));
      };
      /** Phase 2: a fresh private link for the guarantor, valid for 48 hours. */
      const issueGuarantorLink = (id: ID) => {
        const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
        const token = `g${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
        const sentAt = nowIso();
        const url = `/g/${token}`;
        patchGuarantor(id, (g) => ({ ...g, check: 'link_sent', link: { token, sentAt, expiresAt: linkExpiresAt(sentAt) }, question: pickQuestion(token, owner?.name ?? ''), submission: undefined, reviewNote: undefined }));
        const d = owner?.guarantor?.phone.replace(/\D/g, '') ?? '';
        logProvider('sms', 'guarantor_link', `${providerInfo('sms').name}: guarantor live link sent to •••• ${d.slice(-4)} (expires in 48 hours)`);
        notify(id, 'Live link sent to your guarantor', 'They have 48 hours to record a short video and photograph their ID. You can keep setting up meanwhile, but you can’t receive work until they’re verified.', '/verify', 'verification');
        return { token, url };
      };
      const guarantorDecided = (id: ID, decision: 'verified' | 'rejected', note: string) => {
        const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
        if (!owner) return;
        if (decision === 'verified') {
          const ready = readyForWork(owner);
          notify(id, 'Guarantor verified', ready ? 'You can now receive work on Sleek.' : `Still to do before work: ${workBlockers(owner).join('; ').toLowerCase()}.`, '/verify', 'verification');
          sendEmail(owner.email, 'Your guarantor is verified', `Hi ${owner.name.split(' ')[0]}, the Sleek team verified ${owner.guarantor?.name}. ${ready ? 'You can now receive work on Sleek.' : `Still to do before you can receive work: ${workBlockers(owner).join('; ').toLowerCase()}.`}`, id);
        } else {
          notify(id, 'Guarantor check not accepted', `Reason: ${note}. Send them a new link or choose another guarantor.`, '/verify', 'verification');
          sendEmail(owner.email, 'Action needed: your guarantor', `Hi ${owner.name.split(' ')[0]}, the Sleek team could not accept ${owner.guarantor?.name}'s live check. Reason: ${note}. Open Verification in the app to send a new link or choose another guarantor.`, id);
        }
      };
      /** Identity of whoever is verifying: the artisan, one of their workers, a seller, a rider, or a customer listing on Sleek Services. */
      const identityOwner = (workerId?: ID): { kind: 'artisan' | 'worker' | 'seller' | 'rider' | 'customer'; name: string; identity: IdentityVerification; email?: string } | null => {
        const id = me().userId;
        if (!id) return null;
        const cu = get().customers.find((x) => x.id === id);
        if (cu) return { kind: 'customer', name: cu.name, identity: cu.identity ?? emptyIdentity(), email: cu.email };
        const cr = courierById(id);
        if (cr) return { kind: 'rider', name: cr.name, identity: cr.identity, email: cr.email };
        const sel = sellerById(id);
        if (sel) return { kind: 'seller', name: sel.name, identity: sel.identity, email: sel.email };
        const a = artisanById(id);
        if (!a) return null;
        if (workerId) {
          const w = a.workers.find((x) => x.id === workerId);
          return w ? { kind: 'worker', name: w.name, identity: w.identity, email: a.email } : null;
        }
        return { kind: 'artisan', name: a.name, identity: a.identity, email: a.email };
      };
      /** ID matched to the face: tell them what's next. */
      const identityNotice = (owner: NonNullable<ReturnType<typeof identityOwner>>, workerId?: ID) => {
        const id = me().userId!;
        if (owner.kind === 'rider') return notify(id, 'Identity verified', 'Next: your guarantor and vehicle details.', '/verify', 'verification');
        if (owner.kind === 'seller') return notify(id, 'Identity verified', 'Next: your guarantor and business registration.', '/verify', 'verification');
        if (owner.kind === 'customer') return notify(id, 'ID verified', 'Your ID matches your face. You can list on Sleek Services now, and you won’t need to verify it again.', '/seller', 'verification');
        notify(id, 'Identity verified', workerId ? 'Your worker’s identity is verified.' : 'Your ID matches your face. Next: your guarantor and proof of your skills, if they’re not done yet.', '/verify', 'verification');
        if (!workerId) sendEmail(owner.email, 'Identity verified', `Hi ${owner.name.split(' ')[0]}, your ID matches your live face check. If they’re not done yet, finish your guarantor and the proof of your skills to get the Sleek Verified badge.`, id);
      };
      /** Customers verify with their face only: a live face check, no ID card. The selfie becomes their profile photo. */
      const customerFaceCheck = async (c: Customer, frames: string[], challenges: string[]): Promise<Result> => {
        if ((c.identity?.failedAttempts ?? 0) >= MAX_VERIFICATION_FAILURES) return fail('The face check is locked after 3 failed attempts. Talk to Support to finish it.');
        const patchC = (fn: (i: IdentityVerification) => IdentityVerification, extra: Partial<Customer> = {}) => set((st) => ({ customers: st.customers.map((x) => (x.id === c.id ? { ...x, ...extra, identity: fn(x.identity ?? emptyIdentity()) } : x)) }));
        const live = await identityProvider.checkLiveness({ frames, challenges });
        if (!live.passed) {
          patchC((i) => ({ ...i, liveness: 'failed', failedAttempts: (i.failedAttempts ?? 0) + 1 }));
          logProvider('identity', 'liveness', `${providerInfo('identity').name}: customer face check failed`, false);
          return fail(live.reason ?? 'Face check failed. Try again in good light.');
        }
        patchC((i) => ({ ...i, liveness: 'passed', selfieRef: live.selfieRef, verifiedAt: nowIso() }), frames[0] && !c.photoUri ? { photoUri: frames[0] } : {});
        logProvider('identity', 'liveness', `${providerInfo('identity').name}: customer live face check passed (${Math.round(live.score * 100)}%), no duplicate faces found`);
        notify(c.id, 'Face check passed', 'You can book any artisan on Sleek.', '/home', 'verification');
        return ok(undefined);
      };
      const patchIdentity = (workerId: ID | undefined, fn: (i: IdentityVerification) => IdentityVerification) => {
        let id = me().userId!;
        // A delivery profile on someone's account uses the owner's one ID check.
        const owned = courierById(id)?.ownerId;
        if (owned) id = owned;
        if (sellerById(id)) return set((s) => ({ sellers: s.sellers.map((x) => (x.id === id ? { ...x, identity: fn(x.identity) } : x)) }));
        if (!owned && courierById(id)) return patchCourier(id, (x) => ({ identity: fn(x.identity) }));
        if (get().customers.some((x) => x.id === id)) set((s) => ({ customers: s.customers.map((x) => (x.id === id ? { ...x, identity: fn(x.identity ?? emptyIdentity()) } : x)) }));
        else if (workerId) return patchArtisan(id, (a) => ({ workers: a.workers.map((w) => (w.id === workerId ? { ...w, identity: fn(w.identity) } : w)) }));
        else patchArtisan(id, (a) => ({ identity: fn(a.identity) }));
        // One ID per person: the shop on their profile always carries the same identity.
        const ident = get().customers.find((x) => x.id === id)?.identity ?? artisanById(id)?.identity;
        if (ident) set((s) => ({ sellers: s.sellers.map((x) => (x.ownerId === id ? { ...x, identity: ident } : x)), couriers: s.couriers.map((x) => (x.ownerId === id ? { ...x, identity: ident } : x)) }));
      };
      const allIdentities = () => [
        ...get().artisans.flatMap((a) => [{ owner: a.id, identity: a.identity }, ...a.workers.map((w) => ({ owner: `${a.id}/${w.id}`, identity: w.identity }))]),
        // Shops on a profile carry their owner's identity, so they're not counted twice.
        ...get().sellers.filter((x) => !x.ownerId).map((x) => ({ owner: x.id, identity: x.identity })),
        ...get().couriers.filter((x) => !x.ownerId).map((x) => ({ owner: x.id, identity: x.identity })),
        ...get().customers.filter((x) => x.identity).map((x) => ({ owner: x.id, identity: x.identity! })),
      ];
      /** After a first transaction (a job's price agreed, or a first listing): tell a professional what's due before anything new (push). */
      const starterNudges = (artisanId: ID) => {
        const a = artisanById(artisanId);
        if (!a) return;
        const g = proGateOf(a, get().jobs);
        if (!g.verified && g.todo.length && g.left === 0) {
          notify(a.id, 'Do your ID check next', starterMessage(g), '/verify', 'verification');
          patchArtisan(a.id, () => ({ starterRemindedAt: nowIso() }));
        }
      };
      const isOffline = () => !get().network.online;
      const OFFLINE = 'You’re offline. Connect to the internet to do this — nothing has been charged.';
      const OFFLINE_ACTION = 'You’re offline. This needs a connection — try again when you’re back online.';
      const referralCodeOf = (id: ID, name: string) => makeReferralCode(name, id);
      /** Check whether this user's referral now qualifies, and reward the referrer once. */
      const checkReferral = (refereeId: ID, role: 'customer' | 'artisan', completedJobs: number) => {
        const r = get().referrals.find((x) => x.refereeId === refereeId && x.status === 'pending');
        if (!r || !referralQualifies(role, completedJobs)) return;
        set((s) => ({ referrals: s.referrals.map((x) => (x.id === r.id ? { ...x, status: 'qualified', qualifiedAt: nowIso() } : x)) }));
        if (artisanById(r.referrerId)) {
          set((s) => ({ ledger: [{ id: uid('led'), artisanId: r.referrerId, type: 'referral_bonus', amount: r.reward, at: nowIso(), note: `Referral bonus: ${r.refereeName}` }, ...s.ledger] }));
        } else {
          set((s) => ({ customers: s.customers.map((c) => (c.id === r.referrerId ? { ...c, credit: (c.credit ?? 0) + r.reward } : c)) }));
        }
        notify(r.referrerId, 'You earned a referral reward', `${r.refereeName} qualified — ${naira(r.reward)} added${artisanById(r.referrerId) ? ' to your earnings' : ' as Sleek credit'}.`, '/referrals', 'referrals');
        // The person who joined is rewarded too.
        const welcome = WELCOME_REWARD[role];
        if (artisanById(refereeId)) {
          set((s) => ({ ledger: [{ id: uid('led'), artisanId: refereeId, type: 'referral_bonus', amount: welcome, at: nowIso(), note: 'Welcome bonus for joining with a referral code' }, ...s.ledger] }));
        } else {
          set((s) => ({ customers: s.customers.map((c) => (c.id === refereeId ? { ...c, credit: (c.credit ?? 0) + welcome } : c)) }));
        }
        notify(refereeId, 'Welcome bonus unlocked', `${naira(welcome)} added${artisanById(refereeId) ? ' to your earnings' : ' as Sleek credit'} for joining with a friend’s code.`, '/referrals', 'referrals');
      };
      const nameOf = (id: ID) => get().customers.find((c) => c.id === id)?.name ?? artisanById(id)?.businessName ?? artisanById(id)?.name ?? 'User';

      const releaseToArtisan = (j: Job, reason: 'customer_approved' | 'auto_release') => {
        const a = artisanById(j.artisanId)!;
        const escrow = Esc.release(j.escrow, isTrusted(a, Date.now()), reason, nowIso(), rate());
        patchJob(j.id, (x) => ({
          status: 'completed',
          escrow,
          payPlan: x.payPlan ? { ...x.payPlan, parts: x.payPlan.parts.map((p) => (p.status === 'held' ? { ...p, status: 'released' as const, releasedAt: nowIso(), toArtisan: escrow.releasedToArtisan, commission: escrow.commission } : p)) } : undefined,
          timeline: timeline(x, reason === 'auto_release' ? 'No response from customer — payment auto-released' : 'Customer approved — payment released', 'system'),
        }));
        set((s) => ({
          ledger: [{ id: uid('led'), artisanId: a.id, jobId: j.id, type: 'escrow_release', amount: escrow.releasedToArtisan!, at: nowIso(), note: j.title }, ...s.ledger],
        }));
        patchArtisan(a.id, (x) => ({ stats: { ...x.stats, completedJobs: x.stats.completedJobs + 1 } }));
        checkReferral(a.id, 'artisan', a.stats.completedJobs + 1);
        checkReferral(j.customerId, 'customer', get().jobs.filter((x) => x.customerId === j.customerId && x.status === 'completed').length);
        sys(j.id, j.payPlan ? `Final part released to the artisan. The job is complete.` : 'Payment released to the artisan. The job is complete.');
        notify(a.id, 'Payment released', `${naira(escrow.releasedToArtisan!)} for “${j.title}” is now in your earnings.`, '/earnings');
        notify(j.customerId, reason === 'auto_release' ? 'Payment auto-released' : 'Job completed', `“${j.title}” is complete. Please rate your artisan.`, `/review/${j.id}`);
      };

      /** The name the customer sees for whoever is coming: the assigned worker on team jobs. */
      const arrivalName = (j: Job) => {
        const a = artisanById(j.artisanId);
        const w = j.workerId ? a?.workers.find((x) => x.id === j.workerId) : undefined;
        return (w?.name ?? (a ? providerFirst(a) : 'Your artisan')).split(' ')[0];
      };
      /** Make sure the job has a door code, then tell the customer (and text the person meeting the artisan). */
      const sendDoorCode = (jobId: ID, again = false) => {
        const j = job(jobId);
        if (!j || j.status !== 'funded') return;
        const arrival = j.arrival ?? newArrival('me');
        const who = arrivalName(j);
        if (arrival.meet === 'someone' && arrival.contact && (again || !arrival.codeSentAt)) {
          logProvider('sms', 'door_code', `${providerInfo('sms').name}: door code and ${who}’s photo link sent to ${arrival.contact.name} (${maskPhone(arrival.contact.phone)})`);
          patchJob(jobId, () => ({ arrival: { ...arrival, codeSentAt: nowIso() } }));
          notify(j.customerId, again ? 'Door code sent again' : `Door code sent to ${arrival.contact.name}`, `${arrival.contact.name} got the code by SMS with ${who}’s photo. They give it to ${who} only once the face matches.`, `/job/${jobId}`, 'job_progress');
        } else if (!j.arrival) {
          patchJob(jobId, () => ({ arrival }));
        }
      };
      /** Something is wrong at the door: block the start and alert Sleek support at once. */
      const lockArrival = (jobId: ID, reason: 'codes' | 'face' | 'not_them', note: string) => {
        const j = job(jobId);
        if (!j?.arrival || j.arrival.lockedAt) return;
        const alert: SafetyAlert = { id: uid('sos'), userId: j.customerId, role: 'customer', jobId, kind: 'arrival_check', note, at: nowIso(), status: 'open' };
        set((s) => ({ safetyAlerts: [alert, ...s.safetyAlerts] }));
        patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, lockedAt: alert.at, lockReason: reason, alertId: alert.id }, safetyAlertIds: [...(x.safetyAlertIds ?? []), alert.id], timeline: timeline(x, `Start blocked, Sleek support alerted: ${note}`, 'system') }));
        for (const id of adminIds()) notify(id, '🚨 Arrival check failed', `${note} Job ${jobId.slice(-6).toUpperCase()} · call both sides now.`, undefined, 'safety');
        const who = arrivalName(j);
        notify(j.customerId, 'Don’t let them start yet', `${reason === 'not_them' ? 'You said the person at the door isn’t' : reason === 'face' ? 'The face at the door didn’t match' : 'Too many wrong door codes for'} ${who}. Sleek support is calling you now.`, `/job/${jobId}`, 'safety');
        notify(j.artisanId, 'Arrival check: Sleek support will call you', 'Don’t start work. Sleek support has been alerted and will call you and the customer now.', `/arrive/${jobId}`, 'safety');
        sys(jobId, 'The arrival check didn’t pass, so the job can’t start yet. Sleek support has been alerted and is calling both of you now.');
      };
      const clearArrival = (jobId: ID, by: 'code' | 'customer' | 'support', note?: string) => {
        const j = job(jobId);
        if (!j?.arrival) return;
        patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, clearedAt: nowIso(), clearedBy: by, nobodyAt: undefined, lockedAt: undefined }, timeline: timeline(x, by === 'code' ? 'Door code correct: arrival confirmed' : by === 'customer' ? 'Customer confirmed the artisan at the door' : `Sleek support confirmed the arrival: ${note}`, by === 'code' ? 'artisan' : by === 'customer' ? 'customer' : 'admin') }));
        const who = arrivalName(j);
        sys(jobId, `Arrival confirmed${by === 'code' ? ' with the door code' : by === 'customer' ? ' by the customer' : ' by Sleek support'}. ${who} can start work.`);
        notify(j.artisanId, 'Arrival confirmed', 'You can start work now.', `/job/${jobId}`, 'job_progress');
        if (by !== 'customer') notify(j.customerId, `${who} is checked in`, `Face matched and ${by === 'code' ? 'the door code was right' : 'Sleek support confirmed it'}. They can start work.`, `/job/${jobId}`, 'job_progress');
      };
      const patchFee = (jobId: ID, feeId: ID, fn: (f: JobFee) => Partial<JobFee>) => patchJob(jobId, (x) => ({ fees: (x.fees ?? []).map((f) => (f.id === feeId ? { ...f, ...fn(f) } : f)) }));
      /** `hold`: the fee goes to the artisan but stays protected (no-show appeal window); nothing reaches their earnings yet. */
      const releaseFee = (jobId: ID, feeId: ID, why: string, hold = false) => {
        const j = job(jobId);
        const f = j?.fees?.find((x) => x.id === feeId);
        if (!j || !f || f.status !== 'held') return;
        const { commission, toArtisan } = feeSplit(f.amount, rate(), FEE_LINE[f.type]);
        const at = nowIso();
        patchFee(jobId, feeId, () => ({ status: 'released', releasedAt: at, commission, toArtisan }));
        patchJob(jobId, (x) => ({ timeline: timeline(x, `${FEE_LABEL[f.type]} ${hold ? 'kept for the artisan' : 'released to the artisan'} (${why})`, 'system') }));
        if (hold) return;
        set((st) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'fee_release', amount: toArtisan, at, note: `${FEE_LABEL[f.type]}: ${j.title}` }, ...st.ledger] }));
        notify(j.artisanId, `${FEE_LABEL[f.type]} released`, `${naira(toArtisan)} for “${j.title}” is in your earnings (after ${Math.round(rate() * 100)}% Sleek commission).`, '/earnings', 'payments');
      };
      /**
       * A job closes before work with a fee still protected. The artisan declining or not replying: all of it back.
       * The customer cancelling before the artisan replied: all of it back. Once the artisan replied: half back,
       * half to the artisan for the time they set aside.
       */
      const refundFee = (jobId: ID, feeId: ID, why: string, by: FeeCloseBy) => {
        const j = job(jobId);
        const f = j?.fees?.find((x) => x.id === feeId);
        if (!j || !f || f.status !== 'held') return;
        const { refund, kept } = feeOnClose(f, by);
        const at = nowIso();
        const a = artisanById(j.artisanId);
        const first = a?.businessName ?? a?.name.split(' ')[0] ?? 'The artisan';
        if (kept > 0) {
          const { commission, toArtisan } = feeSplit(kept, rate(), FEE_LINE[f.type]);
          patchFee(jobId, feeId, () => ({ status: 'refunded', refundedAt: at, refundedAmount: refund, keptByArtisan: kept, commission, toArtisan }));
          set((st) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'fee_release', amount: toArtisan, at, note: `Half of the ${FEE_LABEL[f.type].toLowerCase()} (customer cancelled): ${j.title}` }, ...st.ledger] }));
          notify(j.artisanId, `Half of your ${FEE_LABEL[f.type].toLowerCase()} is yours`, `The customer cancelled “${j.title}”. ${naira(toArtisan)} is in your earnings for the time you set aside.`, '/earnings', 'payments');
        } else {
          patchFee(jobId, feeId, () => ({ status: 'refunded', refundedAt: at, refundedAmount: refund }));
        }
        patchJob(jobId, (x) => ({ timeline: timeline(x, kept > 0 ? `${FEE_LABEL[f.type]}: ${naira(refund)} refunded, ${naira(kept)} to the artisan (${why})` : `${FEE_LABEL[f.type]} refunded in full (${why})`, 'system') }));
        logProvider('payments', 'refund', `${providerInfo('payments').name}: ${naira(refund)} of a ${FEE_LABEL[f.type].toLowerCase()} refunded`);
        notify(
          j.customerId,
          kept > 0 ? `${naira(refund)} refunded` : `${FEE_LABEL[f.type]} refunded`,
          kept > 0 ? `${naira(refund)} is on its way back. ${naira(kept)} goes to ${first} for the time they set aside for “${j.title}”.` : `${naira(refund)} for “${j.title}” is on its way back to you, in full.`,
          `/job/${jobId}`,
          'payments',
        );
      };
      /** Close a job's fees: settle what's held (unless already the artisan's), drop what was never paid. */
      /** Held no-show money goes to the artisan's earnings (appeal window over, or the appeal was not upheld). */
      const releaseNoShow = (jobId: ID, why: string) => {
        const j = job(jobId);
        const p = j?.noShow?.payout;
        if (!j || !p || p.status !== 'held') return;
        const at = nowIso();
        patchJob(jobId, (x) => ({ noShow: { ...x.noShow!, payout: { ...p, status: 'paid', paidAt: at } }, timeline: timeline(x, `No-show payment released to the artisan (${why})`, 'system') }));
        if (p.amount > 0) set((st) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'no_show_payout', amount: p.amount, at, note: `No-show payment: ${j.title}` }, ...st.ledger] }));
        notify(j.artisanId, 'No-show payment released', `${naira(p.amount)} for “${j.title}” is in your earnings.`, '/earnings', 'payments');
      };
      const settleFeesOnClose = (jobId: ID, why: string, by: FeeCloseBy) => {
        const j = job(jobId);
        for (const f of j?.fees ?? []) if (f.status === 'held') refundFee(jobId, f.id, why, by);
        patchJob(jobId, (x) => ({ fees: (x.fees ?? []).filter((f) => f.status !== 'negotiating' && f.status !== 'unpaid') }));
      };
      /** The artisan's first reply after the fee was paid stops the 6-hour refund clock. */
      const engaged = (jobId: ID, _why: string) => {
        const b = bookingFeeOf(job(jobId) ?? {});
        if (b && b.status === 'held' && !b.engagedAt) patchFee(jobId, b.id, () => ({ engagedAt: nowIso() }));
      };
      const chatLocked = (j: Job, party: 'customer' | 'artisan'): string | null => {
        if (chatOpen(j)) return null;
        const a = artisanById(j.artisanId);
        if (!j.acceptedAt) return party === 'customer' ? `Waiting for ${a?.businessName ?? a?.name.split(' ')[0] ?? 'the artisan'} to accept your request.` : 'Accept the request to open the chat.';
        const b = bookingFeeOf(j)!;
        const label = FEE_LABEL[b.type].toLowerCase();
        return party === 'customer' ? `Pay the ${naira(b.amount)} ${label} to open the chat.` : `The chat opens when the customer pays your ${naira(b.amount)} ${label}.`;
      };

      return {
        ...initialData(),
        hydrated: false,

        // ---- session -------------------------------------------------------
        completeOnboarding: () => set({ onboarded: true }),
        signInDemo: (kind) => {
          const map = {
            customer: { userId: DEMO_CUSTOMER_ID, role: 'customer' as const, phone: '+2348000000001' },
            artisan: { userId: DEMO_ARTISAN_ID, role: 'artisan' as const, phone: '+2348000000000' },
            team: { userId: 'art_brightclean', role: 'artisan' as const, phone: '+2348000000002' },
            agency: { userId: 'art_buildpro', role: 'artisan' as const, phone: '+2348000000003' },
            seller: { userId: DEMO_SELLER_ID, role: 'seller' as const, phone: '+2348000000004' },
            rider: { userId: DEMO_RIDER_ID, role: 'rider' as const, phone: '+2348000000201' },
          };
          set({ session: { ...map[kind], token: uid('tok') }, onboarded: true });
        },
        sendSignInCode: (phone) => {
          const code = demoCode(`sms:${phone}:${Math.floor(Date.now() / 300_000)}`);
          logProvider('sms', 'otp', `${providerInfo('sms').name}: sign-in code sent to •••• ${phone.replace(/\D/g, '').slice(-4)}`);
          return code;
        },
        sendEmailCode: (email) => {
          const code = demoCode(`email:${email.toLowerCase()}:${Math.floor(Date.now() / 600_000)}`);
          sendEmail(email.trim(), 'Your Sleek confirmation code', `Your code is ${code}. It expires in 10 minutes. Sleek staff will never ask you for it.`);
          return code;
        },
        register: ({ phone: rawPhone, name, role, accountType, businessName, email, city, area, referralCode, authProvider, consents, dateOfBirth, guardian, customerKind }) => {
          const tooYoung = ageProblem(role === 'customer' ? 'customer' : role === 'seller' ? 'seller' : role === 'rider' ? 'rider' : accountType ?? 'individual', dateOfBirth);
          if (tooYoung) return fail(tooYoung);
          const digits = rawPhone.replace(/\D/g, '');
          const phone = digits ? (digits.startsWith('234') ? `+${digits}` : `+234${digits.replace(/^0/, '')}`) : rawPhone;
          const everyone = [...get().customers, ...get().artisans, ...get().sellers, ...get().couriers];
          const taken = everyone.some((u) => u.phone.replace(/\D/g, '').slice(-10) === digits.slice(-10));
          if (digits && taken) return fail('An account already uses this phone number. Sign in instead. One person, one account.');
          if (email && everyone.some((u) => 'email' in u && u.email?.toLowerCase() === email.trim().toLowerCase())) return fail('An account already uses this email. Sign in instead.');
          const meta = { authProvider: authProvider ?? 'phone', consents: consents ?? [], phoneVerified: true, emailVerified: !!email, dateOfBirth };
          if (role !== 'customer' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email ?? '')) return fail('Enter a valid email address. We send your verification results there.');
          if (role === 'rider') {
            const rid = uid('rd');
            const cr: Courier = { id: rid, role: 'rider', name, phone, email: email!.trim(), area, city, joinedAt: nowIso(), identity: emptyIdentity(), online: false, avatarColor: '#0284C7', rating: 5, deliveries: 0, ...meta };
            set((st) => ({ couriers: [...st.couriers, cr], session: { userId: rid, role: 'rider', phone, token: uid('tok') }, onboarded: true }));
            notify(rid, 'Welcome to Sleek Delivery', 'Finish verification to start delivering: identity, guarantor and vehicle.', '/verify');
            sendEmail(cr.email, 'Welcome to Sleek Delivery', `Hi ${name.split(' ')[0]}, finish verification in the app (your ID and face check, a guarantor and your vehicle details) to start delivering Sleek Services orders.`, rid);
            return ok(undefined);
          }
          if (role === 'seller') {
            // No registered business needed: the shop name defaults to the seller's own name.
            const sid = uid('sel');
            const sel: Seller = { id: sid, role: 'seller', name, businessName: businessName?.trim() || `${name.split(' ')[0]}’s Shop`, phone, email: email!.trim(), area, city, joinedAt: nowIso(), identity: emptyIdentity(), storeLive: false, avatarColor: '#0284C7', ...meta };
            set((s) => ({ sellers: [...s.sellers, sel], session: { userId: sid, role: 'seller', phone, token: uid('tok') }, onboarded: true }));
            notify(sid, 'Welcome to Sleek Services', 'Finish verification to open your store: identity and a guarantor. No registered business (CAC) is needed.', '/verify');
            sendEmail(sel.email, 'Welcome to Sleek Services', `Hi ${name.split(' ')[0]}, finish verification in the app (your ID and face check, and a guarantor) to open ${sel.businessName} on Sleek Services. You don’t need a registered business.`, sid);
            return ok(undefined);
          }
          let referrer: { id: ID; name: string } | undefined;
          if (referralCode?.trim()) {
            const code = referralCode.trim().toUpperCase();
            referrer = [...get().customers, ...get().artisans].map((u) => ({ id: u.id, name: u.name })).find((u) => referralCodeOf(u.id, u.name) === code);
            if (!referrer) return fail('That referral code wasn’t found. Check it, or leave it empty.');
          }
          const id = uid(role === 'customer' ? 'cus' : 'art');
          let guardianRec: Customer['guardian'];
          if (role === 'customer' && isMinor({ dateOfBirth })) {
            // 16–17: a parent or guardian consents (NDPA) and is told by SMS.
            const gd = (guardian?.phone ?? '').replace(/\D/g, '');
            if ((guardian?.name ?? '').trim().split(/\s+/).length < 2) return fail('You’re under 18: enter your parent or guardian’s full name.');
            if (!/^(0[789][01]\d{8}|234[789][01]\d{8})$/.test(gd)) return fail('Enter your parent or guardian’s Nigerian mobile number.');
            if (gd.slice(-10) === digits.slice(-10)) return fail('Your parent or guardian’s number must be different from yours.');
            guardianRec = { name: guardian!.name.trim(), phone: guardian!.phone.trim(), consentAt: nowIso() };
            logProvider('sms', 'guardian_notice', `${providerInfo('sms').name}: parent/guardian told about ${name.split(' ')[0]}’s new Sleek customer account (•••• ${gd.slice(-4)})`);
          }
          if (role === 'customer') {
            const c: Customer = { id, role: 'customer', name, phone, email: email?.trim() || undefined, ...meta, guardian: guardianRec, identity: emptyIdentity(), accountKind: customerKind ?? 'personal', family: customerKind === 'family' ? [] : undefined, area, city, joinedAt: nowIso(), addresses: [{ label: 'Home', line1: PLACEHOLDER_LINE, area, city, state: stateOf(city) }] };
            set((s) => ({ customers: [...s.customers, c] }));
          } else {
            const a: Artisan = {
              id,
              role: 'artisan',
              accountType: accountType ?? 'individual',
              businessName: businessName?.trim() || (accountType === 'team' ? `${name.split(' ')[0]}’s Team` : undefined),
              name,
              phone,
              bio: '',
              area,
              city,
              yearsExperience: 1,
              online: false,
              identity: emptyIdentity(),
              skills: [],
              startingPrices: {},
              stats: { completedJobs: 0, cancelledByArtisan: 0, disputesOpened: 0, disputesLost: 0, ruleViolations: 0, ratingSum: 0, ratingCount: 0, onTimeRate: 1 },
              workers: [],
              calendarMode: accountType && accountType !== 'individual' ? 'shared' : undefined,
              workingHours: { 0: null, 1: { start: 8, end: 18 }, 2: { start: 8, end: 18 }, 3: { start: 8, end: 18 }, 4: { start: 8, end: 18 }, 5: { start: 8, end: 18 }, 6: { start: 9, end: 15 } },
              joinedAt: nowIso(),
              email: email?.trim(),
              ...meta,
              avatarColor: '#0EA5E9',
              business: accountType && accountType !== 'individual' ? { serviceAreas: [area], teamSize: 1, completedOnboarding: false } : undefined,
            };
            set((s) => ({ artisans: [...s.artisans, a] }));
            notify(id, 'Welcome to Sleek', 'Finish verification to open your account: identity, guarantor and a live skill video.', '/verify');
            sendEmail(a.email, 'Welcome to Sleek', `Hi ${name.split(' ')[0]}, finish verification in the app: your ID and face check, a guarantor${accountType === 'agency' ? ', your CAC registration' : ''} and a live video for each skill. The Sleek team reviews within 24 hours.`, id);
          }
          if (referrer) {
            const ref: Referral = { id: uid('ref'), code: referralCode!.trim().toUpperCase(), referrerId: referrer.id, refereeId: id, refereeName: `${name.split(' ')[0]} ${name.split(' ')[1]?.[0] ?? ''}.`, refereeRole: role === 'customer' ? 'customer' : 'artisan', status: 'pending', reward: REFERRAL_REWARD[role === 'customer' ? 'customer' : 'artisan'], at: nowIso() };
            set((s) => ({ referrals: [ref, ...s.referrals] }));
            notify(referrer.id, 'Your friend joined Sleek', `${ref.refereeName} signed up with your code. You’ll earn ${naira(ref.reward)} when they qualify.`, '/referrals', 'referrals');
          }
          set({ session: { userId: id, role, phone, token: uid('tok') }, onboarded: true });
          return ok(undefined);
        },
        signOut: () => set({ session: {} }),
        setTheme: (mode) => set((s) => ({ settings: { ...s.settings, themeMode: mode } })),
        updateSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
        resetDemo: () => set({ ...initialData(), onboarded: true, session: {} }),

        // ---- customer extras ---------------------------------------------
        toggleFavourite: (artisanId) => {
          const id = me().userId;
          let now = false;
          set((s) => ({
            customers: s.customers.map((c) => {
              if (c.id !== id) return c;
              const has = (c.favourites ?? []).includes(artisanId);
              now = !has;
              return { ...c, favourites: has ? (c.favourites ?? []).filter((x) => x !== artisanId) : [...(c.favourites ?? []), artisanId] };
            }),
          }));
          return now;
        },
        setMatchingPrefs: (p) => set((s) => ({ customers: s.customers.map((c) => (c.id === s.session.userId ? { ...c, prefs: { ...DEFAULT_PREFS, ...c.prefs, ...p } } : c)) })),
        setTrustedContact: (c) => {
          if (c && !/^(0[789][01]\d{8}|234[789][01]\d{8})$/.test(c.phone.replace(/\D/g, ''))) return fail('Enter a valid Nigerian mobile number.');
          const uidMe = me().userId;
          set((s) => ({ customers: s.customers.map((x) => (x.id === uidMe ? { ...x, trustedContact: c } : x)) }));
          return ok(undefined);
        },
        addTip: (jobId, amount, method) => single(`tip:${jobId}`, async () => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can tip.');
          const err = validateTip(j, amount);
          if (err) return fail(err);
          if (isOffline()) return fail(OFFLINE);
          const res = await payments.payOrder({ orderId: `tip_${jobId}`, amount, method });
          if (!res.ok) return fail(res.error ?? 'Payment failed.');
          patchJob(jobId, (x) => ({ tip: { amount, at: nowIso(), reference: res.reference! }, timeline: timeline(x, `Customer added a ${naira(amount)} tip`, 'customer') }));
          set((s) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'tip', amount, at: nowIso(), note: `Tip: ${j.title}` }, ...s.ledger] }));
          notify(j.artisanId, 'You received a tip 🎉', `${naira(amount)} tip for “${j.title}”. Tips are 100% yours.`, '/earnings', 'payments');
          return ok(undefined);
        }),
        decideExtension: (jobId, approve) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can approve more time.');
          const req = pendingExtension(j);
          if (!req) return fail('There is no request waiting.');
          if (approve && extensionClashes(j, req.extraMinutes, get().jobs)) return fail('The artisan has another booking right after — they can’t stay longer. Decline and agree a follow-up job instead.');
          // Never reveal that the professional is under 18: the customer just sees their working hours.
          if (approve && isMinor(artisanById(j.artisanId)) && minorExtensionProblem(new Date(j.window.end), new Date(req.newEnd))) return fail('This professional finishes by 7pm. Decline and agree a follow-up job instead.');
          patchJob(jobId, (x) => ({
            window: approve ? { ...x.window, end: req.newEnd } : x.window,
            extensions: (x.extensions ?? []).map((e) => (e.id === req.id ? { ...e, status: approve ? 'approved' : 'declined', decidedAt: nowIso() } : e)),
            timeline: timeline(x, approve ? `More time approved (+${req.extraMinutes} min)` : 'More time declined', 'customer'),
          }));
          sys(jobId, approve ? `Customer approved ${req.extraMinutes} more minutes. New finish time: ${new Date(req.newEnd).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}. The price stays the same unless you agree a new job.` : 'Customer declined the request for more time.');
          notify(j.artisanId, approve ? 'More time approved' : 'More time declined', `“${j.title}”`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        submitGuaranteeClaim: (jobId, details, evidence) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can claim.');
          const a = artisanById(j.artisanId)!;
          if (!protectionEligible(j, a, category(j.categoryId), Date.now()).eligible) return fail('This job is not covered by Sleek Protection.');
          const w = protectionWindow(j);
          if (!w.open || new Date(w.until!).getTime() < Date.now()) return fail('The 14-day protection window for this job has closed.');
          if (j.guaranteeClaimId) return fail('You already made a claim for this job.');
          if (details.trim().length < 20) return fail('Describe what went wrong (at least 20 characters).');
          const c: GuaranteeClaim = { id: uid('gc'), jobId, customerId: j.customerId, details: details.trim(), evidence, status: 'submitted', at: nowIso() };
          set((s) => ({ guaranteeClaims: [c, ...s.guaranteeClaims] }));
          patchJob(jobId, (x) => ({ guaranteeClaimId: c.id, timeline: timeline(x, 'Sleek Protection claim submitted', 'customer') }));
          for (const id of adminIds()) notify(id, 'Protection claim', `${j.title} — up to ${naira(protectionCover(j))}`, undefined, 'disputes');
          notify(j.artisanId, 'Protection claim on a past job', `The customer reported a problem with “${j.title}”. Sleek may contact you in chat.`, `/job/${jobId}`, 'disputes');
          return ok(c.id);
        },
        addDisputeEvidence: (disputeId, media) => {
          const d = get().disputes.find((x) => x.id === disputeId);
          const j = d && job(d.jobId);
          if (!d || !j || !myParty(j)) return fail('Dispute not found.');
          if (d.status === 'resolved') return fail('This dispute is closed.');
          if (media.purpose !== 'dispute_evidence') return fail('Only dispute evidence photos can be added here.');
          set((s) => ({ disputes: s.disputes.map((x) => (x.id === disputeId ? { ...x, evidence: [...x.evidence, media] } : x)) }));
          return ok(undefined);
        },

        // ---- artisan extras ----------------------------------------------------
        shareLiveLocation: (jobId, p) => {
          const j = job(jobId);
          if (!j || j.artisanId !== me().userId) return fail('Only the job’s pro shares their location.');
          if (!sharingActive(j)) return fail('Location is shared only after “I’m on my way” and until you start the job.');
          if (!validPosition(p)) return fail('That location is outside Nigeria.');
          set((s) => ({ jobs: s.jobs.map((x) => (x.id === jobId ? { ...x, live: { lat: p.lat, lng: p.lng, heading: p.heading, at: nowIso() } } : x)) }));
          const a0 = artisanById(j.artisanId);
          const lv = a0 ? liveView(job(jobId)!, a0, 0, Date.now()) : null;
          if (lv?.etaMin != null && lv.etaMin <= 5 && !j.arrivingNotifiedAt) {
            patchJob(jobId, () => ({ arrivingNotifiedAt: nowIso() }));
            notify(j.customerId, lv.etaMin <= 1 ? `${providerFirst(a0!)} is here` : `${providerFirst(a0!)} is almost there`, lv.etaMin <= 1 ? `At your door for “${j.title}”.` : `About ${lv.etaMin} min away. Tap to see them on the map.`, `/track/${jobId}`, 'job_progress');
          }
          return ok(undefined);
        },
        markEnRoute: (jobId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can do this.');
          if (!canMarkEnRoute(j, Date.now())) return fail('You can mark “on my way” from 3 hours before the job, once Sleek Protect Pay is funded.');
          patchJob(jobId, (x) => ({ enRouteAt: nowIso(), timeline: timeline(x, 'Artisan is on the way', 'artisan') }));
          sys(jobId, 'The artisan is on the way.');
          notify(j.customerId, 'Your artisan is on the way', `For “${j.title}”.`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        requestExtension: (jobId, extraMinutes, reason) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can ask for more time.');
          const err = validateExtension(j, extraMinutes, reason);
          if (err) return fail(err);
          const m = moderateMessage(reason);
          if (!m.allowed) return fail(m.warning!);
          if (extensionClashes(j, extraMinutes, get().jobs)) return fail('That would overlap your next booking. Ask for less time.');
          if (isMinor(artisanById(j.artisanId))) {
            const late = minorExtensionProblem(new Date(j.window.end), new Date(new Date(j.window.end).getTime() + extraMinutes * 60_000));
            if (late) return fail(late);
          }
          const newEnd = new Date(new Date(j.window.end).getTime() + extraMinutes * 60_000).toISOString();
          patchJob(jobId, (x) => ({ extensions: [...(x.extensions ?? []), { id: uid('ext'), extraMinutes, newEnd, reason: reason.trim(), status: 'pending', at: nowIso() }], timeline: timeline(x, `Artisan asked for ${extraMinutes} more minutes`, 'artisan') }));
          sys(jobId, `The artisan is asking for ${extraMinutes} more minutes: “${reason.trim()}”. The customer can approve or decline on the job page.`);
          notify(j.customerId, 'Artisan needs more time', `${extraMinutes} more minutes for “${j.title}”. Approve or decline.`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        rateCustomer: (jobId, r) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can rate the customer.');
          if (j.status !== 'completed' && j.status !== 'resolved') return fail('You can rate the customer once the job is complete.');
          if (j.customerReviewId) return fail('You already rated this customer.');
          const err = validateCustomerReview(r);
          if (err) return fail(err);
          const m = moderateMessage(r.comment);
          if (!m.allowed) return fail(m.warning!);
          const rev: CustomerReview = { id: uid('crev'), jobId, customerId: j.customerId, artisanId: j.artisanId, professionalism: r.professionalism, clarity: r.clarity, payment: r.payment, comment: r.comment.trim(), at: nowIso() };
          set((s) => ({
            customerReviews: [rev, ...s.customerReviews],
            customers: s.customers.map((c) => {
              if (c.id !== j.customerId) return c;
              const st = c.customerStats ?? { ratingCount: 0, professionalismSum: 0, claritySum: 0, paymentSum: 0 };
              return { ...c, customerStats: { ratingCount: st.ratingCount + 1, professionalismSum: st.professionalismSum + r.professionalism, claritySum: st.claritySum + r.clarity, paymentSum: st.paymentSum + r.payment } };
            }),
          }));
          patchJob(jobId, () => ({ customerReviewId: rev.id }));
          return ok(undefined);
        },
        setPayoutSchedule: (sc) => patchArtisan(me().userId!, () => ({ payoutSchedule: sc })),
        addTimeOff: (t) => {
          if (!(new Date(t.end).getTime() > new Date(t.start).getTime())) return fail('The end must be after the start.');
          const a = artisanById(me().userId!);
          if (!a) return fail('Artisan accounts only.');
          const clash = get().jobs.find((j) => j.artisanId === a.id && Esc.BLOCKING_STATUSES.includes(j.status) && new Date(j.window.start) < new Date(t.end) && new Date(j.window.end) > new Date(t.start));
          if (clash) return fail(`You have a funded job then (“${clash.title}”). Finish or cancel it first.`);
          patchArtisan(a.id, (x) => ({ timeOff: [...(x.timeOff ?? []), { ...t, id: uid('off') }] }));
          return ok(undefined);
        },
        removeTimeOff: (id) => patchArtisan(me().userId!, (x) => ({ timeOff: (x.timeOff ?? []).filter((t) => t.id !== id) })),
        updateWorker: (workerId, p) => patchArtisan(me().userId!, (a) => ({ workers: a.workers.map((w) => (w.id === workerId ? { ...w, ...p } : w)) })),
        removeWorker: (workerId) => {
          const a = artisanById(me().userId!);
          if (!a) return fail('Not found.');
          if (get().jobs.some((j) => j.workerId === workerId && Esc.ACTIVE_STATUSES.includes(j.status))) return fail('This worker has active jobs. Reassign them first.');
          patchArtisan(a.id, (x) => ({ workers: x.workers.filter((w) => w.id !== workerId) }));
          return ok(undefined);
        },
        completeBusinessOnboarding: (d) => {
          const a = artisanById(me().userId!);
          if (!a || a.accountType === 'individual') return fail('Team and Agency accounts only.');
          const cacNo = (d.cacNumber ?? '').trim();
          if (cacNo && !/^(RC|BN)?\s?\d{5,8}$/i.test(cacNo)) return fail('Enter a valid CAC number (e.g. RC 1234567), or leave it empty.');
          // Agencies need CAC (or are flagged). Teams don't need it at all and are never flagged.
          if (a.accountType === 'agency' && !d.cacPending && !cacNo) return fail('Enter your CAC number (e.g. RC 1234567), or choose “Not registered yet”.');
          if (!d.serviceAreas.length) return fail('Add at least one area you serve.');
          patchArtisan(a.id, () => ({ business: { ...d, cacNumber: cacNo ? cacNo.toUpperCase() : undefined, cacPending: a.accountType === 'agency' ? !cacNo && !!d.cacPending : false, completedOnboarding: true } }));
          return ok(undefined);
        },
        submitCertificate: (categoryId, media, workerId) => {
          const id = me().userId!;
          if (media.purpose !== 'certificate') return fail('Take the certificate photo in the app.');
          const upd = (skills: SkillVerification[]) => skills.map((k) => (k.categoryId === categoryId ? { ...k, certificate: media, status: k.status === 'needs_more' || k.status === 'rejected' ? ('in_review' as const) : k.status } : k));
          if (workerId) patchArtisan(id, (a) => ({ workers: a.workers.map((w) => (w.id === workerId ? { ...w, skills: upd(w.skills) } : w)) }));
          else patchArtisan(id, (a) => ({ skills: upd(a.skills) }));
          for (const adm of adminIds()) notify(adm, 'Certificate uploaded', `${nameOf(id)} — ${category(categoryId).name}`, undefined, 'verification');
          return ok(undefined);
        },

        // ---- shared extras ---------------------------------------------------
        raiseSafetyAlert: (kind, note, jobId) => {
          const s0 = me();
          const alert: SafetyAlert = { id: uid('sos'), userId: s0.userId!, role: s0.role === 'artisan' ? 'artisan' : 'customer', jobId, kind, note: note.trim(), at: nowIso(), status: 'open' };
          set((s) => ({ safetyAlerts: [alert, ...s.safetyAlerts] }));
          if (jobId) patchJob(jobId, (x) => ({ safetyAlertIds: [...(x.safetyAlertIds ?? []), alert.id] }));
          if (kind !== 'shared_with_contact') {
            for (const id of adminIds()) notify(id, kind === 'sos' ? '🚨 SOS from a user' : 'Safety concern reported', `${nameOf(alert.userId)}${jobId ? ` · job ${jobId.slice(-6).toUpperCase()}` : ''}${note ? ` — ${note.slice(0, 60)}` : ''}`, undefined, 'safety');
            notify(alert.userId, 'Sleek Safety has been alerted', 'A safety agent will contact you in the app within minutes. If you are in danger, call 112.', '/trust-safety', 'safety');
          }
          return alert;
        },
        setNotificationPref: (category, enabled) =>
          set((s) => {
            const id = s.session.userId!;
            const cur = s.notificationPrefs[id] ?? DEFAULT_NOTIFICATION_PREFS;
            return { notificationPrefs: { ...s.notificationPrefs, [id]: { ...cur, enabled: { ...cur.enabled, [category]: enabled } } } };
          }),
        setQuietHours: (q) =>
          set((s) => {
            const id = s.session.userId!;
            const cur = s.notificationPrefs[id] ?? DEFAULT_NOTIFICATION_PREFS;
            return { notificationPrefs: { ...s.notificationPrefs, [id]: { ...cur, quietHours: q } } };
          }),
        setLanguage: (l) => set((s) => ({ settings: { ...s.settings, language: l } })),
        dismissTip: (tipId) => set((s) => ({ settings: { ...s.settings, seenTips: [...new Set([...(s.settings.seenTips ?? []), tipId])] } })),
        setNetwork: (n) => {
          const wasOffline = !get().network.online;
          set({ network: n });
          if (wasOffline && n.online) get().flushOutbox();
        },
        recentTextsBy: (jobId, from) => {
          const since = Date.now() - 15 * 60_000;
          const sent = get().messages.filter((m) => m.jobId === jobId && m.from === from && m.kind === 'text' && new Date(m.at).getTime() >= since);
          const queued = get().outbox.filter((m) => m.jobId === jobId && m.from === from);
          return [...sent, ...queued].map((m) => m.text).slice(-4);
        },
        flushOutbox: () => {
          const queued = get().outbox;
          if (!queued.length || isOffline()) return;
          set({ outbox: [] });
          for (const m of queued) set((s) => ({ messages: [...s.messages, { id: m.id, jobId: m.jobId, from: m.from, kind: 'text', text: m.text, at: m.at }] }));
        },

        // ---- admin extras ------------------------------------------------------
        updateSafetyAlert: (id, status) => {
          const a = get().safetyAlerts.find((x) => x.id === id);
          set((s) => ({ safetyAlerts: s.safetyAlerts.map((x) => (x.id === id ? { ...x, status, handledBy: adminActor?.name ?? 'Sleek Safety', handledAt: nowIso() } : x)) }));
          if (a && status === 'acknowledged') notify(a.userId, 'Sleek Safety is on it', 'A safety agent has seen your alert and is following up.', '/trust-safety', 'safety');
        },
        addAdminNote: (targetType, targetId, text) => {
          if (!adminActor) return fail('Only Sleek staff can add notes.');
          if (text.trim().length < 3) return fail('Write a note.');
          set((s) => ({ adminNotes: [{ id: uid('an'), targetType, targetId, by: adminActor!.name, text: text.trim(), at: nowIso() }, ...s.adminNotes] }));
          return ok(undefined);
        },
        decideGuaranteeClaim: (id, approve, payout) => {
          if (!adminActor) return fail('Only Sleek staff can decide claims.');
          const c = get().guaranteeClaims.find((x) => x.id === id);
          const j = c && job(c.jobId);
          if (!c || !j) return fail('Claim not found.');
          if (c.status !== 'submitted') return fail('Already decided.');
          const amount = approve ? Math.min(protectionCover(j), Math.max(0, Math.round(payout))) : 0;
          set((s) => ({ guaranteeClaims: s.guaranteeClaims.map((x) => (x.id === id ? { ...x, status: approve ? 'approved' : 'declined', payout: amount } : x)) }));
          notify(c.customerId, approve ? 'Protection claim approved' : 'Protection claim declined', approve ? `Sleek will pay ${naira(amount)} to your original payment method.` : 'After review, this issue isn’t covered. See Help for details.', `/job/${j.id}`, 'disputes');
          return ok(undefined);
        },

        // ---- jobs ----------------------------------------------------------
        createJob: (input) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const s = me();
          if (s.role !== 'customer' || !s.userId) return fail('Only customers can book artisans.');
          if (isSuspended(s.userId)) return fail(SUSPENDED);
          if (artisanById(input.artisanId)?.suspended) return fail('This artisan is not taking bookings right now.');
          if (artisanById(input.artisanId) && !canWork(artisanById(input.artisanId)!, get().jobs)) return fail(PRO_NOT_TAKING);
          if (isMinor(artisanById(input.artisanId))) {
            const hrs = minorHoursProblem(new Date(input.window.start), new Date(input.window.end));
            // Never reveal that the professional is under 18: customers just see their working hours.
            if (hrs) return fail('This professional works between 7am and 7pm. Choose a time in that window.');
          }
          const cust0 = get().customers.find((c) => c.id === s.userId);
          // Every customer does the live face check (no ID card) before booking.
          if (cust0 && customerNeedsFaceCheck(cust0)) return fail(CUSTOMER_FACE_CHECK);
          const owed = owedPart(get().jobs, s.userId!, Date.now());
          if (owed) return fail(`Pay the next part of “${owed.title}” first. Its last stage was finished over ${PART_BLOCK_DAYS} days ago, and new bookings wait until it’s settled.`);
          const customer = get().customers.find((c) => c.id === s.userId)!;
          const a = artisanById(input.artisanId);
          if (!a) return fail('Artisan not found.');
          const days = input.days ?? 1;
          const badDays = validDays(days);
          if (badDays) return fail(badDays);
          const win = windowForDays(input.window, days);
          const check = bookableFor(get().jobs, a, input.categoryId, win, days);
          if (!check.ok) return fail(days > 1 ? `${a.businessName ?? a.name.split(' ')[0]} isn’t free for all ${days} days from then. Try a later start.` : check.reason!);
          const kind = input.requestKind ?? detectKind(`${input.title} ${input.description} ${input.voiceNote?.transcript ?? ''}`);
          const id = uid('job');
          const at = nowIso();
          const j: Job = {
            id,
            customerId: customer.id,
            artisanId: a.id,
            workerId: input.workerId,
            categoryId: input.categoryId,
            title: input.title.trim() || category(input.categoryId).name,
            description: input.description.trim(),
            window: win,
            days: days > 1 ? days : undefined,
            requestKind: kind,
            address: customer.addresses[input.addressIndex] ?? customer.addresses[0],
            size: category(input.categoryId).defaultSize,
            status: 'requested',
            pricePool: Pool.emptyPool(),
            escrow: { state: 'none', amount: 0 },
            issuePhotos: input.issuePhotos,
            createdAt: at,
            updatedAt: at,
            timeline: [{ at, label: input.origin === 'ugent' ? 'Request sent by Ugent (confirmed by you)' : `Request sent to ${a.businessName ?? a.name}`, by: input.origin === 'ugent' ? 'ugent' : 'customer' }],
            origin: input.origin ?? 'app',
            fees: [newUpfrontFee(upfrontRule(a, input.categoryId, kind), uid('fee'))].filter((f): f is JobFee => !!f),
            voiceNote: input.voiceNote,
            feeSuggestion: suggestFee(input.categoryId, `${input.title} ${input.description} ${input.voiceNote?.transcript ?? ''}`, get().platformConfig?.tradeFeeTypes),
            acceptedAt: input.origin === 'match' ? at : undefined,
          };
          if (input.origin === 'match') {
            j.timeline = [{ at, label: `Sleek matched you with ${a.businessName ?? a.name}`, by: 'system' }];
            const start = a.startingPrices[input.categoryId];
            if (start) {
              try {
                j.pricePool = Pool.propose(j.pricePool, 'artisan', start, uid('off'), at, 'Starting price. Tell me more and I can confirm.');
              } catch {
                // no opening offer
              }
            }
          }
          set((st) => ({ jobs: [j, ...st.jobs] }));
          sys(id, 'Chat is protected by Sleek. Phone numbers, emails, links and off-app contact are blocked here. Your exact address and both phone numbers unlock as soon as the payment is secured in Sleek Protect Pay.');
          if (input.issuePhotos.length) {
            for (const m of input.issuePhotos) set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId: id, from: 'customer', kind: 'media', text: 'Photo of the issue', at, media: m }] }));
          }
          if (j.pricePool.offers.length) set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId: id, from: 'artisan', kind: 'price', text: `Proposed ${naira(j.pricePool.offers[0].amount)}`, at, offerId: j.pricePool.offers[0].id }] }));
          if (input.voiceNote) set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId: id, from: 'customer', kind: 'voice', text: input.voiceNote!.transcript ?? 'Voice note', at, voice: { durationSec: input.voiceNote!.durationSec, transcript: input.voiceNote!.transcript } }] }));
          if (input.voiceNote) logProvider('storage', 'upload', `${providerInfo('storage').name}: voice note stored privately (${input.voiceNote.durationSec}s)`);
          notify(a.id, input.origin === 'match' ? 'You accepted a matched job' : 'New job request', `${customer.name} needs ${categoryName(input.categoryId)}: “${j.description.slice(0, 60)}”${input.origin === 'match' ? '' : '. Accept to open the chat.'}`, `/chat/${id}`);
          return ok(id);
        },

        sendMessage: (jobId, text) => {
          const j = job(jobId);
          const party = j && myParty(j);
          const res = moderateMessage(text, { recent: party ? get().recentTextsBy(jobId, party) : [] });
          if (!j || !party) return { ...res, allowed: false, warning: 'You are not part of this job.' };
          if (!text.trim()) return { ...res, allowed: false, warning: undefined };
          if (['completed', 'resolved', 'cancelled', 'declined'].includes(j.status)) return { ...res, allowed: false, warning: 'This job is closed. Chat is read-only.' };
          if (isSuspended(me().userId)) return { ...res, allowed: false, warning: SUSPENDED };
          const locked = chatLocked(j, party);
          if (locked) return { ...res, allowed: false, warning: locked };
          if (party === 'customer' && codeInMessage(j, text)) return { ...res, allowed: false, warning: DOOR_CODE_IN_CHAT };
          if (!res.allowed) {
            const userId = me().userId!;
            const strikes = get().violations.filter((v) => v.userId === userId && Date.now() - new Date(v.at).getTime() < 30 * 86_400_000).length + 1;
            if (strikes >= (get().platformConfig?.offAppStrikesToSuspend ?? 5)) {
              const reason = `Automatic: ${strikes} attempts to share contact details or move off Sleek in 30 days.`;
              set((s) => ({
                customers: s.customers.map((c) => (c.id === userId ? { ...c, suspended: true, suspendedReason: reason } : c)),
                artisans: s.artisans.map((x) => (x.id === userId ? { ...x, suspended: true, suspendedReason: reason, online: false } : x)),
              }));
              for (const adm of adminIds()) notify(adm, 'Account auto-suspended', `${nameOf(userId)} — ${strikes} off-app attempts`, undefined, 'safety');
            }
            set((s) => ({ violations: [{ id: uid('vio'), userId, role: party, jobId, types: res.violations, excerpt: res.redacted, at: nowIso(), reviewed: false }, ...s.violations] }));
            if (party === 'artisan') patchArtisan(userId, (a) => ({ stats: { ...a.stats, ruleViolations: a.stats.ruleViolations + 1, lastViolationAt: nowIso() } }));
            return res;
          }
          if (isOffline()) {
            // Already checked by the content guard; queued and sent automatically when the network is back.
            set((s) => ({ outbox: [...s.outbox, { id: uid('msg'), jobId, from: party, text: text.trim(), at: nowIso() }] }));
            return res;
          }
          set((s) => ({ messages: [...s.messages, { id: uid('msg'), jobId, from: party, kind: 'text', text: text.trim(), at: nowIso() }] }));
          if (party === 'artisan') engaged(jobId, 'artisan replied in chat');
          messageNotice(j, party, text.trim());
          if (party === 'artisan') {
            const asked = Math.max(0, ...amountsIn(text));
            if (asked) checkPrice(j, asked);
          }
          return res;
        },

        proposePrice: (jobId, amount, note) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          if (j.status !== 'requested') return fail('The price can only be negotiated before it is locked.');
          const lockedP = chatLocked(j, party);
          if (lockedP) return fail(lockedP);
          if (note) {
            const m = moderateMessage(note);
            if (!m.allowed) return fail(m.warning!);
          }
          try {
            const offerId = uid('off');
            const pool = Pool.propose(j.pricePool, party, amount, offerId, nowIso(), note?.trim() || undefined);
            const counter = j.pricePool.offers.some((o) => o.status === 'pending');
            patchJob(jobId, () => ({ pricePool: pool }));
            set((s) => ({ messages: [...s.messages, { id: uid('msg'), jobId, from: party, kind: 'price', text: `${counter ? 'Counter-offer' : 'Proposed'} ${naira(amount)}`, at: nowIso(), offerId }] }));
            notify(party === 'customer' ? j.artisanId : j.customerId, counter ? 'Counter-offer received' : 'New price offer', `${naira(amount)} for “${j.title}”.`, `/chat/${jobId}`);
            if (party === 'artisan') {
              engaged(jobId, 'artisan sent a price');
              checkPrice(j, amount);
            }
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },

        acceptPrice: (jobId) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          // Agreeing a price is a transaction: before the ID check, a professional gets one.
          const pro = artisanById(j.artisanId);
          const cust = get().customers.find((x) => x.id === j.customerId);
          if (j.status === 'requested') {
            if (pro && !canWork(pro, get().jobs)) {
              const g = proGateOf(pro, get().jobs);
              return fail(party === 'artisan' ? PRO_LOCKED(g.todo) : PRO_NOT_TAKING);
            }
            if (cust && customerNeedsFaceCheck(cust)) return fail(party === 'customer' ? CUSTOMER_FACE_CHECK : 'The customer needs to do their face check before this price can be agreed.');
          }
          try {
            const pool = Pool.accept(j.pricePool, party, nowIso());
            const amount = pool.locked!.amount;
            const size = Esc.classifyJobSize(amount, j.window.start, j.window.end, category(j.categoryId).defaultSize);
            patchJob(jobId, (x) => ({ pricePool: pool, status: 'price_agreed', size, timeline: timeline(x, `Price locked at ${naira(amount)}`, party) }));
            sys(jobId, `Price locked at ${naira(amount)}. This is now permanent for this job. Next: the customer pays into Sleek Protect Pay.`);
            const bf = bookingFeeOf(j);
            if (bf && feeReleasable(bf, 'price_agreed')) releaseFee(jobId, bf.id, 'price agreed');
            notify(party === 'customer' ? j.artisanId : j.customerId, 'Price agreed', `${naira(amount)} locked for “${j.title}”.`, `/job/${jobId}`);
            starterNudges(j.artisanId);
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },

        withdrawOffer: (jobId) => {
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          try {
            patchJob(jobId, () => ({ pricePool: Pool.withdraw(j.pricePool, party) }));
            sys(jobId, `${party === 'customer' ? 'Customer' : 'Artisan'} withdrew their offer.`);
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },

        declineJob: (jobId, reason) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can decline.');
          if (j.status !== 'requested' && j.status !== 'price_agreed') return fail('This job can no longer be declined. Use cancel instead.');
          patchJob(jobId, (x) => ({ status: 'declined', timeline: timeline(x, `Artisan declined: ${reason}`, 'artisan') }));
          const heldAny = (j.fees ?? []).some((f) => f.status === 'held');
          settleFeesOnClose(jobId, 'artisan declined', 'artisan');
          sys(jobId, heldAny ? 'The artisan declined this request. Your fee is being refunded.' : 'The artisan declined this request. No payment was taken.');
          notify(j.customerId, 'Request declined', `“${j.title}” was declined. Try another available artisan.`, `/job/${jobId}`);
          return ok(undefined);
        },

        fundEscrow: (jobId, method, parts = 1) => single(`pay:${jobId}`, async () => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can pay into Sleek Protect Pay.');
          if (!Esc.canFund(j)) return fail('Agree a price in the Price Pool first.');
          if (isPlaceholderAddress(j.address)) return fail('Add your street address first, so the artisan knows where to come.');
          const a = artisanById(j.artisanId)!;
          // Re-check capacity at payment time — another customer may have booked the slot.
          let workerId = j.workerId;
          if (a.accountType !== 'individual' && a.workers.length) {
            const free = freeWorkersFor(get().jobs.filter((x) => x.id !== j.id), a, j.categoryId, j.window, j.days);
            if (workerId && !free.includes(workerId)) workerId = undefined;
            workerId = workerId ?? free[0];
            if (!workerId) return fail('This team has no free verified worker for that time any more. Pick another time.');
          } else if (!workerFreeFor(get().jobs.filter((x) => x.id !== j.id), a, a.id, j.window, j.days)) {
            return fail('The artisan was just booked for an overlapping time. Please choose another time.');
          }
          if (isOffline()) return fail(OFFLINE);
          if (isSuspended(me().userId)) return fail(SUSPENDED);
          const total = amountToFund(j);
          if (total <= 0) return fail('There’s nothing left to pay for this job.');
          if (!planOptions(j).includes(parts)) return fail('Choose to pay in full, or in 2 or 3 parts.');
          if (parts > 1 && mustPayInFull(get().jobs.filter((x) => x.customerId === j.customerId && noShowCounts(x)).map((x) => x.noShow!.at), Date.now())) return fail('After 3 missed visits in 90 days, pay the full price into Sleek Protect Pay for the next 60 days.');
          const plan = parts > 1 ? makePlan(total, parts as 2 | 3, () => uid('part'), nowIso()) : undefined;
          const charge = plan ? plan.parts[0].amount : total;
          const res = await payments.fundEscrow({ jobId, amount: charge, method });
          logProvider('payments', 'charge', `${providerInfo('payments').name}: ${method} charge of ${naira(charge)} into Sleek Protect Pay ${res.ok ? 'succeeded' : 'failed'}`, res.ok);
          if (!res.ok) return fail(res.error ?? 'Payment failed. You have not been charged.');
          const fresh = job(jobId)!;
          const at = nowIso();
          const escrow = Esc.fundEscrow(fresh, res.reference!, at, charge);
          const payPlan = plan ? { ...plan, parts: plan.parts.map((p, i) => (i === 0 ? { ...p, status: 'held' as const, paidAt: at, reference: res.reference } : p)) } : undefined;
          const what = plan ? `Part 1 of ${parts} (${naira(charge)})` : naira(escrow.amount);
          patchJob(jobId, (x) => ({ escrow, payPlan, status: 'funded', workerId, timeline: timeline(x, `${what} paid into Sleek Protect Pay`, 'customer') }));
          sys(jobId, plan ? `Part 1 of ${parts} paid: ${naira(charge)} is protected in Sleek Protect Pay. The job address and both phone numbers are now unlocked. The next part is paid when this stage is done.` : `Paid into Sleek Protect Pay: ${naira(escrow.amount)} is protected. The job address and both phone numbers are now unlocked on the job page.`);
          notify(j.customerId, plan ? `Part 1 of ${parts} paid` : 'Payment protected', plan ? `${naira(charge)} for “${j.title}” is protected in Sleek Protect Pay. You pay the next part when this stage is done.` : `${naira(charge)} for “${j.title}” is protected in Sleek Protect Pay until you approve the work.`, `/job/${jobId}`, 'escrow');
          sendDoorCode(jobId);
          notify(a.id, 'Paid into Sleek Protect Pay — job confirmed', plan ? `Part 1 of ${parts} (${naira(charge)}) is protected for “${j.title}”. Ask for the next part when this stage is done.` : `${naira(escrow.amount)} is protected for “${j.title}”. Address unlocked.`, `/job/${jobId}`);
          return ok(res.reference!);
        }),

        setJobDays: (jobId, days) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can set the working days.');
          if (j.status !== 'requested' && j.status !== 'price_agreed') return fail('Set the days before the customer pays.');
          const bad = validDays(days);
          if (bad) return fail(bad);
          const a = artisanById(j.artisanId)!;
          const win = windowForDays(firstDay(j.window, jobDays(j)), days);
          const others = get().jobs.filter((x) => x.id !== jobId);
          const free = a.accountType !== 'individual' && a.workers.length ? freeWorkersFor(others, a, j.categoryId, win, days).length > 0 : workerFreeFor(others, a, a.id, win, days);
          if (!free) return fail(`You have another booking within those ${days} days. Move the start or take fewer days.`);
          const size = j.pricePool.locked ? Esc.classifyJobSize(j.pricePool.locked.amount, win.start, win.end, category(j.categoryId).defaultSize) : j.size;
          patchJob(jobId, (x) => ({ days: days > 1 ? days : undefined, window: win, size, timeline: timeline(x, days > 1 ? `Artisan set the job to ${days} working days` : 'Artisan set the job to one day', 'artisan') }));
          sys(jobId, days > 1 ? `This job takes ${days} working days. They’re blocked on the artisan’s calendar, and you’ll get an update each day.` : 'This job is done in one day.');
          notify(j.customerId, days > 1 ? `${days} working days` : 'One working day', days > 1 ? `“${j.title}” takes ${days} days. You can pay in full or bit by bit, in 2 or 3 parts.` : `“${j.title}” is done in one day. You can still pay in parts if you like.`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },

        postDayUpdate: (jobId, note, photo) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can post updates.');
          const can = canPostUpdate(j, Date.now());
          if (!can.ok) return fail(can.reason!);
          if (note.trim().length < 3) return fail('Say what you did today.');
          const m = moderateMessage(note);
          if (!m.allowed) return fail(m.warning!);
          const d = dayOf(j, Date.now());
          const u: DayUpdate = { id: uid('day'), day: d, at: nowIso(), note: note.trim(), photo };
          patchJob(jobId, (x) => ({ dayUpdates: [...(x.dayUpdates ?? []), u], timeline: timeline(x, `Day ${d} update posted`, 'artisan') }));
          set((st) => ({ messages: [...st.messages, photo ? { id: uid('msg'), jobId, from: 'artisan', kind: 'media', text: `Day ${d} of ${jobDays(j)}: ${u.note}`, at: u.at, media: photo } : { id: uid('msg'), jobId, from: 'artisan', kind: 'text', text: `Day ${d} of ${jobDays(j)}: ${u.note}`, at: u.at }] }));
          notify(j.customerId, `Day ${d} update`, `${u.note.slice(0, 80)}`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },

        askNextPart: (jobId, note) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can ask for the next part.');
          if (!canAskNextPart(j)) return fail('Finish this stage of the work first.');
          if (note) {
            const m = moderateMessage(note);
            if (!m.allowed) return fail(m.warning!);
          }
          const h = heldPart(j)!;
          const next = nextDuePart(j)!;
          const count = j.payPlan!.parts.length;
          patchJob(jobId, (x) => ({ payPlan: { ...x.payPlan!, parts: x.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, askedAt: nowIso(), askNote: note?.trim() || undefined } : p)) }, timeline: timeline(x, `Stage ${h.n} done. Artisan asked for part ${next.n}`, 'artisan') }));
          sys(jobId, `Stage ${h.n} of ${count} is done. Check the work, then pay part ${next.n} (${naira(next.amount)}) to keep going. Work pauses until it’s paid.`);
          notify(j.customerId, `Stage ${h.n} done`, `Approve it and pay part ${next.n} (${naira(next.amount)}) to keep “${j.title}” going.`, `/job/${jobId}`, 'payments');
          return ok(undefined);
        },

        payNextPart: (jobId, method) => single(`pay:${jobId}`, async () => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can pay.');
          if (!canPayNextPart(j)) return fail('There’s no part to pay right now.');
          if (isOffline()) return fail(OFFLINE);
          const h = heldPart(j)!;
          const next = nextDuePart(j)!;
          const count = j.payPlan!.parts.length;
          const res = await payments.fundEscrow({ jobId, amount: next.amount, method });
          logProvider('payments', 'charge', `${providerInfo('payments').name}: ${method} charge of ${naira(next.amount)} (part ${next.n} of ${count}) ${res.ok ? 'succeeded' : 'failed'}`, res.ok);
          if (!res.ok) return fail(res.error ?? 'Payment failed. You have not been charged.');
          const a = artisanById(j.artisanId)!;
          const { commission, payout } = Esc.commissionFor(h.amount, isTrusted(a, Date.now()), rate());
          const at = nowIso();
          patchJob(jobId, (x) => ({
            escrow: { ...x.escrow, state: 'held', amount: next.amount, paymentRef: res.reference, fundedAt: at },
            payPlan: { ...x.payPlan!, parts: x.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, status: 'released' as const, releasedAt: at, toArtisan: payout, commission } : p.id === next.id ? { ...p, status: 'held' as const, paidAt: at, reference: res.reference } : p)) },
            timeline: timeline({ ...x, timeline: timeline(x, `Stage ${h.n} approved: part ${h.n} released to the artisan`, 'customer') }, `Part ${next.n} of ${count} (${naira(next.amount)}) paid into Sleek Protect Pay`, 'customer'),
          }));
          set((st) => ({ ledger: [{ id: uid('led'), artisanId: a.id, jobId, type: 'escrow_release', amount: payout, at, note: `Part ${h.n} of ${count}: ${j.title}` }, ...st.ledger] }));
          sys(jobId, `Stage ${h.n} approved and part ${h.n} released to the artisan. Part ${next.n} of ${count} (${naira(next.amount)}) is protected in Sleek Protect Pay. Work can continue.`);
          notify(j.customerId, `Part ${next.n} paid`, `${naira(next.amount)} for “${j.title}” is protected. Stage ${h.n} is paid to the artisan and work carries on.`, `/job/${jobId}`, 'escrow');
          notify(a.id, `Part ${h.n} released`, `${naira(payout)} for “${j.title}” is in your earnings. Part ${next.n} is protected: carry on.`, '/earnings', 'payments');
          return ok(undefined);
        }),

        assignWorker: (jobId, workerId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the account owner can assign workers.');
          const a = artisanById(j.artisanId)!;
          if (!workerSkillApproved(a, workerId, j.categoryId)) return fail('This worker is not verified for this skill.');
          const others = get().jobs.filter((x) => x.id !== jobId);
          if (!workerFreeFor(others, a, workerId, j.window, j.days)) return fail('This worker already has a job at an overlapping time.');
          const w = a.workers.find((x) => x.id === workerId);
          patchJob(jobId, (x) => ({ workerId, timeline: timeline(x, `Assigned to ${w?.name ?? 'worker'}`, 'artisan') }));
          if (w) notify(j.customerId, `${w.name.split(' ')[0]} is coming`, `${a.businessName ?? a.name} assigned ${w.name}, a verified worker, to “${j.title}”.`, `/job/${jobId}`, 'job_progress');
          sys(jobId, `${w?.name ?? 'A verified worker'} from ${a.businessName ?? a.name} has been assigned to this job.`);
          return ok(undefined);
        },

        startJob: (jobId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can start the job.');
          if (!Esc.canStart(j, Date.now())) return fail('You can start from 1 hour before the agreed time, once Sleek Protect Pay is funded.');
          if (!arrivalCleared(j)) return fail(j.arrival?.lockedAt ? 'Sleek support is checking this arrival. Wait for their call before you start.' : 'Check in at the door first: your selfie, then the customer’s door code.');
          patchJob(jobId, (x) => ({ status: 'in_progress', startedAt: nowIso(), enRouteAt: x.enRouteAt, live: undefined, timeline: timeline(x, 'Artisan started work', 'artisan') }));
          sys(jobId, 'The artisan has started work.');
          notify(j.customerId, 'Work started', `Your artisan has started “${j.title}”.`, `/job/${jobId}`);
          return ok(undefined);
        },

        setMeetPlan: (jobId, meet, contact) => {
          const j = job(jobId);
          if (!j || me().userId !== j.customerId) return fail('Only the customer can choose who meets the artisan.');
          if (!['requested', 'price_agreed', 'funded'].includes(j.status) || j.arrival?.arrivedAt) return fail('The artisan has already arrived. Call Sleek support from the job page to change this.');
          if (meet === 'someone') {
            const bad = validContact(contact);
            if (bad) return fail(bad);
          }
          const prev = j.arrival;
          const sameContact = meet === 'someone' && prev?.meet === 'someone' && prev.contact?.phone.replace(/\D/g, '') === contact!.phone.replace(/\D/g, '');
          const arrival = { ...(prev ?? newArrival(meet)), meet, contact: meet === 'someone' ? { name: contact!.name.trim(), phone: contact!.phone.trim(), familyMemberId: contact!.familyMemberId } : undefined, codeSentAt: sameContact ? prev?.codeSentAt : undefined };
          patchJob(jobId, (x) => ({ arrival, timeline: prev?.meet === meet && (meet !== 'someone' || sameContact) ? x.timeline : timeline(x, meet === 'me' ? 'Customer will meet the artisan' : meet === 'someone' ? `${arrival.contact!.name} will meet the artisan` : 'Nobody at the address: customer will let the artisan start from their phone', 'customer') }));
          if (j.status === 'funded') {
            sendDoorCode(jobId);
            if (prev?.meet !== meet || !sameContact) sys(jobId, meet === 'me' ? 'The customer will meet you at the door.' : meet === 'someone' ? `${arrival.contact!.name} will meet you at the door.` : 'Nobody will be at the address. When you check in, the customer lets you start from their phone.');
          }
          return ok(undefined);
        },

        resendDoorCode: (jobId) => {
          const j = job(jobId);
          if (!j || me().userId !== j.customerId) return fail('Only the customer can send the door code.');
          if (j.status !== 'funded' || !j.arrival || j.arrival.clearedAt) return fail('There’s no door code to send right now.');
          if (j.arrival.meet !== 'someone') return fail('The code is on your job page. Give it to the artisan once you’ve checked their face.');
          sendDoorCode(jobId, true);
          return ok(undefined);
        },

        arriveAtJob: (jobId, pos) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can check in.');
          const stage = arrivalStage(j, Date.now());
          if (stage === 'not_due') return fail(j.status === 'funded' ? 'You can check in from 1 hour before the agreed time.' : 'This job isn’t waiting for you to arrive.');
          if (stage !== 'arrive') return ok(undefined);
          const p = pos;
          if (!p) return fail('Turn on location so Sleek can confirm you’re at the address.');
          if (p.mocked) return fail('Turn off any app that changes your location, then check in again.');
          if (!validPosition(p)) return fail('Sleek couldn’t read your location. Step outside and try again.');
          const d = checkDistance(j.address, p);
          if (!d.ok) return fail(`You’re ${d.km} km from the job address. Tap “I’ve arrived” when you’re at the door.`);
          const at = nowIso();
          const arrival = { ...(j.arrival ?? newArrival('me')), arrivedAt: at, location: { lat: p.lat, lng: p.lng, distanceKm: d.km, at } };
          patchJob(jobId, (x) => ({ arrival, live: undefined, timeline: timeline(x, `Artisan checked in at the address${d.km != null ? ` (${Math.round(d.km * 1000)} m away)` : ''}`, 'artisan') }));
          const who = arrivalName(j);
          notify(j.customerId, `${who} is at the door`, arrival.meet === 'remote' ? `Sleek is checking their face now. You’ll be asked to let them start.` : `Check their face matches the photo in the app, then give them your door code.`, `/job/${jobId}`, 'job_progress');
          if (arrival.meet === 'someone' && arrival.contact) logProvider('sms', 'arrival', `${providerInfo('sms').name}: “${who} from Sleek is at the door. Check the photo in the link, then give the code.” sent to ${maskPhone(arrival.contact.phone)}`);
          return ok(undefined);
        },

        arrivalSelfie: (jobId, uri) => single(`selfie:${jobId}`, async () => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can do this.');
          if (arrivalStage(j, Date.now()) !== 'selfie') return fail(j.arrival?.lockedAt ? 'Sleek support is checking this arrival.' : 'Check in at the address first.');
          const a = artisanById(j.artisanId)!;
          const w = j.workerId ? a.workers.find((x) => x.id === j.workerId) : undefined;
          const idv = w?.identity ?? a.identity;
          // Matched to the verified ID, or (before the ID check) to the live face check.
          if (idv.liveness !== 'passed') return fail('Do your live face check first. Open Verification.');
          const m = await identityProvider.faceMatch({ selfieRef: uri, referenceRef: idv.faceMatch === 'passed' ? idv.ninHash ?? 'verified_id' : idv.selfieRef ?? 'face_check' });
          logProvider('identity', 'face_match', `${providerInfo('identity').name}: arrival selfie matched to ${w ? `${w.name}’s` : 'the artisan’s'} ${idv.faceMatch === 'passed' ? 'verified ID' : 'live face check'}, ${Math.round(m.score * 100)}%`);
          const fresh = job(jobId)!;
          const prevTries = fresh.arrival?.selfie?.tries ?? 0;
          const passed = m.score >= ARRIVAL_FACE_MIN;
          const tries = prevTries + 1;
          const selfie = { uri, score: m.score, passed, at: nowIso(), workerId: w?.id, tries };
          patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, selfie }, timeline: timeline(x, passed ? `Arrival selfie matched the verified ID (${Math.round(m.score * 100)}%)` : `Arrival selfie didn’t match the verified ID (${Math.round(m.score * 100)}%)`, 'artisan') }));
          if (passed) {
            const after = job(jobId)!;
            if (after.arrival!.meet === 'remote') notify(j.customerId, `Let ${arrivalName(j)} start?`, `Their face matches their verified ID (${Math.round(m.score * 100)}%) and they’re at your address. Open the job to let them start.`, `/job/${jobId}`, 'job_progress');
          } else if (tries >= FACE_TRIES) {
            lockArrival(jobId, 'face', `Arrival selfie didn’t match the verified ID twice (${Math.round(m.score * 100)}%).`);
          }
          return ok({ passed, score: m.score });
        }),

        enterDoorCode: (jobId, code) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can enter the code.');
          const stage = arrivalStage(j, Date.now());
          if (stage === 'locked') return fail('Sleek support has been alerted. Don’t start work: they’ll call you shortly.');
          if (stage !== 'code') return fail(stage === 'waiting_customer' ? 'The customer lets you start from their phone.' : 'Take your selfie first.');
          const clean = code.replace(/\D/g, '');
          if (clean.length !== 4) return fail('The door code has 4 digits.');
          const a0 = j.arrival!;
          if (clean === a0.code) {
            clearArrival(jobId, 'code');
            return ok({ triesLeft: codeTriesLeft(a0) });
          }
          const wrong = a0.wrongCodes + 1;
          patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, wrongCodes: wrong }, timeline: timeline(x, `Wrong door code entered (${wrong} of ${DOOR_CODE_TRIES})`, 'artisan') }));
          if (wrong >= DOOR_CODE_TRIES) {
            lockArrival(jobId, 'codes', `${DOOR_CODE_TRIES} wrong door codes entered at the address.`);
            return fail('That’s 4 wrong codes. Sleek support has been alerted and will call you and the customer now. Don’t start work.');
          }
          const left = DOOR_CODE_TRIES - wrong;
          return fail(`That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left. Ask the person at the door to read it from their app or SMS.`);
        },

        confirmArrival: (jobId, itsThem) => {
          const j = job(jobId);
          if (!j || me().userId !== j.customerId) return fail('Only the customer can do this.');
          const a0 = j.arrival;
          if (!a0?.arrivedAt || a0.clearedAt) return fail('Nobody is waiting at the door.');
          if (a0.lockedAt) return fail('Sleek support is already on it and will call you.');
          if (!itsThem) {
            lockArrival(jobId, 'not_them', 'The customer said the person at the door is not the artisan in the app.');
            return ok(undefined);
          }
          if (!a0.selfie?.passed) return fail('Wait for their selfie check to finish.');
          clearArrival(jobId, 'customer');
          return ok(undefined);
        },

        reportNobodyHere: (jobId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can do this.');
          const stage = arrivalStage(j, Date.now());
          if (stage !== 'code' && stage !== 'waiting_customer') return fail('Check in and take your selfie first, so Sleek has proof you were here.');
          if (j.arrival!.nobodyAt) return ok(undefined);
          const at = nowIso();
          const until = time(new Date(noShowReadyAt({ window: j.window, arrival: { ...j.arrival!, nobodyAt: at } })!).toISOString());
          patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, nobodyAt: at }, timeline: timeline(x, 'Artisan reported nobody at the door; 30-minute wait started', 'artisan') }));
          const who = arrivalName(j);
          sys(jobId, `${who} is at the door and nobody has answered. They’ll wait until ${until}. If nobody comes, it counts as a no-show: the booking fee goes to them, plus 10% of the job price for the trip.`);
          notify(j.customerId, `${who} is waiting at your door`, `Nobody has answered. They’ll wait until ${until}. After that it counts as a no-show and the booking fee goes to them.`, `/job/${jobId}`, 'job_progress');
          const c0 = j.arrival!.contact;
          if (j.arrival!.meet === 'someone' && c0) logProvider('sms', 'arrival', `${providerInfo('sms').name}: “${who} from Sleek is waiting at the door until ${until}.” sent to ${maskPhone(c0.phone)}`);
          return ok(undefined);
        },

        closeNoShow: (jobId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can do this.');
          if (!canCloseNoShow(j, Date.now())) {
            const at = noShowReadyAt(j);
            return fail(at ? `Wait until ${time(new Date(at).toISOString())}: 30 minutes after you reported nobody at the door (counted from the booked time if you came early).` : 'Tell Sleek nobody is at the door first.');
          }
          const price = j.pricePool.locked?.amount ?? 0;
          const held = j.escrow.state === 'held' ? j.escrow.amount : 0;
          // Every fee goes to the artisan in full, held with the trip payment for the appeal window.
          const heldFeeIds = (j.fees ?? []).filter((f) => f.status === 'held').map((f) => f.id);
          for (const id of heldFeeIds) releaseFee(jobId, id, 'customer no-show', true);
          const feesNow = (job(jobId)!.fees ?? []).filter((f) => f.status === 'released');
          const heldFeeNet = feesNow.filter((f) => heldFeeIds.includes(f.id)).reduce((t, f) => t + (f.toArtisan ?? 0), 0);
          const feeGross = feesNow.reduce((t, f) => t + f.amount, 0);
          const feeNet = feesNow.reduce((t, f) => t + (f.toArtisan ?? 0), 0);
          const sp = noShowSplit(price, held, feeGross);
          const trip = splitNaira('cancellation_fee', sp.trip, rate());
          const at = nowIso();
          const who = arrivalName(j);
          patchJob(jobId, (x) => ({
            status: 'cancelled',
            live: undefined,
            escrow: x.escrow.state === 'held' ? { ...x.escrow, state: sp.trip > 0 ? 'partially_refunded' : 'refunded', refundedToCustomer: sp.refund, releasedToArtisan: trip.toArtisan, commission: trip.commission, releasedAt: at } : x.escrow,
            payPlan: x.payPlan ? { ...x.payPlan, parts: x.payPlan.parts.map((pp) => (pp.status === 'held' ? { ...pp, status: 'refunded' as const } : pp)) } : undefined,
            cancellation: { by: 'customer', reason: 'Nobody at the door: customer no-show', at, refundAmount: sp.refund, artisanCompensation: sp.trip },
            noShow: { at, waitedFrom: x.arrival!.nobodyAt!, feeToArtisan: feeGross, tripToArtisan: sp.trip, artisanNet: feeNet + trip.toArtisan, refunded: sp.refund, payout: { amount: heldFeeNet + trip.toArtisan, status: 'held', releaseAt: noShowReleaseAt(at), feeIds: heldFeeIds } },
            timeline: timeline(x, `Closed as a customer no-show after a ${NO_SHOW_WAIT_MIN}-minute wait`, 'artisan'),
          }));
          if (sp.refund > 0) logProvider('payments', 'refund', `${providerInfo('payments').name}: ${naira(sp.refund)} refunded to the customer (no-show)`);
          sys(jobId, `Nobody came to the door, so this is a customer no-show. ${feeGross ? `The ${naira(feeGross)} fee goes to ${who}` : `Nothing was paid in fees`}${sp.trip ? `, plus ${naira(sp.trip)} for the trip` : ''}.${sp.refund ? ` ${naira(sp.refund)} is refunded to the customer.` : ''} It stays in Sleek Protect Pay for ${NO_SHOW_HOLD_DAYS} days, while the customer can appeal, then it’s paid to ${who}.`);
          notify(j.customerId, 'Marked as a no-show', `${who} waited ${NO_SHOW_WAIT_MIN} minutes at your door.${sp.refund ? ` ${naira(sp.refund)} is on its way back to you.` : ''} Think this is wrong? Appeal within ${NO_SHOW_APPEAL_DAYS} days.`, `/no-show/${jobId}`, 'payments');
          notify(j.artisanId, 'No-show closed', `${naira(heldFeeNet + trip.toArtisan)} for “${j.title}” is protected in Sleek Protect Pay and comes to your earnings on ${day(noShowReleaseAt(at))}, once the customer’s ${NO_SHOW_APPEAL_DAYS} days to appeal are over.`, '/earnings', 'payments');
          return ok(undefined);
        },

        appealNoShow: (jobId, text, evidence) => {
          const j = job(jobId);
          if (!j || me().userId !== j.customerId) return fail('Only the customer can appeal.');
          if (!j.noShow) return fail('This job wasn’t closed as a no-show.');
          if (j.noShow.appeal) return fail('You’ve already appealed. Sleek will tell you the decision.');
          if (!canAppealNoShow(j, Date.now())) return fail(`Appeals close ${NO_SHOW_APPEAL_DAYS} days after the no-show.`);
          if (text.trim().length < 15) return fail('Tell Sleek what happened, in a sentence or two.');
          const m = moderateMessage(text);
          if (!m.allowed) return fail(m.warning!);
          patchJob(jobId, (x) => ({ noShow: { ...x.noShow!, appeal: { text: text.trim(), evidence, at: nowIso(), status: 'open' } }, timeline: timeline(x, 'Customer appealed the no-show', 'customer') }));
          for (const id of adminIds()) notify(id, 'No-show appeal', `${nameOf(j.customerId)} · “${j.title}”`, undefined, 'job_progress');
          notify(j.artisanId, 'The customer appealed the no-show', `Sleek will check your check-in, selfie, the chat and the job’s timeline, and tell you the decision.`, `/job/${jobId}`, 'job_progress');
          return ok(undefined);
        },

        logCapture: (purpose, uri, jobId) => {
          const m: CapturedMedia = { id: uid('med'), uri, purpose, capturedAt: nowIso(), loggedBy: me().userId ?? 'anon' };
          logProvider('vision', 'scan', `${providerInfo('vision').name}: photo scanned for phone numbers and contact details, none found`);
          logProvider('storage', 'upload', `${providerInfo('storage').name}: ${purpose.replace(/_/g, ' ')} photo stored privately`);
          set((s) => ({ uploadLog: [{ ...m, ...(jobId ? { purpose } : {}) }, ...s.uploadLog] }));
          return m;
        },

        addIssuePhoto: (jobId, media) => {
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          if (media.purpose !== 'issue_photo' && media.purpose !== 'site_before') return fail('That upload type is not allowed here.');
          patchJob(jobId, (x) => ({ issuePhotos: [...x.issuePhotos, media] }));
          set((s) => ({
            messages: [...s.messages, { id: uid('msg'), jobId, from: party, kind: 'media', text: media.purpose === 'issue_photo' ? 'Photo of the issue' : 'Site photo before work', at: nowIso(), media }],
          }));
          return ok(undefined);
        },

        submitProof: (jobId, photos, note) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can upload proof of work.');
          if (!Esc.canSubmitProof(j)) return fail('Start the job before uploading proof of work.');
          if (photos.length < 1) return fail('Add at least one photo of the finished work.');
          const m = moderateMessage(note);
          if (!m.allowed) return fail(m.warning!);
          const submittedAt = nowIso();
          const autoReleaseAt = Esc.autoReleaseAt(submittedAt, j.size);
          patchJob(jobId, (x) => ({ status: 'proof_submitted', proof: { photos, note: note.trim(), submittedAt, autoReleaseAt }, timeline: timeline(x, 'Proof of work uploaded', 'artisan') }));
          sys(jobId, `Proof of work uploaded. The customer has ${Esc.AUTO_RELEASE_HOURS[j.size]} hours to approve or dispute, after which payment is released automatically.`);
          notify(j.customerId, 'Please review the work', `Proof of work for “${j.title}” is ready. Approve or raise a dispute within ${Esc.AUTO_RELEASE_HOURS[j.size]}h.`, `/proof/${jobId}`);
          return ok(undefined);
        },

        approveJob: (jobId) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can approve.');
          if (!Esc.canApprove(j)) return fail('There is nothing to approve yet.');
          releaseToArtisan(j, 'customer_approved');
          return ok(undefined);
        },

        saveAddress: (index, address) => {
          const me0 = get().customers.find((c) => c.id === me().userId);
          if (!me0 || me().role !== 'customer') return fail('Only customers have saved addresses.');
          const list = me0.addresses;
          if (index == null && list.length >= MAX_ADDRESSES) return fail(`You can save up to ${MAX_ADDRESSES} addresses.`);
          if (index != null && !list[index]) return fail('Address not found.');
          const a: Address = { ...address, label: address.label.trim(), line1: address.line1.trim(), landmark: address.landmark?.trim() || undefined };
          const err = addressProblem(a, list.filter((_, i) => i !== index));
          if (err) return fail(err);
          const old = index != null ? list[index] : undefined;
          // A changed street or area needs a new pin; the old one would be in the wrong place.
          const moved = old && (old.line1 !== a.line1 || old.area !== a.area || old.city !== a.city);
          const kept: Address = old && !moved && a.lat == null ? { ...a, lat: old.lat, lng: old.lng } : a;
          if (kept.lat != null && kept.lng != null) {
            const pe = pinProblem(kept, { lat: kept.lat, lng: kept.lng });
            if (pe) return fail(pe);
          }
          const next = index == null ? [...list, kept] : list.map((x, i) => (i === index ? kept : x));
          set((s) => ({ customers: s.customers.map((c) => (c.id === me0.id ? { ...c, addresses: next } : c)) }));
          // Requests not paid yet follow the edit; paid jobs keep the address the artisan was given.
          if (old) for (const j of get().jobs) if (j.customerId === me0.id && addressFollowsSaved(j) && sameAddress(j.address, old)) patchJob(j.id, () => ({ address: kept }));
          return ok(index ?? next.length - 1);
        },
        removeAddress: (index) => {
          const me0 = get().customers.find((c) => c.id === me().userId);
          if (!me0 || !me0.addresses[index]) return fail('Address not found.');
          if (me0.addresses.length <= 1) return fail('Keep at least one address. Edit this one instead.');
          set((s) => ({ customers: s.customers.map((c) => (c.id === me0.id ? { ...c, addresses: c.addresses.filter((_, i) => i !== index) } : c)) }));
          return ok(undefined);
        },
        pinAddress: (index, point) => {
          const me0 = get().customers.find((c) => c.id === me().userId);
          const a = me0?.addresses[index];
          if (!me0 || !a) return fail('Address not found.');
          if (point) {
            const pe = pinProblem(a, point);
            if (pe) return fail(pe);
          }
          const pinned: Address = { ...a, lat: point ? Math.round(point.lat * 1e6) / 1e6 : undefined, lng: point ? Math.round(point.lng * 1e6) / 1e6 : undefined };
          set((s) => ({ customers: s.customers.map((c) => (c.id === me0.id ? { ...c, addresses: c.addresses.map((x, i) => (i === index ? pinned : x)) } : c)) }));
          for (const j of get().jobs) if (j.customerId === me0.id && addressFollowsSaved(j) && sameAddress(j.address, a)) patchJob(j.id, () => ({ address: pinned }));
          return ok(undefined);
        },
        runningLate: (jobId, minutes) => {
          const j = job(jobId);
          if (!j || me().userId !== j.customerId) return fail('Only the customer can do this.');
          const err = runningLateProblem(j, minutes, Date.now());
          if (err) return fail(err);
          patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, late: { minutes, at: nowIso() }, noShowReadyNotified: false }, timeline: timeline(x, `Customer is running late: ${minutes} more minutes`, 'customer') }));
          sys(jobId, `The customer is running late and asked for ${minutes} more minutes. The wait at the door is ${minutes} minutes longer.`);
          notify(j.artisanId, 'Customer running late', `${minutes} more minutes for “${j.title}”. They’re on the way.`, `/arrive/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        setJobAddress: (jobId, addressIndex) => {
          const j = job(jobId);
          const s0 = me();
          if (!j || s0.userId !== j.customerId) return fail('Only the customer can change the address.');
          if (Esc.isLocationDisclosed(j) || !['requested', 'price_agreed'].includes(j.status)) return fail('The address can’t be changed once the job is paid. Talk to the artisan in the chat.');
          const a = get().customers.find((c) => c.id === j.customerId)?.addresses[addressIndex];
          if (!a) return fail('Address not found.');
          patchJob(jobId, (x) => ({ address: a, timeline: timeline(x, `Address changed to ${a.label}`, 'customer') }));
          sys(jobId, `The customer changed the job address to their ${a.label.toLowerCase()} address. You’ll see it once the payment is protected.`);
          return ok(undefined);
        },
        cancelJob: (jobId, reason) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          try {
            const heldFee = (j.fees ?? []).find((f) => f.status === 'held');
            const q = Esc.quoteCancellation(j, party, Date.now());
            const { escrow, record } = Esc.applyCancellation(j, party, reason, Date.now(), rate());
            settleFeesOnClose(jobId, `cancelled by the ${party}`, party);
            const feeSplitNow = heldFee ? feeOnClose(heldFee, party) : null;
            const feeText = !feeSplitNow ? '' : feeSplitNow.kept > 0 ? ` ${naira(feeSplitNow.refund)} of the ${FEE_LABEL[heldFee!.type].toLowerCase()} is refunded; ${naira(feeSplitNow.kept)} goes to the artisan for the time they set aside.` : ` The ${FEE_LABEL[heldFee!.type].toLowerCase()} (${naira(feeSplitNow.refund)}) is refunded in full.`;
            patchJob(jobId, (x) => ({ status: 'cancelled', live: undefined, escrow, cancellation: record, payPlan: x.payPlan ? { ...x.payPlan, parts: x.payPlan.parts.map((p) => (p.status === 'held' ? { ...p, status: record.refundAmount > 0 ? ('refunded' as const) : ('released' as const) } : p)) } : undefined, timeline: timeline(x, `Cancelled by ${party}: ${reason}`, party) }));
            if (record.artisanCompensation > 0) {
              set((s) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'cancellation_fee', amount: escrow.releasedToArtisan ?? 0, at: nowIso(), note: `Late cancellation: ${j.title}` }, ...s.ledger] }));
            }
            if (q.trustPenalty) patchArtisan(j.artisanId, (a) => ({ stats: { ...a.stats, cancelledByArtisan: a.stats.cancelledByArtisan + 1 } }));
            sys(jobId, `Job cancelled by the ${party}.${record.refundAmount ? ` ${naira(record.refundAmount)} refunded to the customer.` : feeText ? '' : ' No payment was taken.'}${feeText}`);
            notify(party === 'customer' ? j.artisanId : j.customerId, 'Job cancelled', `“${j.title}” was cancelled.`, `/job/${jobId}`);
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },

        submitReview: (jobId, rating, comment) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can review.');
          if (j.status !== 'completed' && j.status !== 'resolved') return fail('You can review once the job is complete.');
          if (j.reviewId) return fail('You have already reviewed this job.');
          if (rating < 1 || rating > 5) return fail('Choose a rating from 1 to 5.');
          const m = moderateMessage(comment);
          if (!m.allowed) return fail(m.warning!);
          const customer = get().customers.find((c) => c.id === j.customerId)!;
          const r: Review = { id: uid('rev'), jobId, artisanId: j.artisanId, customerName: customer.name.split(' ')[0] + ' ' + (customer.name.split(' ')[1]?.[0] ?? '') + '.', rating, comment: comment.trim(), categoryId: j.categoryId, at: nowIso() };
          set((s) => ({ reviews: [r, ...s.reviews] }));
          patchJob(jobId, () => ({ reviewId: r.id }));
          patchArtisan(j.artisanId, (a) => ({ stats: { ...a.stats, ratingSum: a.stats.ratingSum + rating, ratingCount: a.stats.ratingCount + 1 } }));
          notify(j.artisanId, 'New review', `${rating}★ — “${comment.slice(0, 60)}”`, `/artisan/${j.artisanId}`);
          return ok(undefined);
        },

        openDispute: (jobId, reason, details, evidence) => {
          if (isOffline()) return fail(OFFLINE_ACTION);
          const j = job(jobId);
          const party = j && myParty(j);
          if (!j || !party) return fail('Job not found.');
          if (!Esc.canDispute(j)) return fail('Disputes can be opened while the payment is in Sleek Protect Pay.');
          if (details.trim().length < 15) return fail('Please describe the problem in a few sentences (at least 15 characters).');
          const dm = moderateMessage(details);
          if (!dm.allowed) return fail(dm.warning!);
          const id = uid('dsp');
          const d: Dispute = { id, jobId, openedBy: party, reason, details: details.trim(), evidence, status: 'open', openedAt: nowIso() };
          set((s) => ({ disputes: [d, ...s.disputes] }));
          patchJob(jobId, (x) => ({ status: 'disputed', disputeId: id, escrow: { ...x.escrow, state: 'frozen' }, timeline: timeline(x, `Dispute opened by ${party}`, party) }));
          if (party === 'customer') patchArtisan(j.artisanId, (a) => ({ stats: { ...a.stats, disputesOpened: a.stats.disputesOpened + 1 } }));
          sys(jobId, 'A dispute has been opened. The money stays in Sleek Protect Pay until Sleek reviews the chat history and proof of work. This usually takes 1–3 working days.');
          notify(party === 'customer' ? j.artisanId : j.customerId, 'Dispute opened', `A dispute was opened on “${j.title}”. Add your side of the story.`, `/dispute/${jobId}`);
          return ok(id);
        },

        respondDispute: (disputeId, text) => {
          const d = get().disputes.find((x) => x.id === disputeId);
          const j = d && job(d.jobId);
          if (!d || !j || myParty(j) !== 'artisan') return fail('Only the artisan can reply here.');
          if (d.status === 'resolved') return fail('This dispute is closed.');
          if (d.artisanResponse) return fail('You already replied. Add photos as evidence instead.');
          if (text.trim().length < 10) return fail('Explain your side in a sentence or two.');
          const m = moderateMessage(text);
          if (!m.allowed) return fail(m.warning!);
          set((s) => ({ disputes: s.disputes.map((d) => (d.id === disputeId ? { ...d, artisanResponse: text.trim() } : d)) }));
          return ok(undefined);
        },

        tick: (now = Date.now()) => {
          for (const j of get().jobs) if (Esc.dueForAutoRelease(j, now)) releaseToArtisan(j, 'auto_release');
          // No-show money: paid to the artisan once the appeal window is over (and no appeal is waiting).
          for (const j of get().jobs) if (noShowReleaseDue(j, now)) releaseNoShow(j.id, `${NO_SHOW_HOLD_DAYS}-day appeal window over`);
          // After their first transaction: a reminder each day to do the ID check (and guarantor, team or CAC details).
          for (const a of get().artisans) {
            if (!a.activatedAt || a.suspended) continue;
            const g = proGateOf(a, get().jobs);
            if (g.verified || !g.todo.length || g.left > 0) continue;
            if (a.starterRemindedAt && now - new Date(a.starterRemindedAt).getTime() < STARTER_REMIND_HOURS * 3_600_000) continue;
            patchArtisan(a.id, () => ({ starterRemindedAt: new Date(now).toISOString() }));
            notify(a.id, 'Do your ID check to keep working', starterMessage(g), '/verify', 'verification');
          }
          // Nobody at the door: tell the artisan once the 30-minute wait is over.
          for (const j of get().jobs) {
            if (!j.arrival?.nobodyAt || j.arrival.noShowReadyNotified || !canCloseNoShow(j, now)) continue;
            patchJob(j.id, (x) => ({ arrival: { ...x.arrival!, noShowReadyNotified: true } }));
            notify(j.artisanId, 'You can close it as a no-show', `You waited ${NO_SHOW_WAIT_MIN} minutes and nobody came. Close the job: the booking fee and trip payment go to you.`, `/arrive/${j.id}`, 'job_progress');
          }
          // Paying in parts: reminders for an unpaid next part, then Sleek follows up.
          for (const j of get().jobs) {
            const f = partFollowUp(j, now);
            if (!f) continue;
            const h = heldPart(j)!;
            const next = nextDuePart(j)!;
            patchJob(j.id, (x) => ({ payPlan: { ...x.payPlan!, parts: x.payPlan!.parts.map((p) => (p.id === h.id ? { ...p, reminders: f.n } : p)) } }));
            if (f.step === 'remind') {
              notify(j.customerId, `Part ${next.n} is waiting`, `Stage ${h.n} of “${j.title}” is done. Check it and pay part ${next.n} (${naira(next.amount)}) so the work can carry on.${f.days >= PART_BLOCK_DAYS ? ' New bookings wait until it’s paid.' : ''}`, `/job/${j.id}`, 'payments');
            } else {
              sys(j.id, `Part ${next.n} has been unpaid for ${f.days} days. Sleek is following up with you both. ${naira(h.amount)} for stage ${h.n} stays protected until this is sorted.`);
              patchJob(j.id, (x) => ({ timeline: timeline(x, `Sleek following up: part ${next.n} unpaid for ${f.days} days`, 'system') }));
              notify(j.customerId, 'Sleek is following up', `Part ${next.n} of “${j.title}” is still unpaid. Pay it, or open a dispute if something is wrong with the work.`, `/job/${j.id}`, 'payments');
              notify(j.artisanId, 'Sleek is following up', `The customer hasn’t paid part ${next.n} of “${j.title}”. Don’t start the next stage until it’s protected. Stage ${h.n}’s money is safe.`, `/job/${j.id}`, 'payments');
            }
          }
          for (const j of get().jobs)
            {
              const why = requestExpired(j, now);
              if (why) {
                const text = why === 'not_accepted' ? `the artisan didn’t accept in ${ACCEPT_HOURS} hours` : why === 'no_reply' ? `the artisan didn’t reply within ${ENGAGE_HOURS} hours` : `no price agreed within ${STALE_DAYS} days`;
                settleFeesOnClose(j.id, text, why === 'stale' ? 'stale' : 'no_reply');
                patchJob(j.id, (x) => ({ status: 'cancelled', timeline: timeline(x, why === 'not_accepted' ? `Request expired: not accepted in ${ACCEPT_HOURS} hours` : why === 'no_reply' ? `Closed: the artisan didn’t reply within ${ENGAGE_HOURS} hours` : `Closed: no price agreed within ${STALE_DAYS} days`, 'system') }));
                if (why === 'no_reply') sys(j.id, `The artisan didn’t reply within ${ENGAGE_HOURS} hours, so your fee is being refunded in full.`);
                notify(j.customerId, 'Request closed', why === 'stale' ? `No price was agreed for “${j.title}” in ${STALE_DAYS} days, so the request has closed.` : `“${j.title}” wasn’t picked up in time. Try another artisan, or let Sleek find someone.`, '/match', 'job_progress');
              }
            }
          // Scheduled payouts (server-side cron in production).
          for (const a of get().artisans) {
            const sched = a.payoutSchedule ?? DEFAULT_SCHEDULE;
            const due = a.payoutAccount?.verified ? autoPayoutDue(sched, balanceOf(get().ledger, a.id), now) : 0;
            if (due > 0) {
              const at = new Date(now).toISOString();
              set((s) => ({
                payouts: [{ id: uid('po'), artisanId: a.id, amount: due, status: 'processing', requestedAt: at }, ...s.payouts],
                ledger: [{ id: uid('led'), artisanId: a.id, type: 'payout', amount: -due, at, note: `Scheduled payout to ${a.payoutAccount!.bankName} ••${a.payoutAccount!.accountNumberLast4}` }, ...s.ledger],
              }));
              patchArtisan(a.id, () => ({ payoutSchedule: { ...sched, lastAutoPayoutAt: at } }));
              notify(a.id, 'Scheduled payout sent', `${naira(due)} is on its way to your bank.`, '/earnings', 'payments');
            }
          }
          // Sleek Services orders. Real delivery partners move their orders along in the app; in the demo,
          // sellers who don't respond and simulated riders keep orders moving so the customer view stays alive.
          const before = get().orders;
          const age = (iso?: string) => (iso ? now - new Date(iso).getTime() : 0);
          const simRider = RIDERS.find((r) => r.id !== DEMO_RIDER_ID) ?? RIDERS[0];
          set((s) => ({
            orders: s.orders.map((o) => {
              if (o.status === 'placed' && age(o.placedAt) > 90_000) return { ...o, status: 'confirmed', confirmedAt: new Date(now).toISOString(), timeline: [...o.timeline, { at: new Date(now).toISOString(), label: 'Seller packed your order. Finding a Sleek rider' }] };
              if (o.status === 'confirmed' && !o.rider && age(o.confirmedAt) > 120_000) return { ...o, rider: simRider, riderAuto: true, assignedAt: new Date(now).toISOString(), timeline: [...o.timeline, { at: new Date(now).toISOString(), label: `${simRider.name} is heading to pick it up` }] };
              if (o.riderAuto && o.status === 'confirmed' && age(o.assignedAt) > 60_000) return { ...o, status: 'dispatched', pickedUpAt: new Date(now).toISOString(), timeline: [...o.timeline, { at: new Date(now).toISOString(), label: `${o.rider?.name ?? 'Rider'} picked up your order and is on the way` }] };
              if (o.riderAuto && o.status === 'dispatched' && age(o.pickedUpAt) > 90_000) return { ...o, status: 'delivered', deliveredAt: new Date(now).toISOString(), timeline: [...o.timeline, { at: new Date(now).toISOString(), label: 'Delivered' }] };
              return o;
            }),
          }));
          for (const o of get().orders) {
            const prev = before.find((x) => x.id === o.id);
            if (prev && prev.status !== o.status && (o.status === 'dispatched' || o.status === 'delivered')) {
              notify(o.userId, o.status === 'dispatched' ? 'Your rider is on the way' : 'Order delivered', o.status === 'dispatched' ? `${o.rider?.name ?? 'Your Sleek rider'} picked up order #${o.id.slice(-6).toUpperCase()}.` : `Order #${o.id.slice(-6).toUpperCase()} was delivered.`, `/orders/${o.id}`, 'payments');
            }
          }
        },

        // ---- artisan -------------------------------------------------------
        setOnline: (online) => {
          const id = me().userId!;
          const a = artisanById(id);
          if (!a) return fail('Not an artisan account.');
          if (online && a.suspended) return fail(SUSPENDED);
          if (online && a.identity.postReview === 'revoked') return fail('Your verification was revoked by the Trust team. Open Help to talk to Support.');
          if (online && a.identity.liveness !== 'passed') return fail('Do your live face check before going online.');
          if (online && !canWork(a, get().jobs)) {
            const g = proGateOf(a, get().jobs);
            return fail(g.jobsTaken >= STARTER_TRANSACTIONS && !g.verified && faceChecked(a.identity) ? PRO_LOCKED(g.todo) : `You can go online once: ${todoList(g.todo) || workBlockers(a).join('; ').toLowerCase()}.`);
          }
          patchArtisan(id, () => ({ online }));
          return ok(undefined);
        },
        setWorkingHours: (dayIdx, hours) =>
          // Under-18s work only between 7am and 7pm: their hours are kept inside that window.
          patchArtisan(me().userId!, (a) => ({ workingHours: { ...a.workingHours, [dayIdx]: hours && isMinor(a) ? clampMinorHours(hours) : hours } })),
        updateShop: (p) => {
          const a = artisanById(me().userId ?? '');
          if (!a) return fail('Artisan, team and agency accounts only.');
          if (p.tagline !== undefined) {
            if (p.tagline.length > 90) return fail('Keep your tagline under 90 characters.');
            if (!moderateMessage(p.tagline).allowed) return fail('Your tagline can’t include phone numbers, emails, links or social handles.');
          }
          if (p.photoUri || p.coverUri) logProvider('vision', 'scan', `${providerInfo('vision').name}: ${p.photoUri ? 'profile' : 'cover'} photo scanned for phone numbers and contact details, none found`);
          patchArtisan(a.id, (x) => ({ shop: { portfolio: [], ...x.shop, ...p, tagline: p.tagline !== undefined ? p.tagline.trim() || undefined : x.shop?.tagline } }));
          return ok(undefined);
        },
        addPortfolioItem: (item) => {
          const a = artisanById(me().userId ?? '');
          if (!a) return fail('Artisan, team and agency accounts only.');
          const list = a.shop?.portfolio ?? [];
          if (list.length >= MAX_PORTFOLIO) return fail(`You can show up to ${MAX_PORTFOLIO} photos and videos. Remove one first.`);
          if (item.caption.trim().length < 2) return fail('Add a short caption, e.g. “Kitchen tiling in Lekki”.');
          if (item.caption.length > 80) return fail('Keep the caption under 80 characters.');
          if (!moderateMessage(item.caption).allowed) return fail('Captions can’t include phone numbers, emails, links or social handles.');
          if (item.kind === 'video' && (item.durationSec ?? 0) > MAX_PORTFOLIO_VIDEO_SEC) return fail(`Keep work videos to ${MAX_PORTFOLIO_VIDEO_SEC} seconds or less.`);
          if (list.some((x) => x.uri === item.uri)) return fail('That one is already on your page.');
          const id = uid('pf');
          logProvider('vision', 'scan', `${providerInfo('vision').name}: portfolio ${item.kind} scanned for phone numbers and contact details, none found`);
          patchArtisan(a.id, (x) => ({ shop: { ...x.shop, portfolio: [{ id, kind: item.kind, uri: item.uri, caption: item.caption.trim(), categoryId: item.categoryId, durationSec: item.durationSec, fromJobId: item.fromJobId, at: nowIso() }, ...(x.shop?.portfolio ?? [])] } }));
          return ok(id);
        },
        addProofToShop: (jobId) => {
          const a = artisanById(me().userId ?? '');
          const j = job(jobId);
          if (!a || !j || j.artisanId !== a.id) return fail('Only the artisan on this job can do this.');
          if (!j.proof?.photos.length) return fail('This job has no proof-of-work photos yet.');
          if (j.status === 'cancelled' || j.status === 'disputed') return fail('Photos from cancelled or disputed jobs can’t go on your shop page.');
          const used = new Set((a.shop?.portfolio ?? []).map((p) => p.uri));
          const fresh = j.proof.photos.filter((ph) => !used.has(ph.uri));
          if (!fresh.length) return fail('These photos are already on your shop page.');
          const room = MAX_PORTFOLIO - (a.shop?.portfolio.length ?? 0);
          if (room <= 0) return fail(`Your shop page is full (${MAX_PORTFOLIO}). Remove something first.`);
          const items = fresh.slice(0, room).map((ph) => ({ id: uid('pf'), kind: 'photo' as const, uri: ph.uri, caption: j.title.slice(0, 80), categoryId: j.categoryId, fromJobId: j.id, at: nowIso() }));
          logProvider('vision', 'scan', `${providerInfo('vision').name}: ${items.length} proof photo(s) scanned for phone numbers and contact details before going on the shop page`);
          patchArtisan(a.id, (x) => ({ shop: { ...x.shop, portfolio: [...items, ...(x.shop?.portfolio ?? [])] } }));
          return ok(items.length);
        },
        removePortfolioItem: (id) => patchArtisan(me().userId ?? '', (x) => ({ shop: { ...x.shop, portfolio: (x.shop?.portfolio ?? []).filter((p) => p.id !== id) } })),
        movePortfolioItemFirst: (id) =>
          patchArtisan(me().userId ?? '', (x) => {
            const list = x.shop?.portfolio ?? [];
            const it = list.find((p) => p.id === id);
            return { shop: { ...x.shop, portfolio: it ? [it, ...list.filter((p) => p.id !== id)] : list } };
          }),
        updateArtisanProfile: (p) => {
          if (p.bio) {
            const m = moderateMessage(p.bio);
            if (!m.allowed) return; // contact details can't be smuggled into bios either
          }
          patchArtisan(me().userId!, () => p);
        },

        verifyId: async (input, workerId) => {
          const owner = identityOwner(workerId);
          if (!owner) return fail('Sign in to a professional account first.');
          if ((owner.identity.failedAttempts ?? 0) >= MAX_VERIFICATION_FAILURES) return fail('Verification is locked after 3 failed attempts. The Sleek team will review it and email you within 24 hours.');
          const bad = validateIdNumber(input.idType, input.number);
          if (bad) return fail(bad);
          const clean = cleanIdNumber(input.number);
          const t = idTypeInfo(input.idType);
          const h = input.idType === 'ng_nin' ? hashNIN(clean) : hashNIN(`${input.idType}:${clean}`);
          const me0 = me().userId!;
          const ownKey = workerId ? `${me0}/${workerId}` : me0;
          const reused = allIdentities().find((x) => x.identity.ninHash === h && x.owner !== ownKey);
          const failWith = (msg: string) => {
            patchIdentity(workerId, (i) => ({ ...i, nin: 'failed', failedAttempts: (i.failedAttempts ?? 0) + 1 }));
            logProvider('identity', 'id_lookup', `${providerInfo('identity').name}: ${idSummary(input.idType)} check failed (${msg.slice(0, 60)})`, false);
            return fail(msg);
          };
          if (reused) return failWith('This ID is already linked to another Sleek account. One person can only have one account. Contact Support if this is a mistake.');
          if (!namesMatch(owner.name, input.name)) return failWith(`The name on the ID must match the account name (${owner.name}). Fake or borrowed identities are not allowed.`);
          const photo = checkDocPhoto(await identityProvider.analyseDocPhoto({ uri: input.docPhotoUri, capturedInApp: input.capturedInApp }));
          if (!photo.ok) return fail(photo.problems.join(' '));
          const res = await identityProvider.lookupId({ idType: input.idType, number: clean, claimedName: input.name });
          if (!res.ok) return failWith(res.error ?? 'ID verification failed.');
          if (res.fullName && !namesMatch(owner.name, res.fullName)) return failWith(`The name on the ${t.authority} record does not match this account.`);
          patchIdentity(workerId, (i) => ({ ...i, nin: 'passed', idType: input.idType, idCountry: input.country, ninLast4: clean.slice(-t.keepLast), ninHash: h, fullNameOnRecord: res.fullName, docPhotoUri: input.docPhotoUri, docPhotoOk: true }));
          logProvider('identity', 'id_lookup', `${providerInfo('identity').name}: ${idSummary(input.idType, clean.slice(-4))} found with ${t.authority}; photo of the physical document passed; name matches ${owner.name}`);
          // Face check done first (new artisans): match the ID record photo to that selfie now.
          if (owner.identity.liveness === 'passed' && owner.identity.selfieRef) {
            const match = await identityProvider.faceMatch({ selfieRef: owner.identity.selfieRef, referenceRef: 'nimc' });
            const passed = match.score >= FACE_MATCH_THRESHOLD;
            patchIdentity(workerId, (i) => ({ ...i, faceMatch: passed ? 'passed' : 'failed', faceMatchScore: match.score, verifiedAt: passed ? nowIso() : undefined, postReview: passed ? 'pending' : i.postReview, failedAttempts: passed ? i.failedAttempts : (i.failedAttempts ?? 0) + 1 }));
            logProvider('identity', 'face_match', `${providerInfo('identity').name}: ID record photo matched to the live face check, ${Math.round(match.score * 100)}%`, passed);
            if (!passed) {
              // Do the face check again to match it to this ID.
              patchIdentity(workerId, (i) => ({ ...i, liveness: 'not_started', selfieRef: undefined }));
              return fail('Your face didn’t match the photo on your ID record. Do the face check again in good light.');
            }
            identityNotice(owner, workerId);
          }
          return ok(undefined);
        },

        completeLiveness: async (frames, challenges, workerId) => {
          const uid0 = me().userId;
          const cust = get().customers.find((x) => x.id === uid0);
          if (cust) return customerFaceCheck(cust, frames, challenges);
          const owner = identityOwner(workerId);
          if (!owner) return fail('Sign in to an artisan or seller account first.');
          if ((owner.identity.failedAttempts ?? 0) >= MAX_VERIFICATION_FAILURES) return fail('Verification is locked after 3 failed attempts. The Sleek team will review it and email you within 24 hours.');
          // Everyone starts with the live face check; the ID (if needed) is matched to it later.
          const live = await identityProvider.checkLiveness({ frames, challenges });
          if (!live.passed) {
            patchIdentity(workerId, (i) => ({ ...i, liveness: 'failed', failedAttempts: (i.failedAttempts ?? 0) + 1 }));
            logProvider('identity', 'liveness', `${providerInfo('identity').name}: liveness failed`, false);
            return fail(live.reason ?? 'Liveness check failed.');
          }
          const id = me().userId!;
          if (owner.identity.nin !== 'passed') {
            // Face only for now: the ID is matched to this selfie when they add it.
            patchIdentity(workerId, (i) => ({ ...i, liveness: 'passed', selfieRef: live.selfieRef }));
            logProvider('identity', 'liveness', `${providerInfo('identity').name}: live face check passed (${Math.round(live.score * 100)}%), no duplicate faces found`);
            notify(id, 'Face check passed', workerId ? 'Next: proof of their work. Add their ID after your first job.' : owner.kind === 'artisan' ? 'Next: proof of your work (a video or live recording, face showing). Once the Sleek team approves it, you can take your first job.' : 'Next: your ID check, matched to this face.', '/verify', 'verification');
            return ok(undefined);
          }
          const match = await identityProvider.faceMatch({ selfieRef: live.selfieRef!, referenceRef: 'nimc' });
          const passed = match.score >= FACE_MATCH_THRESHOLD;
          patchIdentity(workerId, (i) => ({ ...i, liveness: 'passed', selfieRef: live.selfieRef, faceMatch: passed ? 'passed' : 'failed', faceMatchScore: match.score, verifiedAt: passed ? nowIso() : undefined, postReview: passed ? 'pending' : i.postReview, failedAttempts: passed ? i.failedAttempts : (i.failedAttempts ?? 0) + 1 }));
          logProvider('identity', 'face_match', `${providerInfo('identity').name}: liveness ${Math.round(live.score * 100)}%, face match ${Math.round(match.score * 100)}%, no duplicate faces found`, passed);
          if (passed) identityNotice(owner, workerId);
          return passed ? ok(undefined) : fail('Your face did not match your ID record photo. Try again in good light, or contact support.');
        },

        submitSkillVideo: async ({ categoryId, uri, durationSec, workerId, uploaded }) => {
          const id = me().userId!;
          const a = artisanById(id);
          if (!a) return fail('Artisan accounts only.');
          const ident = workerId ? a.workers.find((w) => w.id === workerId)?.identity : a.identity;
          if (!ident || ident.liveness !== 'passed') return fail('Do your live face check first.');
          if (ident.postReview === 'revoked') return fail('Your identity verification was revoked by the Trust team. Open Help to talk to Support.');
          if (!workerId && !tradeAllowedFor(a, category(categoryId))) return fail(`${category(categoryId).name} is a high-risk trade. Professionals under 18 can offer any trade that isn’t high-risk.`);
          const recordedAt = nowIso();
          const analysis = await identityProvider.analyseSkillVideo({ uri, durationSec, identityRef: id });
          const video = { id: uid('vid'), uri, durationSec, recordedInApp: !uploaded, livenessPassed: analysis.livenessPassed, faceMatchScore: analysis.faceMatchScore, recordedAt, captureHash: captureHash(uri, recordedAt) };
          const reusedVideo = get().artisans.some((x) => [...x.skills, ...x.workers.flatMap((w) => w.skills)].some((k) => k.video?.captureHash === video.captureHash && k.video.id !== video.id));
          const check = checkSkillVideo(video);
          if (reusedVideo) check.problems.push('This video was already used for another skill or account.');
          check.ok = check.problems.length === 0;
          const cat = category(categoryId);
          const status = statusAfterAutoCheck(cat, check);
          logProvider('storage', 'upload', `${providerInfo('storage').name}: skill video stored privately (${durationSec}s)`);
          logProvider('identity', 'video_check', `${providerInfo('identity').name}: skill video liveness ${analysis.livenessPassed ? 'passed' : 'failed'}, face match ${Math.round(analysis.faceMatchScore * 100)}%`, check.ok);
          const entry: SkillVerification = {
            categoryId,
            status,
            video,
            submittedAt: recordedAt,
            decidedAt: check.ok ? undefined : recordedAt,
            reviewerNote: check.ok ? undefined : check.problems.join(' '),
            certificateRequired: cat.risk === 'high',
            reviewDueAt: check.ok ? reviewDueAt(recordedAt) : undefined,
          };
          const upsert = (skills: SkillVerification[]) => [...skills.filter((s) => s.categoryId !== categoryId), entry];
          if (workerId) patchArtisan(id, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, skills: upsert(w.skills) } : w)) }));
          else patchArtisan(id, (x) => ({ skills: upsert(x.skills) }));
          if (check.ok) {
            notify(id, `${cat.name} video received`, 'The Sleek team watches every skill video and decides within 24 hours. You can receive jobs for this skill once it’s approved.', '/verify', 'verification');
            sendEmail(a.email, `We received your ${cat.name} video`, `Hi ${a.name.split(' ')[0]}, your ${cat.name} video passed the automatic checks (a live person, your face matches your face check). A member of the Sleek team will watch it and decide within 24 hours. ${cat.name} shows on your profile, and customers can book you for it, as soon as it’s approved.`, id);
            for (const adm of adminIds()) notify(adm, 'Skill video to review (due in 24h)', `${a.businessName ?? a.name} — ${cat.name}${cat.risk === 'high' ? ' (high-risk)' : ''}`, undefined, 'verification');
          }
          return check.ok ? ok(status) : fail(check.problems.join(' '));
        },

        setCustomerPhoto: (uri) => {
          const id = me().userId!;
          if (!get().customers.some((x) => x.id === id)) return fail('Customer accounts only.');
          set((s) => ({ customers: s.customers.map((x) => (x.id === id ? { ...x, photoUri: uri } : x)) }));
          logProvider('storage', 'upload', `${providerInfo('storage').name}: profile photo stored`);
          return ok(undefined);
        },
        addFamilyMember: ({ name, relation, phone }) => {
          const id = me().userId!;
          const cu = get().customers.find((x) => x.id === id);
          if (!cu) return fail('Customer accounts only.');
          if (cu.accountKind !== 'family') return fail('Switch to a family account first.');
          if ((cu.family ?? []).length >= MAX_FAMILY_MEMBERS) return fail(`A family account can have up to ${MAX_FAMILY_MEMBERS} members.`);
          if (name.trim().length < 2) return fail('Enter their name.');
          if (!moderateMessage(name).allowed) return fail('A name can’t include phone numbers, emails or links.');
          const m: FamilyMember = { id: uid('fam'), name: name.trim(), relation: relation.trim() || 'Family', phone: phone?.trim() || undefined, needsApproval: true, addedAt: nowIso() };
          set((s) => ({ customers: s.customers.map((x) => (x.id === id ? { ...x, family: [...(x.family ?? []), m] } : x)) }));
          return ok(m.id);
        },
        updateFamilyMember: (mid, p) => {
          const id = me().userId!;
          set((s) => ({ customers: s.customers.map((x) => (x.id === id ? { ...x, family: (x.family ?? []).map((m) => (m.id === mid ? { ...m, ...p } : m)) } : x)) }));
        },
        removeFamilyMember: (mid) => {
          const id = me().userId!;
          set((s) => ({ customers: s.customers.map((x) => (x.id === id ? { ...x, family: (x.family ?? []).filter((m) => m.id !== mid) } : x)) }));
        },

        submitSkillPhotos: async ({ categoryId, uris, workerId }) => {
          const id = me().userId!;
          const a = artisanById(id);
          if (!a) return fail('Artisan accounts only.');
          const ident = workerId ? a.workers.find((w) => w.id === workerId)?.identity : a.identity;
          if (!ident || ident.liveness !== 'passed') return fail('Do your live face check first.');
          if (ident.postReview === 'revoked') return fail('Your identity verification was revoked by the Trust team. Open Help to talk to Support.');
          if (!workerId && !tradeAllowedFor(a, category(categoryId))) return fail(`${category(categoryId).name} is a high-risk trade. Professionals under 18 can offer any trade that isn’t high-risk.`);
          const takenAt = nowIso();
          const photos: SkillPhoto[] = [];
          for (const uri of uris) {
            const r = await identityProvider.analyseSkillPhoto({ uri, identityRef: id });
            photos.push({ id: uid('sph'), uri, takenInApp: true, faceVisible: r.faceVisible, faceMatchScore: r.faceMatchScore, takenAt, captureHash: captureHash(uri, '') });
          }
          const check = checkSkillPhotos(photos);
          const used = new Set(
            get()
              .artisans.flatMap((x) => [...x.skills.map((k) => ({ k, own: x.id === id && !workerId })), ...x.workers.flatMap((w) => w.skills.map((k) => ({ k, own: x.id === id && w.id === workerId })))])
              .filter(({ k, own }) => !(own && k.categoryId === categoryId))
              .flatMap(({ k }) => (k.photos ?? []).map((p) => p.captureHash)),
          );
          if (photos.some((p) => used.has(p.captureHash))) check.problems.push('One of these photos was already used for another skill or account.');
          check.ok = check.problems.length === 0;
          const cat = category(categoryId);
          const status = statusAfterAutoCheck(cat, check);
          logProvider('storage', 'upload', `${providerInfo('storage').name}: ${photos.length} proof-of-work photos stored privately`);
          logProvider('identity', 'photo_check', `${providerInfo('identity').name}: face found in ${photos.filter((p) => p.faceVisible).length}/${photos.length} photos`, check.ok);
          const entry: SkillVerification = {
            categoryId,
            status,
            photos,
            submittedAt: takenAt,
            decidedAt: check.ok ? undefined : takenAt,
            reviewerNote: check.ok ? undefined : check.problems.join(' '),
            certificateRequired: cat.risk === 'high',
            reviewDueAt: check.ok ? reviewDueAt(takenAt) : undefined,
          };
          const upsert = (skills: SkillVerification[]) => [...skills.filter((s) => s.categoryId !== categoryId), entry];
          if (workerId) patchArtisan(id, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, skills: upsert(w.skills) } : w)) }));
          else patchArtisan(id, (x) => ({ skills: upsert(x.skills) }));
          if (check.ok) {
            notify(id, `${cat.name} photos received`, 'The Sleek team reviews every skill within 24 hours. You can receive jobs for this skill once it’s approved.', '/verify', 'verification');
            sendEmail(a.email, `We received your ${cat.name} photos`, `Hi ${a.name.split(' ')[0]}, your ${cat.name} proof-of-work photos passed the automatic checks (taken in the app, your face matches your ID). A member of the Sleek team will review them and decide within 24 hours.`, id);
            for (const adm of adminIds()) notify(adm, 'Skill photos to review (due in 24h)', `${a.businessName ?? a.name} — ${cat.name}${cat.risk === 'high' ? ' (high-risk)' : ''}`, undefined, 'verification');
          }
          return check.ok ? ok(status) : fail(check.problems.join(' '));
        },

        chooseTrades: (categoryIds, workerId) => {
          const a = artisanById(me().userId ?? '');
          if (!a) return fail('Artisan accounts only.');
          const ids = [...new Set(categoryIds)].filter((x) => CATEGORIES.some((c) => c.id === x));
          if (!ids.length) return fail('Choose at least one trade.');
          if (ids.length > 10) return fail('Choose up to 10 trades. You can add more later.');
          const blocked = ids.find((x) => !workerId && !tradeAllowedFor(a, category(x)));
          if (blocked) return fail(`${category(blocked).name} is a high-risk trade. Professionals under 18 can offer any trade that isn’t high-risk.`);
          const add = (list: SkillVerification[]) => [...list, ...ids.filter((x) => !list.some((k) => k.categoryId === x)).map((categoryId): SkillVerification => ({ categoryId, status: 'not_started' }))];
          if (workerId) patchArtisan(a.id, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, skills: add(w.skills) } : w)) }));
          else patchArtisan(a.id, (x) => ({ skills: add(x.skills) }));
          return ok(undefined);
        },

        removeTrade: (categoryId, workerId) => {
          const a = artisanById(me().userId ?? '');
          if (!a) return fail('Artisan accounts only.');
          const list = workerId ? a.workers.find((w) => w.id === workerId)?.skills : a.skills;
          if (!list?.some((k) => k.categoryId === categoryId)) return fail('That trade isn’t on your list.');
          // Never pull a trade out from under a job that's still going.
          const busy = get().jobs.some((j) => j.artisanId === a.id && j.categoryId === categoryId && Esc.ACTIVE_STATUSES.includes(j.status) && (!workerId || j.workerId === workerId));
          if (busy) return fail(`You have an open ${category(categoryId).name} job. Finish or cancel it first, then remove the trade.`);
          const drop = (skills: SkillVerification[]) => skills.filter((k) => k.categoryId !== categoryId);
          if (workerId) patchArtisan(a.id, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, skills: drop(w.skills) } : w)) }));
          else
            patchArtisan(a.id, (x) => {
              const startingPrices = { ...x.startingPrices };
              delete startingPrices[categoryId];
              return { skills: drop(x.skills), startingPrices };
            });
          return ok(undefined);
        },

        proposeTrade: async ({ name, description, group, uris, certificate, workerId }) => {
          const id = me().userId!;
          const a = artisanById(id);
          if (!a) return fail('Artisan accounts only.');
          const ident = workerId ? a.workers.find((w) => w.id === workerId)?.identity : a.identity;
          if (!ident || ident.liveness !== 'passed') return fail('Do your live face check first.');
          const n = name.trim().replace(/\s+/g, ' ');
          const d = description.trim().replace(/\s+/g, ' ');
          if (n.length < 3 || n.length > 40) return fail('Name your trade in 3 to 40 characters.');
          if (d.length < 15 || d.length > 200) return fail('Describe what you do in 15 to 200 characters.');
          if (!CATEGORY_GROUPS.includes(group)) return fail('Choose the closest group.');
          if (!moderateMessage(`${n} ${d}`).allowed) return fail('Leave out phone numbers, emails and links.');
          const same = CATEGORIES.find((x) => x.name.toLowerCase() === n.toLowerCase());
          if (same) return fail(`${same.name} is already on Sleek. Choose it from the list.`);
          if (get().tradeRequests.some((r) => r.artisanId === id && r.workerId === workerId && r.status === 'in_review' && r.name.toLowerCase() === n.toLowerCase())) return fail('You already sent this trade. Sleek is reviewing it.');
          const takenAt = nowIso();
          const photos: SkillPhoto[] = [];
          for (const uri of uris) {
            const r = await identityProvider.analyseSkillPhoto({ uri, identityRef: id });
            photos.push({ id: uid('sph'), uri, takenInApp: true, faceVisible: r.faceVisible, faceMatchScore: r.faceMatchScore, takenAt, captureHash: captureHash(uri, '') });
          }
          const check = checkSkillPhotos(photos);
          if (!check.ok) return fail(check.problems.join(' '));
          const req: TradeRequest = { id: uid('trq'), artisanId: id, workerId, name: n, description: d, group, photos, certificate, status: 'in_review', submittedAt: takenAt };
          set((s) => ({ tradeRequests: [req, ...s.tradeRequests] }));
          notify(id, `${n}: sent to Sleek`, 'Sleek checks your trade, your photos and any certificate, usually within 48 hours. Once approved, it goes live and you can take jobs for it.', '/verify', 'verification');
          for (const adm of adminIds()) notify(adm, 'New trade to review', `${a.businessName ?? a.name} — ${n} (${group})`, undefined, 'verification');
          return ok(req.id);
        },

        addWorker: (name) => {
          const id = me().userId!;
          const a = artisanById(id);
          if (!a || a.accountType === 'individual') return fail('Only Team and Agency accounts can add workers.');
          if (name.trim().length < 3) return fail('Enter the worker’s full name.');
          if (!moderateMessage(name).allowed) return fail('A name can’t include phone numbers, emails or links.');
          const w: Worker = { id: uid('wk'), name: name.trim(), identity: emptyIdentity(), skills: [], active: true, avatarColor: '#0284C7' };
          patchArtisan(id, (x) => ({ workers: [...x.workers, w] }));
          return ok(w.id);
        },
        setWorkerActive: (workerId, active) => patchArtisan(me().userId!, (a) => ({ workers: a.workers.map((w) => (w.id === workerId ? { ...w, active } : w)) })),
        setPayoutAccount: (acct) => patchArtisan(me().userId!, () => ({ payoutAccount: acct })),
        requestPayout: (amount) => single(`payout:${me().userId}`, async () => {
          const id = me().userId!;
          const a = artisanById(id)!;
          // Money goes only to a bank account in a verified name: new artisans withdraw once their ID is checked.
          if (a.identity.nin !== 'passed' || a.identity.faceMatch !== 'passed') return fail('Verify your ID to withdraw. Your earnings are safe in your Sleek balance until then.');
          if (!a.payoutAccount?.verified) return fail('Add and verify a payout bank account first.');
          const balance = get().ledger.filter((l) => l.artisanId === id).reduce((sum, l) => sum + l.amount, 0);
          if (amount > balance) return fail(`You can withdraw up to ${naira(balance)}.`);
          if (isOffline()) return fail(OFFLINE);
          const res = await payments.requestPayout({ artisanId: id, amount });
          if (!res.ok) return fail(res.error!);
          const at = nowIso();
          set((s) => ({
            payouts: [{ id: uid('po'), artisanId: id, amount, status: 'processing', requestedAt: at }, ...s.payouts],
            ledger: [{ id: uid('led'), artisanId: id, type: 'payout', amount: -amount, at, note: `Payout to ${a.payoutAccount!.bankName} ••${a.payoutAccount!.accountNumberLast4}` }, ...s.ledger],
          }));
          notify(id, 'Payout on the way', `${naira(amount)} is being sent to your bank. It usually arrives within minutes.`, '/earnings');
          return ok(undefined);
        }),

        // ---- admin ---------------------------------------------------------
        reviewSkill: ({ artisanId, workerId, categoryId, decision, quality, note }) => {
          if (!adminActor) return fail('Only Sleek staff can do this, from the admin console.');
          const cat = category(categoryId);
          const decide = (skills: SkillVerification[]) =>
            skills.map((s) => (s.categoryId === categoryId ? { ...s, status: decision, qualityScore: decision === 'approved' ? quality ?? 4 : undefined, reviewerNote: note, decidedAt: nowIso(), reviewedBy: adminActor!.name, postReview: decision === 'approved' ? ('confirmed' as const) : s.postReview, certificateProvided: s.certificateRequired ? decision === 'approved' : undefined } : s));
          if (workerId) patchArtisan(artisanId, (a) => ({ workers: a.workers.map((w) => (w.id === workerId ? { ...w, skills: decide(w.skills) } : w)) }));
          else patchArtisan(artisanId, (a) => ({ skills: decide(a.skills) }));
          const msg = { approved: `You are now verified for ${cat.name}.`, rejected: `Your ${cat.name} video was not approved. ${note}`, needs_more: `We need another ${cat.name} video. ${note}` }[decision];
          notify(artisanId, decision === 'approved' ? 'Skill verified' : 'Skill review update', msg, '/verify');
          let after = artisanById(artisanId);
          // Face check + approved proof of work opens the account: the first job or listing can start.
          if (decision === 'approved' && after && !after.activatedAt && allDone(artisanSteps(after))) {
            const at = nowIso();
            patchArtisan(artisanId, () => ({ activatedAt: at }));
            after = artisanById(artisanId);
            notify(artisanId, 'Your account is open', 'Take your first job. After that: your ID check, guarantor and any team or CAC details.', '/dashboard', 'verification');
          }
          sendEmail(after?.email, decision === 'approved' ? `${cat.name} approved` : `${cat.name}: review update`, `Hi ${after?.name.split(' ')[0]}, ${msg}${decision === 'approved' ? (after && readyForWork(after) ? ' You are now visible to customers and can receive jobs.' : ` Before you can receive jobs: ${after ? workBlockers(after).join('; ').toLowerCase() : ''}.`) : ''}`, artisanId);
          return ok(undefined);
        },
        reviewTradeRequest: ({ requestId, decision, name, description, group, risk, keywords = [], note }) => {
          if (!adminActor) return fail('Only Sleek staff can do this, from the admin console.');
          const req = get().tradeRequests.find((r) => r.id === requestId);
          if (!req) return fail('Request not found.');
          if (req.status !== 'in_review') return fail('This request has already been decided.');
          const at = nowIso();
          if (decision === 'rejected') {
            if (note.trim().length < 10) return fail('Tell the artisan why, in a sentence.');
            set((s) => ({ tradeRequests: s.tradeRequests.map((r) => (r.id === requestId ? { ...r, status: 'rejected', decidedAt: at, reviewedBy: adminActor!.name, reviewerNote: note.trim() } : r)) }));
            notify(req.artisanId, 'Trade not added', `${req.name}: ${note.trim()}`, '/verify', 'verification');
            return ok(undefined);
          }
          const n = name.trim().replace(/\s+/g, ' ');
          const d = description.trim().replace(/\s+/g, ' ');
          if (n.length < 3 || n.length > 40) return fail('Trade name: 3 to 40 characters.');
          if (d.length < 15 || d.length > 200) return fail('Description: 15 to 200 characters.');
          if (!CATEGORY_GROUPS.includes(group)) return fail('Choose a group.');
          const same = CATEGORIES.find((x) => x.name.toLowerCase() === n.toLowerCase());
          // An existing trade with the same name: verify the artisan for it instead of adding a copy.
          const cat = same ?? makeTrade(tradeIdFor(n), n, group, { risk });
          const kw = keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
          if (!same) {
            registerTrade(cat);
            registerTradeInfo(cat.id, d, kw);
            set((s) => ({ customTrades: [...s.customTrades, { category: cat, description: d, keywords: kw, requestId, approvedAt: at, approvedBy: adminActor!.name }] }));
          }
          const skill: SkillVerification = {
            categoryId: cat.id,
            status: 'approved',
            photos: req.photos,
            submittedAt: req.submittedAt,
            decidedAt: at,
            reviewedBy: adminActor.name,
            reviewerNote: note.trim() || undefined,
            qualityScore: 4,
            postReview: 'confirmed',
            certificateRequired: cat.risk === 'high',
            certificate: req.certificate,
            certificateProvided: cat.risk === 'high' ? !!req.certificate : undefined,
          };
          const upsert = (skills: SkillVerification[]) => [...skills.filter((k) => k.categoryId !== cat.id), skill];
          if (req.workerId) patchArtisan(req.artisanId, (x) => ({ workers: x.workers.map((w) => (w.id === req.workerId ? { ...w, skills: upsert(w.skills) } : w)) }));
          else patchArtisan(req.artisanId, (x) => ({ skills: upsert(x.skills) }));
          set((s) => ({ tradeRequests: s.tradeRequests.map((r) => (r.id === requestId ? { ...r, status: 'approved', decidedAt: at, reviewedBy: adminActor!.name, reviewerNote: note.trim() || undefined, categoryId: cat.id, name: n, description: d, group } : r)) }));
          notify(req.artisanId, `${cat.name} is live`, same ? `You’re verified for ${cat.name}.` : `Sleek added ${cat.name} to Sleek and verified you for it. Customers can now find and book you.`, '/verify', 'verification');
          return ok(cat.id);
        },
        startDisputeReview: (disputeId) => adminActor && set((s) => ({ disputes: s.disputes.map((d) => (d.id === disputeId && d.status === 'open' ? { ...d, status: 'under_review' } : d)) })),
        resolveDispute: (disputeId, outcome, artisanShare, note) => {
          if (!adminActor) return fail('Only Sleek staff can do this, from the admin console.');
          const d = get().disputes.find((x) => x.id === disputeId);
          const j = d && job(d.jobId);
          if (!d || !j) return fail('Dispute not found.');
          if (d.status === 'resolved') return fail('Already resolved.');
          if (note.trim().length < 10) return fail('Add a short explanation for both parties.');
          const a = artisanById(j.artisanId)!;
          const share = outcome === 'release_to_artisan' ? 1 : outcome === 'refund_customer' ? 0 : Math.min(1, Math.max(0, artisanShare));
          const escrow = Esc.resolveDisputeEscrow(j.escrow, share, isTrusted(a, Date.now()), nowIso(), rate());
          // Pay in parts: the part that was protected is now paid out or refunded (as on the server).
          const settled = (p: PayPart): PayPart => (p.status === 'held' ? { ...p, status: share > 0 ? 'released' : 'refunded', releasedAt: nowIso(), toArtisan: escrow.releasedToArtisan, commission: escrow.commission } : p);
          set((s) => ({ disputes: s.disputes.map((x) => (x.id === disputeId ? { ...x, status: 'resolved', resolution: { outcome, artisanShare: share, note: note.trim(), by: adminActor!.name, at: nowIso() } } : x)) }));
          patchJob(j.id, (x) => ({ status: 'resolved', escrow, payPlan: x.payPlan ? { ...x.payPlan, parts: x.payPlan.parts.map(settled) } : undefined, timeline: timeline(x, 'Dispute resolved by Sleek', 'admin') }));
          if (escrow.releasedToArtisan) set((s) => ({ ledger: [{ id: uid('led'), artisanId: a.id, jobId: j.id, type: 'escrow_release', amount: escrow.releasedToArtisan!, at: nowIso(), note: `Dispute resolution: ${j.title}` }, ...s.ledger] }));
          if (share < 0.5) patchArtisan(a.id, (x) => ({ stats: { ...x.stats, disputesLost: x.stats.disputesLost + 1 } }));
          else patchArtisan(a.id, (x) => ({ stats: { ...x.stats, completedJobs: x.stats.completedJobs + 1 } }));
          sys(j.id, `Dispute resolved by Sleek. Artisan receives ${naira(escrow.releasedToArtisan ?? 0)}; customer refunded ${naira(escrow.refundedToCustomer ?? 0)}. Note: ${note.trim()}`);
          notify(j.customerId, 'Dispute resolved', `Decision on “${j.title}”: ${note.trim().slice(0, 80)}`, `/dispute/${j.id}`);
          notify(a.id, 'Dispute resolved', `Decision on “${j.title}”: ${note.trim().slice(0, 80)}`, `/dispute/${j.id}`);
          return ok(undefined);
        },
        markViolationReviewed: (id) => adminActor && set((s) => ({ violations: s.violations.map((v) => (v.id === id ? { ...v, reviewed: true } : v)) })),

        // ---- services ------------------------------------------------------
        addToCart: (line) =>
          set((s) => {
            const existing = s.cart.find((l) => l.itemId === line.itemId);
            if (existing) return { cart: s.cart.map((l) => (l.itemId === line.itemId ? { ...l, ...line, qty: line.qty } : l)) };
            return { cart: [...s.cart, line] };
          }),
        updateCartLine: (itemId, p) => set((s) => ({ cart: s.cart.map((l) => (l.itemId === itemId ? { ...l, ...p } : l)) })),
        removeFromCart: (itemId) => set((s) => ({ cart: s.cart.filter((l) => l.itemId !== itemId) })),
        placeOrder: ({ deliverTo, jobId, address, method }) => single(`order:${me().userId}`, async () => {
          const userId = me().userId;
          if (!userId) return fail('Sign in first.');
          const lines = get().cart;
          if (!lines.length) return fail('Your cart is empty.');
          if (deliverTo === 'artisan') {
            const j = jobId && job(jobId);
            if (!j || !Esc.isLocationDisclosed(j)) return fail('Delivery to an artisan needs a funded job so we know where they will be.');
          }
          if (!address.trim()) return fail('Add a delivery address.');
          if (isSuspended(userId)) return fail(SUSPENDED);
          const unavailable = lines.find((l) => { const it = get().products.find((x) => x.id === l.itemId); return !it || it.status === 'unlisted' || sellerById(it.sellerId ?? '')?.suspended; });
          if (unavailable) return fail('Something in your cart is no longer available. Remove it and try again.');
          const totals = cartTotals(lines, get().products, get().sellers);
          const id = uid('ord');
          if (isOffline()) return fail(OFFLINE);
          const res = await payments.payOrder({ orderId: id, amount: totals.total, method });
          logProvider('payments', 'charge', `${providerInfo('payments').name}: ${method} payment of ${naira(totals.total)} for order #${id.slice(-6).toUpperCase()} ${res.ok ? 'succeeded' : 'failed'}`, res.ok);
          if (!res.ok) return fail(res.error!);
          const at = nowIso();
          const o: Order = { id, userId, lines, subtotal: totals.subtotal, deposit: totals.deposit, deliveryFee: totals.deliveryFee, total: totals.total, deliverTo, deliveryAddress: address, jobId, status: 'placed', placedAt: at, timeline: [{ at, label: 'Order placed and paid' }], eta: new Date(Date.now() + 3 * 3_600_000).toISOString() };
          set((s) => ({ orders: [o, ...s.orders], cart: [], products: s.products.map((p) => { const l = lines.find((x) => x.itemId === p.id); return l && p.kind === 'product' ? { ...p, stock: Math.max(0, p.stock - l.qty) } : p; }) }));
          logProvider('maps', 'route', `${providerInfo('maps').name}: delivery route planned to ${address.slice(0, 40)}`);
          notify(userId, 'Order placed', `Order #${id.slice(-6).toUpperCase()} — ${naira(totals.total)}. You’ll see your Sleek rider here once one accepts.`, `/orders/${id}`);
          for (const sid of [...new Set(lines.map((l) => get().products.find((x) => x.id === l.itemId)?.sellerId).filter(Boolean))] as ID[]) {
            notify(sellerById(sid)?.ownerId ?? sid, 'New order 🎉', `Order #${id.slice(-6).toUpperCase()}. Confirm and pack it for the Sleek rider.`, `/seller`, 'payments');
          }
          if (deliverTo === 'artisan' && jobId) {
            const j = job(jobId)!;
            notify(j.artisanId, 'Materials on the way', `The customer ordered materials for “${j.title}”, delivered to you.`, `/orders/${id}`);
            sys(jobId, 'The customer ordered materials from Sleek Services for this job. Delivery goes to the artisan.');
          }
          return ok(id);
        }),

        // ---- notifications ------------------------------------------------
        markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => (n.userId === s.session.userId ? { ...n, read: true } : n)) })),

        // ---- onboarding: guarantor, business registration, activation ----------
        setGuarantor: (g) => {
          const id = me().userId ?? '';
          const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
          if (!owner) return fail('Only professional accounts need a guarantor.');
          if (g.name.trim().split(/\s+/).length < 2) return fail('Enter the guarantor’s full name: first name and surname.');
          const d = g.phone.replace(/\D/g, '');
          if (!/^(0[789][01]\d{8}|234[789][01]\d{8})$/.test(d)) return fail('Enter the guarantor’s Nigerian mobile number.');
          if (d.slice(-10) === owner.phone.replace(/\D/g, '').slice(-10)) return fail('Your guarantor can’t use your own phone number.');
          if (namesMatch(owner.name, g.name)) return fail('You can’t be your own guarantor.');
          if (g.relationship.trim().length < 3) return fail('Choose how you know them.');
          if (g.occupation.trim().length < 3) return fail('Enter their occupation (what they do).');
          if (isMinor(owner) && g.relationship.trim() !== GUARDIAN_RELATIONSHIP) return fail('You’re under 18, so your guarantor must be your parent or legal guardian.');
          const usedBy = [...get().artisans, ...get().sellers, ...get().couriers].find((x) => x.id !== id && x.guarantor?.phone.replace(/\D/g, '').slice(-10) === d.slice(-10));
          if (usedBy) return fail('This person already guarantees another Sleek account. Choose someone else.');
          const guarantor: Guarantor = { name: g.name.trim(), phone: g.phone.trim(), relationship: g.relationship.trim(), occupation: g.occupation.trim(), status: 'pending', check: 'not_sent' };
          if (artisanById(id)) patchArtisan(id, () => ({ guarantor }));
          else if (courierById(id)) patchCourier(id, () => ({ guarantor }));
          else set((st) => ({ sellers: st.sellers.map((x) => (x.id === id ? { ...x, guarantor } : x)) }));
          const code = demoCode(`guar:${id}:${d}`);
          logProvider('sms', 'guarantor', `${providerInfo('sms').name}: guarantor confirmation SMS sent to •••• ${d.slice(-4)}`);
          return ok(code);
        },
        confirmGuarantor: (code) => {
          const id = me().userId ?? '';
          const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
          if (!owner?.guarantor) return fail('Add a guarantor first.');
          if (code.trim() !== demoCode(`guar:${id}:${owner.guarantor.phone.replace(/\D/g, '')}`)) return fail('That code is not correct. Ask your guarantor for the code we texted them.');
          patchGuarantor(id, (g) => ({ ...g, status: 'confirmed', confirmedAt: nowIso() }));
          issueGuarantorLink(id);
          return ok(undefined);
        },
        sendGuarantorLink: () => {
          const id = me().userId ?? '';
          const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
          if (!owner?.guarantor) return fail('Add a guarantor first.');
          if (owner.guarantor.status !== 'confirmed') return fail('Your guarantor must confirm the SMS code first.');
          if (owner.guarantor.check === 'verified') return fail('Your guarantor is already verified.');
          if (owner.guarantor.check === 'submitted') return fail('Your guarantor already sent their live check. The Sleek team is reviewing it.');
          return ok(issueGuarantorLink(id));
        },
        submitGuarantorCheck: async (token, input) => {
          const owner = findByGuarantorToken(get(), token);
          if (!owner?.guarantor) return fail('This link is not valid. Ask the person who named you for a new one.');
          const g = owner.guarantor;
          const bad = validateIdNumber(input.idType, input.idNumber);
          if (bad) return fail(bad);
          const clean = cleanIdNumber(input.idNumber);
          const photo = checkDocPhoto(await identityProvider.analyseDocPhoto({ uri: input.idPhotoUri, capturedInApp: input.capturedInApp }));
          if (!photo.ok) return fail(photo.problems.join(' '));
          const lookup = await identityProvider.lookupId({ idType: input.idType, number: clean, claimedName: input.statedName });
          if (!lookup.ok) return fail(lookup.error ?? 'We could not verify that ID.');
          const video = await identityProvider.analyseSkillVideo({ uri: input.videoUri, durationSec: input.videoSec, identityRef: token });
          const sub = { statedName: input.statedName.trim(), statedOccupation: input.statedOccupation.trim(), statedAddress: input.statedAddress.trim(), question: g.question ?? '', answer: input.answer.trim(), videoSec: input.videoSec, videoUri: input.videoUri, guardianConsent: input.guardianConsent, livenessPassed: video.livenessPassed, faceMatchScore: video.faceMatchScore, idType: input.idType, idLast4: clean.slice(-4), idPhotoUri: input.idPhotoUri, idPhotoOk: true };
          const problems = checkGuarantorSubmission(g, sub, Date.now(), isMinor(owner));
          if (problems.length) return fail(problems.join(' '));
          if (owner.phone.replace(/\D/g, '').slice(-10) === g.phone.replace(/\D/g, '').slice(-10) || namesMatch(owner.name, input.statedName)) return fail('A person can’t be their own guarantor.');
          patchGuarantor(owner.id, (x) => ({ ...x, check: 'submitted', submission: { ...sub, submittedAt: nowIso() } }));
          logProvider('identity', 'guarantor_check', `${providerInfo('identity').name}: guarantor live video (${input.videoSec}s, face match ${Math.round(video.faceMatchScore * 100)}%) and ${idSummary(input.idType, clean.slice(-4))} received for ${owner.name}`);
          notify(owner.id, 'Your guarantor sent their live check', 'The Sleek team reviews it within 24 hours. You’ll be told as soon as it’s decided.', '/verify', 'verification');
          for (const adm of adminIds()) notify(adm, 'Guarantor check to review (due in 24h)', `${g.name} for ${'businessName' in owner && owner.businessName ? owner.businessName : owner.name}`, undefined, 'verification');
          return ok(undefined);
        },
        adminReviewGuarantor: (userId, decision, note) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const owner = artisanById(userId) ?? sellerById(userId) ?? courierById(userId);
          if (!owner?.guarantor) return fail('No guarantor on this account.');
          if (decision === 'rejected' && note.trim().length < 5) return fail('Give a reason. The person is told it.');
          patchGuarantor(userId, (g) => ({ ...g, check: decision, reviewedAt: nowIso(), reviewedBy: r.value.name, reviewNote: note.trim() || undefined }));
          guarantorDecided(userId, decision, note.trim());
          return ok(undefined);
        },
        demoSleekReview: () => {
          const id = me().userId ?? '';
          const owner = artisanById(id) ?? sellerById(id) ?? courierById(id);
          if (!owner) return fail('Professional accounts only.');
          const done: string[] = [];
          const decide = (skills: SkillVerification[]) => skills.map((k) => (k.status === 'in_review' || k.status === 'submitted' ? (done.push(categoryName(k.categoryId)), { ...k, status: 'approved' as const, qualityScore: 4.5, decidedAt: nowIso(), reviewedBy: 'Sleek Verification (demo)', postReview: 'confirmed' as const }) : k));
          if (owner.role === 'artisan') patchArtisan(id, (a) => ({ skills: decide(a.skills), workers: a.workers.map((w) => ({ ...w, skills: decide(w.skills) })) }));
          if (owner.guarantor?.check === 'submitted') {
            patchGuarantor(id, (g) => ({ ...g, check: 'verified', reviewedAt: nowIso(), reviewedBy: 'Sleek Verification (demo)' }));
            guarantorDecided(id, 'verified', '');
            done.push('guarantor');
          }
          if (!done.length) return fail('Nothing is waiting for review. Send a skill video or get your guarantor to complete their live link first.');
          return ok(done.join(', '));
        },
        setBusinessRegistration: ({ cacNumber, notRegistered, serviceAreas, teamSize }) => {
          const id = me().userId ?? '';
          const cac = (cacNumber ?? '').trim();
          // Teams and sellers don't need CAC; only agencies do.
          const isTeam = artisanById(id)?.accountType === 'team' || !!sellerById(id);
          if (cac && !/^(RC|BN)?\s?\d{5,8}$/i.test(cac)) return fail('Enter a valid CAC number (e.g. RC 1234567), or leave it empty.');
          if (!isTeam && !notRegistered && !cac) return fail('Enter your CAC number (e.g. RC 1234567), or tick “Not registered yet”.');
          const sel = sellerById(id);
          if (sel) {
            // Sellers don't need a registered business: CAC is optional and never flagged.
            set((st) => ({ sellers: st.sellers.map((x) => (x.id === id ? { ...x, cacNumber: cac ? cac.toUpperCase() : undefined, cacPending: false } : x)) }));
            if (cac) logProvider('identity', 'cac_lookup', `CAC search (simulated): ${cac.toUpperCase()} found, name matches ${sel.businessName}`);
            return ok(undefined);
          }
          const a = artisanById(id);
          if (!a || a.accountType === 'individual') return fail('Team, agency and seller accounts only.');
          // Teams don't need CAC, so they are never flagged for not having it. Agencies are.
          patchArtisan(id, (x) => ({ business: { serviceAreas: serviceAreas?.length ? serviceAreas : x.business?.serviceAreas ?? [x.area], teamSize: teamSize ?? x.business?.teamSize ?? 1, cacNumber: cac ? cac.toUpperCase() : undefined, cacPending: isTeam ? false : notRegistered && !cac, completedOnboarding: true } }));
          if (cac) logProvider('identity', 'cac_lookup', `CAC search (simulated): ${cac.toUpperCase()} found, name matches ${a.businessName ?? a.name}`);
          return ok(undefined);
        },
        activateAccount: () => {
          const id = me().userId ?? '';
          const a = artisanById(id);
          const sel = sellerById(id);
          const cr = courierById(id);
          if (cr) {
            const st = courierSteps(cr);
            if (!allDone(st)) return fail(`Still to do: ${st.filter((x) => !x.done).map((x) => x.label.toLowerCase()).join(', ')}.`);
            patchCourier(id, () => ({ activatedAt: nowIso() }));
            const ready = readyForWork({ ...cr, activatedAt: nowIso() });
            sendEmail(cr.email, 'Your Sleek Delivery account is open', `Hi ${cr.name.split(' ')[0]}, your onboarding checks are done. ${ready ? 'Go online in the app to receive delivery requests.' : 'You can go online as soon as the Sleek team verifies your guarantor’s live check (within 24 hours).'} Sleek takes 20% of each delivery fee; you keep 80%.`, id);
            notify(id, ready ? 'You can start delivering' : 'Account open', ready ? 'Go online to receive delivery requests.' : 'Waiting for your guarantor’s live check to be verified.', '/rider', 'verification');
            return ok(undefined);
          }
          if (!a && !sel) return fail('Nothing to activate.');
          const steps = a ? artisanSteps(a) : sellerSteps(sel!);
          if (!allDone(steps)) return fail(`Still to do: ${steps.filter((x) => !x.done).map((x) => x.label.toLowerCase()).join(', ')}.`);
          const at = nowIso();
          if (a) patchArtisan(id, () => ({ activatedAt: at }));
          else set((st) => ({ sellers: st.sellers.map((x) => (x.id === id ? { ...x, activatedAt: at, storeLive: true } : x)) }));
          const email = a?.email ?? sel?.email;
          const u = (a ?? sel)!;
          const ready = readyForWork({ ...u, activatedAt: at } as Artisan | Seller);
          const waiting = workBlockers({ ...u, activatedAt: at } as Artisan | Seller).join('; ').toLowerCase();
          if (a && !ready) {
            const todo = todoList(proGateOf({ ...a, activatedAt: at }, get().jobs).todo);
            sendEmail(email, 'Your Sleek account is open', `Hi ${u.name.split(' ')[0]}, your face check passed and the Sleek team approved your proof of work. You can take your first job now. After that, finish: ${todo}. You get the Sleek Verified badge once it’s all done.`);
            notify(id, 'Your account is open', `Take your first job. After that, finish: ${todo}.`, '/dashboard', 'verification');
            return ok(undefined);
          }
          sendEmail(email, a ? 'Your Sleek account is open' : 'Your Sleek Services store is open', `Hi ${u.name.split(' ')[0]}, your onboarding checks are done and your ${a ? 'dashboard' : 'store'} is open. ${ready ? (a ? 'Go online to start receiving jobs.' : 'Your products are visible to customers.') : `You can set everything up now. You'll ${a ? 'receive jobs' : 'be visible to customers'} as soon as these are done: ${waiting}. The Sleek team decides every review within 24 hours.`}`, id);
          notify(id, a ? 'Your account is open' : 'Your store is open', ready ? (a ? 'Go online to start receiving jobs.' : 'Add products and start selling.') : `Before work: ${waiting}.`, a ? '/dashboard' : '/seller', 'verification');
          return ok(undefined);
        },

        // ---- upfront fees ----------------------------------------------------
        setArtisanFees: (categoryId, fees) => {
          const a = artisanById(me().userId ?? '');
          if (!a) return fail('Artisan accounts only.');
          for (const v of [fees.booking, fees.inspection ?? 0, fees.consultancy ?? 0]) {
            const err = validateFeeAmount(v, true);
            if (err) return fail(err);
          }
          if (fees.booking > 0 && fees.booking < 500) return fail('A booking fee should be at least ₦500, or ₦0 for no booking fee.');
          const caps = { ...DEFAULT_FEE_CAPS, ...get().platformConfig?.feeCaps };
          let byKind: TradeFees['byKind'];
          if (fees.byKind) {
            byKind = {};
            for (const [k, r] of Object.entries(fees.byKind) as [RequestKind, FeeRule][]) {
              if (!r) continue;
              const err = ruleError(r, caps);
              if (err) return fail(err);
              byKind[k] = r.type === 'none' ? { type: 'none', amount: 0 } : { type: r.type, amount: Math.round(r.amount), credit: !!r.credit };
            }
          }
          patchArtisan(a.id, (x) => ({ fees: { ...x.fees, [categoryId]: { booking: byKind ? 0 : Math.round(fees.booking), inspection: fees.inspection ? Math.round(fees.inspection) : undefined, consultancy: fees.consultancy ? Math.round(fees.consultancy) : undefined, byKind } } }));
          return ok(undefined);
        },
        acceptRequest: (jobId) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can accept.');
          if (j.status !== 'requested' || j.acceptedAt) return fail('This request is already answered.');
          const a = artisanById(j.artisanId)!;
          if (a.suspended) return fail(SUSPENDED);
          const at = nowIso();
          patchJob(jobId, (x) => ({ acceptedAt: at, timeline: timeline(x, `${a.businessName ?? a.name} accepted the request`, 'artisan') }));
          // Response speed is part of reliability in the ranking (rolling average, in minutes).
          const mins = Math.max(1, Math.round((Date.now() - new Date(j.createdAt).getTime()) / 60_000));
          patchArtisan(a.id, (x) => ({ stats: { ...x.stats, responseMinutes: x.stats.responseMinutes ? Math.round(x.stats.responseMinutes * 0.7 + mins * 0.3) : mins } }));
          const b = bookingFeeOf(j);
          const bl = b ? FEE_LABEL[b.type].toLowerCase() : '';
          sys(jobId, b ? `${a.businessName ?? a.name.split(' ')[0]} accepted. Pay the ${naira(b.amount)} ${bl} to open the chat.${b.credit ? ' It comes off the job price if you go ahead.' : ''}` : `${a.businessName ?? a.name.split(' ')[0]} accepted. The chat is open.`);
          notify(j.customerId, 'Request accepted', b ? `Pay the ${naira(b.amount)} ${bl} to start chatting about “${j.title}”.` : `Your artisan accepted “${j.title}”. Start chatting.`, b ? `/fee/${jobId}?feeId=${b.id}` : `/chat/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        requestFee: (jobId, type, amount) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can ask for this fee.');
          if (!chatOpen(j)) return fail('Accept the request first.');
          if (j.status !== 'requested' && j.status !== 'price_agreed' && j.status !== 'funded') return fail('This job can’t take new fees now.');
          if ((j.fees ?? []).some((f) => f.type === type && f.status !== 'refunded')) return fail(`You’ve already asked for a ${FEE_LABEL[type].toLowerCase()} on this job.`);
          try {
            const offerId = uid('off');
            const fee: JobFee = { id: uid('fee'), type, amount: Math.round(amount), status: 'negotiating', pool: Pool.propose(Pool.emptyPool(), 'artisan', Math.round(amount), offerId, nowIso()) };
            patchJob(jobId, (x) => ({ fees: [...(x.fees ?? []), fee], timeline: timeline(x, `Artisan asked for a ${naira(fee.amount)} ${FEE_LABEL[type].toLowerCase()}`, 'artisan') }));
            set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId, from: 'artisan', kind: 'fee', text: `${FEE_LABEL[type]}: ${naira(fee.amount)}`, at: nowIso(), feeId: fee.id, offerId }] }));
            notify(j.customerId, `${FEE_LABEL[type]} requested`, `${naira(fee.amount)} for “${j.title}”. Accept or counter in the chat.`, `/chat/${jobId}`, 'price_offers');
            engaged(jobId, 'artisan asked for a fee');
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },
        counterFee: (jobId, feeId, amount) => {
          const j = job(jobId);
          const party = j && myParty(j);
          const f = j?.fees?.find((x) => x.id === feeId);
          if (!j || !party || !f) return fail('Fee not found.');
          if (f.status !== 'negotiating') return fail('This fee is already agreed.');
          try {
            const offerId = uid('off');
            patchFee(jobId, feeId, (x) => ({ pool: Pool.propose(x.pool, party, Math.round(amount), offerId, nowIso()) }));
            set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId, from: party, kind: 'fee', text: `Counter: ${FEE_LABEL[f.type].toLowerCase()} ${naira(Math.round(amount))}`, at: nowIso(), feeId, offerId }] }));
            notify(party === 'customer' ? j.artisanId : j.customerId, 'Fee counter-offer', `${FEE_LABEL[f.type]}: ${naira(Math.round(amount))}`, `/chat/${jobId}`, 'price_offers');
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },
        acceptFee: (jobId, feeId) => {
          const j = job(jobId);
          const party = j && myParty(j);
          const f = j?.fees?.find((x) => x.id === feeId);
          if (!j || !party || !f) return fail('Fee not found.');
          try {
            const pool = Pool.accept(f.pool, party, nowIso());
            const amount = pool.locked!.amount;
            patchFee(jobId, feeId, () => ({ pool, amount, status: 'unpaid' }));
            patchJob(jobId, (x) => ({ timeline: timeline(x, `${FEE_LABEL[f.type]} agreed at ${naira(amount)}`, party) }));
            sys(jobId, `${FEE_LABEL[f.type]} agreed at ${naira(amount)}. The customer pays it into Sleek Protect Pay; it goes to the artisan when the ${f.type === 'inspection' ? 'inspection' : 'consultation'} is done.`);
            notify(party === 'customer' ? j.artisanId : j.customerId, 'Fee agreed', `${FEE_LABEL[f.type]}: ${naira(amount)}`, `/chat/${jobId}`, 'price_offers');
            return ok(undefined);
          } catch (e) {
            return fail((e as Error).message);
          }
        },
        payFee: (jobId, feeId, method) => single(`fee:${feeId}`, async () => {
          const j = job(jobId);
          const f = j?.fees?.find((x) => x.id === feeId);
          if (!j || myParty(j) !== 'customer') return fail('Only the customer can pay this fee.');
          if (!f || f.status !== 'unpaid') return fail('There’s nothing to pay for this fee.');
          if ((f.type === 'booking' || f.upfront) && !j.acceptedAt) return fail(`You pay the ${FEE_LABEL[f.type].toLowerCase()} once the artisan accepts.`);
          if (isOffline()) return fail(OFFLINE);
          const res = await payments.payOrder({ orderId: `fee_${feeId}`, amount: f.amount, method });
          logProvider('payments', 'charge', `${providerInfo('payments').name}: ${method} payment of ${naira(f.amount)} ${FEE_LABEL[f.type].toLowerCase()} ${res.ok ? 'protected in Sleek Protect Pay' : 'failed'}`, res.ok);
          if (!res.ok) return fail(res.error ?? 'Payment failed. You have not been charged.');
          const at = nowIso();
          patchFee(jobId, feeId, () => ({ status: 'held', paidAt: at, reference: res.reference }));
          patchJob(jobId, (x) => ({ timeline: timeline(x, `${FEE_LABEL[f.type]} of ${naira(f.amount)} paid into Sleek Protect Pay`, 'customer') }));
          sys(jobId, f.type === 'booking' ? `Booking fee paid: ${naira(f.amount)} is protected in Sleek Protect Pay. The chat is open.` : `${FEE_LABEL[f.type]} paid: ${naira(f.amount)} is protected in Sleek Protect Pay until the ${f.type === 'inspection' ? 'inspection' : 'consultation'} is done.${f.upfront ? ' The chat is open.' : ''}`);
          notify(j.customerId, `${FEE_LABEL[f.type]} protected`, `${naira(f.amount)} is in Sleek Protect Pay.${f.upfront || f.type === 'booking' ? ' The chat is open.' : ''}`, `/chat/${jobId}`, 'escrow');
          notify(j.artisanId, `${FEE_LABEL[f.type]} paid`, f.type === 'booking' ? `The customer paid your booking fee for “${j.title}”. The chat is open.` : `${naira(f.amount)} for “${j.title}” is protected until you mark it done.${f.upfront ? ' The chat is open.' : ''}`, `/chat/${jobId}`, 'payments');
          return ok(undefined);
        }),
        markFeeDone: (jobId, feeId) => {
          const j = job(jobId);
          const f = j?.fees?.find((x) => x.id === feeId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can do this.');
          if (!f || f.type === 'booking' || f.status !== 'held') return fail('There’s no paid fee waiting for this.');
          if (f.type === 'inspection') patchJob(jobId, (x) => ({ inspectedAt: nowIso() }));
          sys(jobId, f.type === 'inspection' ? 'The artisan has inspected the problem. Next: agree the price for the work.' : 'The consultation is done. Next: agree the price for the work.');
          releaseFee(jobId, feeId, `${f.type === 'inspection' ? 'inspection' : 'consultation'} done`);
          notify(j.customerId, f.type === 'inspection' ? 'Inspection done' : 'Consultation done', `Agree the price for “${j.title}” next.`, `/chat/${jobId}`, 'job_progress');
          return ok(undefined);
        },
        sendMaterials: (jobId, lines) => {
          const j = job(jobId);
          if (!j || myParty(j) !== 'artisan') return fail('Only the artisan can send a materials list.');
          if (!chatOpen(j)) return fail('Accept the request first.');
          const clean = lines.map((l) => ({ name: l.name.trim(), qty: Math.max(1, Math.round(l.qty || 1)), note: l.note?.trim() || undefined })).filter((l) => l.name.length >= 2);
          if (!clean.length) return fail('Add at least one item.');
          if (clean.some((l) => !moderateMessage(`${l.name} ${l.note ?? ''}`).allowed)) return fail('Items can’t include phone numbers, links or contact details.');
          patchJob(jobId, (x) => ({ materials: clean, timeline: timeline(x, `Artisan listed ${clean.length} material${clean.length === 1 ? '' : 's'} to buy`, 'artisan') }));
          set((st) => ({ messages: [...st.messages, { id: uid('msg'), jobId, from: 'artisan', kind: 'materials', text: `Materials needed (${clean.length})`, at: nowIso(), materials: clean }] }));
          notify(j.customerId, 'Materials list', `Your artisan listed ${clean.length} item${clean.length === 1 ? '' : 's'} for “${j.title}”. Sleek can order them for you.`, `/chat/${jobId}`, 'orders');
          engaged(jobId, 'artisan sent a materials list');
          return ok(undefined);
        },
        verifyCustomer: async (input) => {
          const c = get().customers.find((x) => x.id === me().userId);
          if (!c) return fail('Customer accounts only.');
          const bad = validateIdNumber(input.idType, input.number);
          if (bad) return fail(bad);
          const clean = cleanIdNumber(input.number);
          if ((c.identity?.failedAttempts ?? 0) >= MAX_VERIFICATION_FAILURES) return fail('Verification is locked after 3 failed attempts. Talk to Support to finish it.');
          const h = input.idType === 'ng_nin' ? hashNIN(clean) : hashNIN(`${input.idType}:${clean}`);
          const used = get().customers.some((x) => x.id !== c.id && x.identity?.ninHash === h);
          const failC = (msg: string) => {
            set((st) => ({ customers: st.customers.map((x) => (x.id === c.id ? { ...x, identity: { ...(x.identity ?? emptyIdentity()), nin: 'failed', failedAttempts: (x.identity?.failedAttempts ?? 0) + 1 } } : x)) }));
            logProvider('identity', 'id_lookup', `${providerInfo('identity').name}: customer ID check failed`, false);
            return fail(msg);
          };
          if (used) return failC('This ID is already linked to another Sleek customer account. One person, one account.');
          if (!namesMatch(c.name, input.name)) return failC(`The name on the ID must match your account name (${c.name}).`);
          const photo = checkDocPhoto(await identityProvider.analyseDocPhoto({ uri: input.docPhotoUri, capturedInApp: input.capturedInApp }));
          if (!photo.ok) return fail(photo.problems.join(' '));
          const r = await identityProvider.lookupId({ idType: input.idType, number: clean, claimedName: input.name });
          if (!r.ok) return failC(r.error ?? 'ID check failed.');
          set((st) => ({ customers: st.customers.map((x) => (x.id === c.id ? { ...x, identity: { ...(x.identity ?? emptyIdentity()), nin: 'passed', idType: input.idType, idCountry: input.country, ninLast4: clean.slice(-4), ninHash: h, fullNameOnRecord: r.fullName, verifiedAt: nowIso(), docPhotoOk: true } } : x)) }));
          logProvider('identity', 'id_lookup', `${providerInfo('identity').name}: customer ${idSummary(input.idType, clean.slice(-4))} verified, name matches`);
          notify(c.id, 'Account verified', 'You can now book verified artisans on Sleek.', '/home', 'system');
          return ok(undefined);
        },

        // ---- support ---------------------------------------------------------
        openTicket: ({ subject, category: cat, text, jobId, orderId, language }) => {
          const lang: Lang = language ?? get().settings.language ?? 'en';
          const s0 = me();
          if (!s0.userId || s0.role === 'admin') return fail('Sign in first.');
          if (subject.trim().length < 4) return fail('Add a short subject.');
          if (text.trim().length < 10) return fail('Tell us a bit more (at least 10 characters).');
          const at = nowIso();
          const t: SupportTicket = {
            id: uid('tk'),
            userId: s0.userId,
            userRole: s0.role as SupportTicket['userRole'],
            subject: subject.trim(),
            category: cat,
            jobId,
            orderId,
            status: 'open',
            priority: cat === 'safety' ? 'urgent' : cat === 'payment' ? 'high' : 'normal',
            messages: [
              { id: uid('tm'), from: 'user', text: text.trim(), at },
              { id: uid('tm'), from: 'system', text: supportCopy(lang, '', subject.trim(), cat === 'safety').received, at },
            ],
            language: lang,
            createdAt: at,
            updatedAt: at,
          };
          set((st) => ({ tickets: [t, ...st.tickets] }));
          for (const adm of adminIds()) notify(adm, `New support ticket (${t.priority})`, `${nameOf(s0.userId)}: ${t.subject}`, undefined, 'system');
          // Demo: an agent picks it up shortly. In production a real agent replies from the admin console.
          setTimeout(() => {
            const cur = get().tickets.find((x) => x.id === t.id);
            if (!cur || cur.messages.some((m) => m.from === 'agent')) return;
            const agent = supportAgent(lang);
            const reply = { id: uid('tm'), from: 'agent' as const, name: agent, text: supportCopy(lang, nameOf(s0.userId!).split(' ')[0], t.subject, false).firstReply, at: nowIso() };
            set((st) => ({ tickets: st.tickets.map((x) => (x.id === t.id ? { ...x, messages: [...x.messages, reply], assignedTo: agent, updatedAt: reply.at } : x)) }));
            notify(s0.userId!, 'Sleek Support replied', t.subject, `/support/${t.id}`, 'system');
          }, 4000);
          return ok(t.id);
        },
        replyTicket: (ticketId, text) => {
          const t = get().tickets.find((x) => x.id === ticketId);
          if (!t || t.userId !== me().userId) return fail('Ticket not found.');
          if (text.trim().length < 1) return fail('Write a message.');
          const at = nowIso();
          set((st) => ({ tickets: st.tickets.map((x) => (x.id === ticketId ? { ...x, status: 'open', updatedAt: at, messages: [...x.messages, { id: uid('tm'), from: 'user', text: text.trim(), at }] } : x)) }));
          return ok(undefined);
        },
        closeTicket: (ticketId) => {
          const t = get().tickets.find((x) => x.id === ticketId);
          if (!t || t.userId !== me().userId) return fail('Ticket not found.');
          set((st) => ({ tickets: st.tickets.map((x) => (x.id === ticketId ? { ...x, status: 'resolved', updatedAt: nowIso() } : x)) }));
          return ok(undefined);
        },

        // ---- sellers ---------------------------------------------------------
        addProduct: (p) => {
          const sel = myShop();
          if (!sel) return fail('Seller accounts only.');
          if (sel.suspended) return fail(SUSPENDED);
          if (!sel.storeLive) return fail('Verify your identity first. Your store opens as soon as it passes.');
          // Listing always needs the ID, matched to the face check. It's the owner's ID: one check counts everywhere.
          const pro = sel.ownerId ? artisanById(sel.ownerId) : undefined;
          const ownerIdentity = sel.ownerId ? (pro?.identity ?? get().customers.find((x) => x.id === sel.ownerId)?.identity) : sel.identity;
          if (!idChecked(ownerIdentity)) return fail(LIST_NEEDS_ID);
          // A professional's listing is a transaction: after their first one (a job or a listing), the rest of their checks come first.
          if (pro && !readyForWork(pro) && proTransactions(pro, get().jobs) >= STARTER_TRANSACTIONS) return fail(PRO_LOCKED(proGateOf(pro, get().jobs).todo));
          if (p.name.trim().length < 3) return fail('Give the product a clear name.');
          if (!(p.price >= 100)) return fail('Set a price of at least ₦100.');
          if (!(p.stock >= 1)) return fail('Stock must be at least 1.');
          if (!p.photo) return fail('Add a photo of the item, so customers can see what they’re getting.');
          const m = moderateMessage(`${p.name} ${p.description}`);
          if (!m.allowed) return fail('Listings can’t include phone numbers, emails, links or social handles.');
          const item: ServiceItem = { id: uid(p.kind === 'rental' ? 'r' : 'p'), kind: p.kind, name: p.name.trim(), group: p.group, icon: p.kind === 'rental' ? 'cube-outline' : 'pricetag-outline', price: Math.round(p.price), unit: p.unit.trim() || (p.kind === 'rental' ? 'day' : 'each'), description: p.description.trim(), vendor: sel.businessName, vendorArea: `${sel.area}, ${sel.city}`, stock: Math.round(p.stock), deposit: p.kind === 'rental' ? Math.round(p.deposit ?? 0) : undefined, relatedCategoryIds: [], sellerId: sel.id, status: 'live', photo: p.photo };
          set((st) => ({ products: [item, ...st.products] }));
          if (pro && !readyForWork(pro)) {
            patchArtisan(pro.id, (a) => ({ listingsMade: (a.listingsMade ?? 0) + 1 }));
            starterNudges(pro.id);
          }
          logProvider('vision', 'scan', `${providerInfo('vision').name}: listing photo scanned, no contact details`);
          return ok(item.id);
        },
        updateProduct: (id, p) => {
          const sel = myShop();
          const it = get().products.find((x) => x.id === id);
          if (!sel || !it || it.sellerId !== sel.id) return fail('Product not found.');
          if (p.description && !moderateMessage(p.description).allowed) return fail('Listings can’t include contact details.');
          set((st) => ({ products: st.products.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
          return ok(undefined);
        },
        sellerConfirmOrder: (orderId) => {
          const sel = myShop();
          const o = get().orders.find((x) => x.id === orderId);
          if (!sel || !o) return fail('Order not found.');
          if (o.status !== 'placed') return fail('This order is already confirmed.');
          set((st) => ({ orders: st.orders.map((x) => (x.id === orderId ? { ...x, status: 'confirmed', confirmedAt: nowIso(), timeline: [...x.timeline, { at: nowIso(), label: `${sel.businessName} packed your order. Finding a Sleek rider` }] } : x)) }));
          for (const cr of get().couriers.filter((x) => x.online && readyForWork(x))) notify(cr.id, 'New delivery request', `Pickup at ${sel.businessName}, ${sel.area}. Delivery fee ${naira(feeSplit(o.deliveryFee, rate(), 'delivery_fee').toArtisan)} for you.`, '/rider', 'orders');
          notify(o.userId, 'Order confirmed', `${sel.businessName} packed order #${orderId.slice(-6).toUpperCase()}.`, `/orders/${orderId}`, 'payments');
          return ok(undefined);
        },
        startDelivering: () => {
          const uid0 = me().userId ?? '';
          const existing = get().couriers.find((x) => x.ownerId === uid0);
          const cu = get().customers.find((x) => x.id === uid0);
          const ar = artisanById(uid0);
          const owner = cu ?? ar;
          if (!owner) return fail('Sign in first.');
          if (owner.suspended) return fail(SUSPENDED);
          if (existing) {
            set({ session: { ...get().session, userId: existing.id, role: 'rider' } });
            return ok(existing.id);
          }
          // Age was checked at sign-up; riders follow the same 16+ rules.
          const tooYoung = owner.dateOfBirth ? ageProblem('rider', owner.dateOfBirth) : undefined;
          if (tooYoung) return fail(tooYoung);
          const rid = `rider_${uid0}`;
          const cr: Courier = {
            id: rid,
            role: 'rider',
            ownerId: uid0,
            name: owner.name,
            phone: owner.phone,
            email: owner.email ?? '',
            area: owner.area,
            city: owner.city,
            joinedAt: nowIso(),
            dateOfBirth: owner.dateOfBirth,
            // The owner's own identity: one ID check per person counts everywhere.
            identity: ar ? ar.identity : cu?.identity ?? emptyIdentity(),
            guarantor: ar?.guarantor,
            payoutAccount: ar?.payoutAccount,
            online: false,
            avatarColor: ar?.avatarColor ?? '#0284C7',
            rating: 5,
            deliveries: 0,
          };
          set((st) => ({ couriers: [...st.couriers, cr], session: { ...st.session, userId: rid, role: 'rider' } }));
          notify(rid, 'Deliver with Sleek', idChecked(cr.identity) ? 'Add your vehicle and a guarantor to start delivering.' : 'Verify your ID, then add your vehicle and a guarantor to start delivering.', '/verify', 'verification');
          return ok(rid);
        },
        backToAccount: () => {
          const cr = courierById(me().userId ?? '');
          if (!cr?.ownerId) return;
          const role = get().customers.some((x) => x.id === cr.ownerId) ? 'customer' : 'artisan';
          set({ session: { ...get().session, userId: cr.ownerId, role } });
        },
        openShop: (name) => {
          const uid0 = me().userId ?? '';
          const existing = myShop();
          if (existing) return ok(existing.id);
          const cu = get().customers.find((x) => x.id === uid0);
          const ar = artisanById(uid0);
          const owner = cu ?? ar;
          if (!owner) return fail('Sign in first.');
          if (owner.suspended) return fail(SUSPENDED);
          const at = nowIso();
          const shop: Seller = {
            id: `shop_${uid0}`,
            role: 'seller',
            ownerId: uid0,
            name: owner.name,
            businessName: name?.trim() || (ar?.businessName ?? `${owner.name.split(' ')[0]}’s shop`),
            phone: owner.phone,
            email: owner.email ?? '',
            area: owner.area,
            city: owner.city,
            joinedAt: at,
            // The owner's own identity: listing needs their ID check (done once, it counts everywhere).
            identity: ar ? ar.identity : cu!.identity ?? emptyIdentity(),
            storeLive: true,
            avatarColor: ar?.avatarColor ?? '#0EA5E9',
            payoutAccount: ar?.payoutAccount,
            activatedAt: at,
          };
          set((st) => ({ sellers: [...st.sellers, shop] }));
          notify(uid0, 'Your shop is open', idChecked(owner.identity) ? 'List anything to sell or rent on Sleek Services. Buyers pay through Sleek Protect Pay.' : 'Verify your ID to start listing. It’s matched to your face check and counts everywhere on Sleek.', '/seller');
          return ok(shop.id);
        },
        setSellerDeliveryFee: (amount) => {
          const sel = myShop();
          if (!sel) return fail('Only sellers can set a delivery fee.');
          const err = validateFeeAmount(amount, true);
          if (err) return fail(err);
          set((st) => ({ sellers: st.sellers.map((x) => (x.id === sel.id ? { ...x, deliveryFee: Math.round(amount) } : x)) }));
          return ok(undefined);
        },
        setSellerPayoutAccount: (acct) => set((st) => ({ sellers: st.sellers.map((x) => (x.id === st.session.userId ? { ...x, payoutAccount: acct } : x)), couriers: st.couriers.map((x) => (x.id === st.session.userId ? { ...x, payoutAccount: acct } : x)) })),

        logProvider: (provider, action, summary, okFlag = true) => logProvider(provider, action, summary, okFlag),

        // ---- delivery partners ------------------------------------------------
        setVehicle: (v) => {
          const cr = courierById(me().userId ?? '');
          if (!cr) return fail('Delivery partner accounts only.');
          if (isMinor(cr) && v.type !== 'bicycle') return fail('Delivery partners under 18 can deliver by bicycle only. Motorbikes, cars and vans need an adult driver’s licence.');
          if (!/^[A-Z]{2,3}[\s-]?\d{2,3}[\s-]?[A-Z]{2,3}$/i.test(v.plate.trim()) && v.type !== 'bicycle') return fail('Enter a valid Nigerian plate number, e.g. LSR 412 KJ.');
          if (v.type !== 'bicycle' && v.licence.trim().length < 6) return fail('Enter your driver’s licence number.');
          patchCourier(cr.id, () => ({ vehicle: { type: v.type, plate: v.plate.trim().toUpperCase(), licence: v.licence.trim().toUpperCase() } }));
          logProvider('identity', 'licence_check', `Driver’s licence check (simulated): ${v.licence.trim().toUpperCase()} valid for ${cr.name}`);
          return ok(undefined);
        },
        setCourierOnline: (online) => {
          const cr = courierById(me().userId ?? '');
          if (!cr) return fail('Delivery partner accounts only.');
          if (online && (!cr.activatedAt || cr.suspended)) return fail(cr.suspended ? SUSPENDED : 'Finish verification first.');
          if (online && !readyForWork(cr)) return fail(`You can go online once: ${workBlockers(cr).join('; ').toLowerCase()}.`);
          patchCourier(cr.id, () => ({ online }));
          return ok(undefined);
        },
        acceptDelivery: (orderId) => {
          const cr = courierById(me().userId ?? '');
          const o = get().orders.find((x) => x.id === orderId);
          if (!cr || !o) return fail('Delivery not found.');
          if (!cr.online) return fail('Go online first.');
          if (o.rider) return fail('Another rider already took this delivery.');
          if (o.status !== 'confirmed') return fail('This order isn’t ready for pickup yet.');
          if (get().orders.some((x) => x.rider?.id === cr.id && (x.status === 'confirmed' || x.status === 'dispatched'))) return fail('Finish your current delivery first.');
          const rider = { id: cr.id, name: cr.name, phone: cr.phone, bike: cr.vehicle?.type === 'van' ? 'Van' : cr.vehicle?.type === 'car' ? 'Car' : cr.vehicle?.type === 'bicycle' ? 'Bicycle' : 'Motorbike', plate: cr.vehicle?.plate ?? '', rating: cr.rating };
          const at = nowIso();
          set((st) => ({ orders: st.orders.map((x) => (x.id === orderId ? { ...x, rider, riderAuto: false, assignedAt: at, timeline: [...x.timeline, { at, label: `${cr.name} accepted and is heading to pick it up` }] } : x)) }));
          notify(o.userId, 'Rider assigned', `${cr.name} (${rider.plate}) is picking up order #${orderId.slice(-6).toUpperCase()}.`, `/orders/${orderId}`, 'orders');
          logProvider('maps', 'route', `${providerInfo('maps').name}: pickup route planned for ${cr.name}`);
          return ok(undefined);
        },
        markPickedUp: (orderId) => {
          const cr = courierById(me().userId ?? '');
          const o = get().orders.find((x) => x.id === orderId);
          if (!cr || !o || o.rider?.id !== cr.id) return fail('This isn’t your delivery.');
          if (o.status !== 'confirmed') return fail('Already picked up.');
          const at = nowIso();
          set((st) => ({ orders: st.orders.map((x) => (x.id === orderId ? { ...x, status: 'dispatched', pickedUpAt: at, timeline: [...x.timeline, { at, label: `${cr.name} picked up your order and is on the way` }] } : x)) }));
          notify(o.userId, 'Your rider is on the way', `${cr.name} picked up order #${orderId.slice(-6).toUpperCase()}.`, `/orders/${orderId}`, 'orders');
          return ok(undefined);
        },
        markDelivered: (orderId) => {
          const cr = courierById(me().userId ?? '');
          const o = get().orders.find((x) => x.id === orderId);
          if (!cr || !o || o.rider?.id !== cr.id) return fail('This isn’t your delivery.');
          if (o.status !== 'dispatched') return fail('Pick it up first.');
          const at = nowIso();
          const { toArtisan: earned } = feeSplit(o.deliveryFee, rate(), 'delivery_fee');
          // Each seller earns their sales minus Sleek's commission (product and rental lines; rental deposits are refundable, not sales).
          const saleLines: LedgerEntry[] = [];
          for (const [sellerId, sale] of orderSalesBySeller(o, get().products)) {
            const { toArtisan } = feeSplit(sale.products, rate(), 'product');
            const { toArtisan: rent } = feeSplit(sale.rentals, rate(), 'rental');
            if (toArtisan + rent > 0) saleLines.push({ id: uid('led'), artisanId: sellerId, type: 'sale', amount: toArtisan + rent, at, note: `Order #${orderId.slice(-6).toUpperCase()}` });
          }
          set((st) => ({
            orders: st.orders.map((x) => (x.id === orderId ? { ...x, status: 'delivered', deliveredAt: at, timeline: [...x.timeline, { at, label: 'Delivered' }] } : x)),
            ledger: [...(earned > 0 ? [{ id: uid('led'), artisanId: cr.id, type: 'delivery_fee' as const, amount: earned, at, note: `Delivery #${orderId.slice(-6).toUpperCase()}` }] : []), ...saleLines, ...st.ledger],
          }));
          for (const l of saleLines) notify(l.artisanId, 'Sale paid', `${naira(l.amount)} for order #${orderId.slice(-6).toUpperCase()} is in your earnings.`, '/seller', 'payments');
          patchCourier(cr.id, (x) => ({ deliveries: x.deliveries + 1 }));
          notify(o.userId, 'Order delivered', `Order #${orderId.slice(-6).toUpperCase()} was delivered.`, `/orders/${orderId}`, 'orders');
          return ok(undefined);
        },

        // ---- admin console -----------------------------------------------------
        adminSetSuspended: (userId, suspended, reason) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          if (suspended && reason.trim().length < 5) return fail('Give a reason (at least 5 characters).');
          const why = suspended ? reason.trim() : undefined;
          const found = !!(get().customers.find((c) => c.id === userId) || artisanById(userId) || sellerById(userId) || courierById(userId));
          if (!found) return fail('User not found.');
          set((st) => ({
            customers: st.customers.map((c) => (c.id === userId ? { ...c, suspended, suspendedReason: why } : c)),
            artisans: st.artisans.map((a) => (a.id === userId ? { ...a, suspended, suspendedReason: why, online: suspended ? false : a.online } : a)),
            sellers: st.sellers.map((x) => (x.id === userId ? { ...x, suspended, suspendedReason: why } : x)),
            couriers: st.couriers.map((x) => (x.id === userId ? { ...x, suspended, suspendedReason: why, online: suspended ? false : x.online } : x)),
          }));
          notify(userId, suspended ? 'Account suspended' : 'Account restored', suspended ? `Reason: ${why}. Open Help to talk to Support.` : 'Your Sleek account is active again.', '/help', 'system');
          return ok(undefined);
        },
        adminSetIdentityReview: (userId, review, reason, workerId) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const sel = sellerById(userId);
          const a = artisanById(userId);
          if (!sel && !a) return fail('User not found.');
          const upd = (i: IdentityVerification) => ({ ...i, postReview: review });
          if (sel) set((st) => ({ sellers: st.sellers.map((x) => (x.id === userId ? { ...x, identity: upd(x.identity), storeLive: review === 'revoked' ? false : x.identity.faceMatch === 'passed' } : x)) }));
          else if (workerId) patchArtisan(userId, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, identity: upd(w.identity) } : w)) }));
          else patchArtisan(userId, (x) => ({ identity: upd(x.identity), online: review === 'revoked' ? false : x.online }));
          const email = sel?.email ?? a?.email;
          if (review === 'confirmed') sendEmail(email, 'Your Sleek verification is confirmed', 'Our Trust team reviewed your identity checks. Everything is in order.', userId);
          if (review === 'revoked') {
            notify(userId, 'Verification revoked', `Reason: ${reason}. You can’t take new jobs or orders until this is resolved.`, '/help', 'verification');
            sendEmail(email, 'Action needed: your Sleek verification', `Our Trust team could not confirm your identity. Reason: ${reason}. Reply in the app’s Help section to resolve it.`, userId);
          }
          return ok(undefined);
        },
        adminSetSkillReview: (artisanId, categoryId, review, reason, workerId) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const a = artisanById(artisanId);
          if (!a) return fail('Artisan not found.');
          const upd = (skills: SkillVerification[]) => skills.map((k) => (k.categoryId === categoryId ? { ...k, postReview: review, status: review === 'revoked' ? ('rejected' as const) : k.status === 'rejected' && review !== 'pending' ? ('approved' as const) : review === 'pending' && k.status === 'rejected' ? ('approved' as const) : k.status, reviewerNote: review === 'revoked' ? reason : k.reviewerNote } : k));
          if (workerId) patchArtisan(artisanId, (x) => ({ workers: x.workers.map((w) => (w.id === workerId ? { ...w, skills: upd(w.skills) } : w)) }));
          else patchArtisan(artisanId, (x) => ({ skills: upd(x.skills) }));
          const cat = category(categoryId);
          if (review === 'revoked') {
            notify(artisanId, `${cat.name} verification revoked`, `Reason: ${reason}. Record a new video from Verification.`, '/verify', 'verification');
            sendEmail(a.email, `Your ${cat.name} verification was revoked`, `Our Trust team reviewed your video. Reason: ${reason}. You can record a new one in the app.`, artisanId);
          } else if (review === 'confirmed') sendEmail(a.email, `${cat.name}: review complete`, `Our Trust team reviewed your ${cat.name} video. You’re all set.`, artisanId);
          return ok(undefined);
        },
        adminSetProductStatus: (productId, status, reason) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const it = get().products.find((x) => x.id === productId);
          if (!it) return fail('Product not found.');
          set((st) => ({ products: st.products.map((x) => (x.id === productId ? { ...x, status } : x)) }));
          if (it.sellerId) notify(it.sellerId, status === 'unlisted' ? 'Listing hidden by Sleek' : 'Listing restored', `${it.name}${status === 'unlisted' ? ` — ${reason}` : ''}`, '/seller', 'system');
          return ok(undefined);
        },
        adminReplyTicket: (ticketId, text) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const t = get().tickets.find((x) => x.id === ticketId);
          if (!t) return fail('Ticket not found.');
          if (text.trim().length < 2) return fail('Write a reply.');
          const at = nowIso();
          const name = `${r.value.name.split(' ')[0]} (Sleek Support)`;
          set((st) => ({ tickets: st.tickets.map((x) => (x.id === ticketId ? { ...x, status: 'waiting_on_you', assignedTo: x.assignedTo ?? name, updatedAt: at, messages: [...x.messages, { id: uid('tm'), from: 'agent', name, text: text.trim(), at }] } : x)) }));
          notify(t.userId, 'Sleek Support replied', t.subject, `/support/${t.id}`, 'system');
          return ok(undefined);
        },
        adminSetTicketStatus: (ticketId, status) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          set((st) => ({ tickets: st.tickets.map((x) => (x.id === ticketId ? { ...x, status, updatedAt: nowIso(), messages: [...x.messages, { id: uid('tm'), from: 'system', text: status === 'resolved' ? 'Ticket marked as resolved.' : 'Ticket reopened.', at: nowIso() }] } : x)) }));
          return ok(undefined);
        },
        adminSetConfig: (p) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          if (p.commissionRate !== undefined && !(p.commissionRate >= 0 && p.commissionRate <= 0.5)) return fail('Commission must be between 0% and 50%.');
          if (p.feeCaps && Object.values(p.feeCaps).some((v) => !(v! >= 500))) return fail('Each fee limit must be at least ₦500.');
          set((st) => ({ platformConfig: { ...DEFAULT_CONFIG, ...st.platformConfig, ...p } }));
          return ok(undefined);
        },
        adminRefundJob: (jobId, reason) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const j = job(jobId);
          if (!j) return fail('Job not found.');
          if (j.escrow.state !== 'held' && j.escrow.state !== 'frozen') return fail('Nothing is in Sleek Protect Pay for this job.');
          if (reason.trim().length < 5) return fail('Give a reason.');
          settleFeesOnClose(jobId, 'refunded by Sleek', 'admin'); // a protected fee goes back in full too
          patchJob(jobId, (x) => ({ status: 'cancelled', live: undefined, payPlan: x.payPlan ? { ...x.payPlan, parts: x.payPlan.parts.map((pp) => (pp.status === 'held' ? { ...pp, status: 'refunded' as const } : pp)) } : undefined, escrow: { ...x.escrow, state: 'refunded', refundedToCustomer: x.escrow.amount, releasedToArtisan: 0, commission: 0, releasedAt: nowIso() }, cancellation: { by: 'admin', reason: reason.trim(), at: nowIso(), refundAmount: x.escrow.amount, artisanCompensation: 0 } as Job['cancellation'], timeline: timeline(x, `Refunded in full by Sleek: ${reason.trim()}`, 'admin') }));
          logProvider('payments', 'refund', `${providerInfo('payments').name}: refund of ${naira(j.escrow.amount)} sent to the customer`);
          sys(jobId, `Sleek refunded ${naira(j.escrow.amount)} to the customer. Reason: ${reason.trim()}`);
          notify(j.customerId, 'Refund sent', `${naira(j.escrow.amount)} for “${j.title}” is on its way back to you.`, `/job/${jobId}`, 'payments');
          notify(j.artisanId, 'Job cancelled by Sleek', `“${j.title}”: ${reason.trim()}`, `/job/${jobId}`);
          return ok(undefined);
        },
        adminArrival: (jobId, action, note) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const j = job(jobId);
          if (!j?.arrival) return fail('No arrival check on this job.');
          if (j.arrival.clearedAt) return fail('This arrival is already cleared.');
          if (j.status !== 'funded') return fail('The job isn’t waiting to start.');
          if (note.trim().length < 5) return fail('Note what you checked with both sides.');
          if (action === 'let_start') {
            clearArrival(jobId, 'support', note.trim());
          } else {
            const code = makeDoorCode();
            const faceLock = j.arrival.lockReason === 'face' || j.arrival.lockReason === 'not_them';
            patchJob(jobId, (x) => ({ arrival: { ...x.arrival!, code, wrongCodes: 0, lockedAt: undefined, lockReason: undefined, codeSentAt: undefined, selfie: faceLock ? undefined : x.arrival!.selfie }, timeline: timeline(x, `Sleek support sent a new door code: ${note.trim()}`, 'admin') }));
            sendDoorCode(jobId, true);
            notify(j.artisanId, 'Try the arrival check again', faceLock ? 'Sleek support reset your check. Take a new selfie in good light, then enter the new door code.' : 'Sleek support sent the customer a new door code. Ask for it and enter it.', `/arrive/${jobId}`, 'job_progress');
          }
          const al = j.arrival.alertId;
          if (al) set((st) => ({ safetyAlerts: st.safetyAlerts.map((x) => (x.id === al ? { ...x, status: 'resolved', handledBy: r.value.name, handledAt: nowIso() } : x)) }));
          return ok(undefined);
        },
        adminDecideNoShowAppeal: (jobId, decision, note) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const j = job(jobId);
          const ap = j?.noShow?.appeal;
          if (!j || !ap) return fail('No appeal on this job.');
          if (ap.status !== 'open') return fail('This appeal is already decided.');
          if (note.trim().length < 10) return fail('Explain the decision in a sentence: both sides see it.');
          const n = j.noShow!;
          const returned = decision === 'reversed' ? n.feeToArtisan + n.tripToArtisan : 0;
          // Held money goes straight back; only what was already paid to the artisan comes out of their earnings.
          const debit = decision === 'reversed' ? noShowReversalDebit(n) : 0;
          const payout = n.payout && decision === 'reversed' && n.payout.status === 'held' ? { ...n.payout, status: 'returned' as const } : n.payout;
          patchJob(jobId, (x) => ({ noShow: { ...x.noShow!, payout, appeal: { ...ap, status: decision, decidedAt: nowIso(), by: r.value.name, note: note.trim(), returned } }, timeline: timeline(x, decision === 'reversed' ? `Sleek upheld the customer’s appeal: ${naira(returned)} returned` : 'Sleek kept the no-show decision', 'admin') }));
          if (decision === 'reversed') {
            if (debit > 0) set((st) => ({ ledger: [{ id: uid('led'), artisanId: j.artisanId, jobId, type: 'no_show_reversal', amount: -debit, at: nowIso(), note: `No-show appeal upheld: ${j.title}` }, ...st.ledger] }));
            if (returned > 0) logProvider('payments', 'refund', `${providerInfo('payments').name}: ${naira(returned)} returned to the customer (no-show appeal)`);
            notify(j.customerId, 'Appeal upheld', `${naira(returned)} is on its way back to you. ${note.trim()}`, `/no-show/${jobId}`, 'payments');
            notify(j.artisanId, 'No-show reversed', `Sleek upheld the customer’s appeal on “${j.title}”. ${debit > 0 ? `${naira(debit)} comes back out of your earnings.` : 'The money that was on hold goes back to the customer.'} ${note.trim()}`, `/job/${jobId}`, 'payments');
          } else {
            releaseNoShow(jobId, 'appeal not upheld');
            notify(j.customerId, 'Appeal not upheld', `The no-show on “${j.title}” stands. ${note.trim()}`, `/no-show/${jobId}`, 'job_progress');
            notify(j.artisanId, 'No-show confirmed', `Sleek checked the proof and the no-show on “${j.title}” stands.`, `/job/${jobId}`, 'job_progress');
          }
          return ok(undefined);
        },
        adminSetOrderStatus: (orderId, status, reason) => {
          const r = requireAdmin();
          if (!r.ok) return r;
          const o = get().orders.find((x) => x.id === orderId);
          if (!o) return fail('Order not found.');
          set((st) => ({ orders: st.orders.map((x) => (x.id === orderId ? { ...x, status, timeline: [...x.timeline, { at: nowIso(), label: status === 'cancelled' ? `Cancelled by Sleek: ${reason}. Refund sent.` : `Updated by Sleek: ${status}` }] } : x)) }));
          if (status === 'cancelled') logProvider('payments', 'refund', `${providerInfo('payments').name}: order refund of ${naira(o.total)}`);
          notify(o.userId, status === 'cancelled' ? 'Order cancelled and refunded' : 'Order updated', `Order #${orderId.slice(-6).toUpperCase()}`, `/orders/${orderId}`, 'payments');
          return ok(undefined);
        },

        // ---- ugent ----------------------------------------------------------
        queueUgentRequest: (action, args, summary) => {
          const r: UgentRequest = { id: uid('ug'), userId: me().userId!, action, args, summary, status: 'pending', createdAt: nowIso(), expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() };
          set((s) => ({ ugentRequests: [r, ...s.ugentRequests] }));
          notify(r.userId, 'Ugent needs your confirmation', summary, '/ugent');
          return r;
        },
        decideUgentRequest: (id, decision, result, error) =>
          set((s) => ({ ugentRequests: s.ugentRequests.map((r) => (r.id === id ? { ...r, status: error ? 'failed' : decision, decidedAt: nowIso(), result, error } : r)) })),
      };
    },
    {
      name: 'sleek-store',
      version: 20,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { hydrated, network, ...rest } = s;
        // The 800 directory artisans are generated the same way every time: only save the ones that changed.
        const out = Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as State;
        return { ...out, artisans: s.artisans.filter((a) => !PRISTINE.has(a)), reviews: s.reviews.filter((r) => !PRISTINE.has(r)) };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        if (!p.artisans) return { ...current, ...p };
        const have = new Set(p.artisans.map((a) => a.id));
        const haveReview = new Set((p.reviews ?? []).map((r) => r.id));
        return { ...current, ...p, artisans: [...p.artisans, ...directoryArtisans().filter((d) => !have.has(d.id))], reviews: [...(p.reviews ?? []), ...directoryReviews().filter((r) => !haveReview.has(r.id))] };
      },
      onRehydrateStorage: () => (state) => {
        // Trades Sleek approved from "Other" join the list again on every launch.
        for (const t of state?.customTrades ?? []) {
          registerTrade(t.category);
          registerTradeInfo(t.category.id, t.description, t.keywords);
        }
        useStore.setState({ hydrated: true });
      },
      // v1 → v2 re-seeded demo data (new history, favourites, referrals). v2 → v3 keeps all data and maps the
      // old System/Light/Dark setting onto the White (default) / Blue / Black themes.
      migrate: (old, version) => {
        const prev = (old ?? {}) as Partial<State>;
        const oldMode = prev.settings?.themeMode as string | undefined;
        const themeMode = oldMode === 'light' ? 'blue' : oldMode === 'dark' ? 'black' : oldMode === 'white' || oldMode === 'black' || oldMode === 'blue' ? oldMode : 'white';
        // v6 → v7 (400 trades, 36 states, guarantor live checks, Sleek team reviews): fresh demo data, same settings.
        if (version < 11) return { ...initialData(), onboarded: !!prev.onboarded, settings: { ...initialData().settings, ...prev.settings, themeMode } } as unknown as State;
        // v3 → v4: Sleek Services sellers, support tickets, provider log, platform settings. Admins sign in to the console, not the app.
        const fresh = initialData();
        const session = prev.session?.role === 'admin' ? {} : prev.session;
        const jobs = version < 4 ? fresh.jobs.concat((prev.jobs ?? []).filter((j) => !fresh.jobs.some((f) => f.id === j.id))) : prev.jobs;
        const SEED_IDS = new Set(seedArtisans().map((a) => a.id));
        // v12 → v13: no online/offline switch any more (everyone not suspended is visible) and the new demo teams and agencies.
        const artisans =
          version < 13 && prev.artisans
            ? [...prev.artisans.map((a) => (a.suspended ? a : { ...a, online: true })), ...fresh.artisans.filter((x) => SEED_IDS.has(x.id) && !prev.artisans!.some((a) => a.id === x.id))]
            : prev.artisans;
        // v15 adds the demo fee rules (per kind of request) and a big job paid in parts.
        // v16: the in-person check is gone, so its old data is dropped.
        const artisans15 = (
          version < 15 && artisans ? artisans.map((a) => (DEMO_FEE_RULES[a.id] ? { ...a, fees: fresh.artisans.find((f) => f.id === a.id)?.fees ?? a.fees } : a)) : artisans
        )?.map((a) => {
          const { marketCheck: _gone, ...rest } = a as Artisan & { marketCheck?: unknown };
          return rest as Artisan;
        });
        // v17: the events agency also leads the new Event setup & management package.
        const artisans17 = version < 17 && (artisans15 ?? prev.artisans) ? (artisans15 ?? prev.artisans)!.map((a: Artisan) => (a.id === 'art_eventhub' ? { ...a, skills: fresh.artisans.find((f) => f.id === a.id)?.skills ?? a.skills, startingPrices: fresh.artisans.find((f) => f.id === a.id)?.startingPrices ?? a.startingPrices } : a)) : artisans15;
        const jobs14 = version < 15 && jobs ? [...fresh.jobs.filter((f) => !jobs.some((j) => j.id === f.id)), ...jobs] : jobs;
        const messages14 = version < 15 && prev.messages ? [...prev.messages, ...fresh.messages.filter((f) => !prev.messages!.some((m) => m.id === f.id))] : prev.messages;
        // v18: paid jobs waiting to start get a door code for the arrival check, plus the two arrival demo cases.
        const DEMO_ARRIVAL = ['job_dm_k7q2rx', 'job_dm_p4w9ns'];
        const jobs18 = jobs14 && version < 18 ? [...withDoorCodes(jobs14), ...fresh.jobs.filter((f) => DEMO_ARRIVAL.includes(f.id) && !jobs14.some((j) => j.id === f.id))] : jobs14;
        const alerts18 = version < 18 && prev.safetyAlerts ? [...fresh.safetyAlerts.filter((a) => a.kind === 'arrival_check'), ...prev.safetyAlerts] : prev.safetyAlerts;
        const messages18 = version < 18 && messages14 ? [...messages14, ...fresh.messages.filter((m) => m.jobId === 'job_dm_p4w9ns')] : messages14;
        // v19: Chef and Culinary Specialist trades, a demo chef, the events agency's kitchen skills, catering kit on Sleek Services.
        const artisans19 =
          version < 19 && artisans17
            ? [...artisans17.map((a: Artisan) => (a.id === 'art_eventhub' ? { ...a, skills: fresh.artisans.find((f) => f.id === a.id)?.skills ?? a.skills, startingPrices: fresh.artisans.find((f) => f.id === a.id)?.startingPrices ?? a.startingPrices } : a)), ...fresh.artisans.filter((f) => f.id === 'art_bayo' && !artisans17.some((a: Artisan) => a.id === f.id))]
            : artisans17;
        // v20: face-first checks. Customers who verified an ID already did the face check; demo teams and agencies get their business details.
        const artisans20 =
          version < 20 && artisans19
            ? artisans19.map((a: Artisan) => {
                const f = fresh.artisans.find((x) => x.id === a.id);
                return f?.business && !a.business?.completedOnboarding && a.accountType !== 'individual' ? { ...a, business: { ...f.business, ...a.business, completedOnboarding: true } } : a;
              })
            : artisans19;
        const customers20 =
          version < 20 && prev.customers
            ? prev.customers.map((c) => (c.identity?.nin === 'passed' && c.identity.liveness !== 'passed' ? { ...c, identity: { ...c.identity, liveness: 'passed' as const } } : c))
            : prev.customers;
        const CATERING = ['r_burners', 'r_pots', 'r_coolers', 'p_food_packs'];
        return { ...fresh, ...prev, ...(artisans20 ? { artisans: artisans20 } : {}), ...(customers20 ? { customers: customers20 } : {}), jobs: jobs18, ...(alerts18 ? { safetyAlerts: alerts18 } : {}), ...(messages18 ? { messages: messages18 } : {}), session, couriers: prev.couriers ?? fresh.couriers, sellers: (prev.sellers ?? fresh.sellers).map((x: Seller) => (x.deliveryFee === undefined ? { ...x, deliveryFee: fresh.sellers.find((f) => f.id === x.id)?.deliveryFee ?? 0 } : x)), products: prev.products ? [...prev.products, ...fresh.products.filter((f) => (version < 13 || (version < 19 && CATERING.includes(f.id))) && !prev.products!.some((x) => x.id === f.id))] : fresh.products, tickets: prev.tickets ?? fresh.tickets, emails: prev.emails ?? [], providerLog: prev.providerLog ?? [], platformConfig: { ...DEFAULT_CONFIG, ...prev.platformConfig, ...(version < 12 ? { protectionDays: DEFAULT_CONFIG.protectionDays } : {}) }, settings: { ...fresh.settings, ...prev.settings, themeMode } } as unknown as State;
      },
    },
  ),
);

// ---------------------------------------------------------------------------
// Selectors & derived helpers
// ---------------------------------------------------------------------------

/** Product and rental sales in an order, per seller (naira). Deposits are excluded: they are refunded. */
export function orderSalesBySeller(o: Pick<Order, 'lines'>, items: ServiceItem[]): Map<string, { products: number; rentals: number }> {
  const out = new Map<string, { products: number; rentals: number }>();
  for (const l of o.lines) {
    const it = items.find((x) => x.id === l.itemId);
    if (!it?.sellerId) continue;
    const r = out.get(it.sellerId) ?? { products: 0, rentals: 0 };
    if (it.kind === 'rental') r.rentals += it.price * l.qty * (l.rentalDays ?? 1);
    else r.products += it.price * l.qty;
    out.set(it.sellerId, r);
  }
  return out;
}

/**
 * Cart totals. Each seller sets their own delivery fee (Section 1a: Sleek sets no prices).
 * An order from several sellers adds each seller's fee once.
 */
export function cartTotals(lines: CartLine[], items: ServiceItem[] = useStore.getState().products, sellers: Seller[] = useStore.getState().sellers) {
  let subtotal = 0;
  let deposit = 0;
  const sellerIds = new Set<string>();
  for (const l of lines) {
    const it = items.find((x) => x.id === l.itemId);
    if (!it) continue;
    if (it.sellerId) sellerIds.add(it.sellerId);
    if (it.kind === 'rental') {
      subtotal += it.price * l.qty * (l.rentalDays ?? 1);
      deposit += (it.deposit ?? 0) * l.qty;
    } else subtotal += it.price * l.qty;
  }
  const deliveryFee = [...sellerIds].reduce((t, id) => t + (sellers.find((x) => x.id === id)?.deliveryFee ?? 0), 0);
  return { subtotal, deposit, deliveryFee, total: subtotal + deposit + deliveryFee };
}

export function useCurrentUser(): User | undefined {
  return useStore((s) => {
    const { userId, role } = s.session;
    if (!userId) return undefined;
    if (role === 'customer') return s.customers.find((c) => c.id === userId);
    if (role === 'artisan') return s.artisans.find((a) => a.id === userId);
    if (role === 'seller') return s.sellers.find((a) => a.id === userId);
    if (role === 'rider') return s.couriers.find((a) => a.id === userId);
    return undefined;
  });
}

export function useMyCourier(): Courier | undefined {
  return useStore((s) => (s.session.role === 'rider' ? s.couriers.find((a) => a.id === s.session.userId) : undefined));
}

export function useMySeller(): Seller | undefined {
  return useStore((s) => (s.session.role === 'seller' ? s.sellers.find((a) => a.id === s.session.userId) : undefined));
}

/** The signed-in user's Sleek Services shop, whatever their account type (seller, customer, artisan, team, agency). */
export function useMyShop(): Seller | undefined {
  return useStore((s) => s.sellers.find((a) => a.id === s.session.userId || (!!a.ownerId && a.ownerId === s.session.userId)));
}

/** The person whose identity is being verified: an artisan (or one of their workers) or a seller. */
export function useVerifiable(workerId?: string): { name: string; identity: IdentityVerification; kind: 'artisan' | 'worker' | 'seller' | 'customer' } | undefined {
  const session = useStore((s) => s.session);
  const seller = useStore((s) => (s.session.role === 'seller' ? s.sellers.find((a) => a.id === s.session.userId) : undefined));
  const artisan = useStore((s) => s.artisans.find((x) => x.id === s.session.userId));
  const customer = useStore((s) => s.customers.find((x) => x.id === s.session.userId));
  if (session.role === 'seller') return seller ? { name: seller.name, identity: seller.identity, kind: 'seller' } : undefined;
  if (customer) return { name: customer.name, identity: customer.identity ?? emptyIdentity(), kind: 'customer' };
  if (!artisan) return undefined;
  const w = workerId ? artisan.workers.find((x) => x.id === workerId) : undefined;
  return w ? { name: w.name, identity: w.identity, kind: 'worker' } : { name: artisan.name, identity: artisan.identity, kind: 'artisan' };
}

/** Item lookup from the live catalogue (sellers can add, edit and unlist items). */
export function useProduct(id?: string): ServiceItem | undefined {
  return useStore((s) => s.products.find((x) => x.id === id));
}

/** True when the signed-in account has been suspended by Sleek. */
export function useIsSuspended(): { suspended: boolean; reason?: string } {
  const u = useStore((s) => {
    const id = s.session.userId;
    return s.customers.find((c) => c.id === id) ?? s.artisans.find((a) => a.id === id) ?? s.sellers.find((x) => x.id === id) ?? s.couriers.find((x) => x.id === id);
  });
  return { suspended: !!u?.suspended, reason: u?.suspendedReason };
}

export function useMyArtisan(): Artisan | undefined {
  return useStore((s) => (s.session.role === 'artisan' ? s.artisans.find((a) => a.id === s.session.userId) : undefined));
}

export function useMyCustomer(): Customer | undefined {
  return useStore((s) => (s.session.role === 'customer' ? s.customers.find((c) => c.id === s.session.userId) : undefined));
}

export function useJob(id?: string): Job | undefined {
  return useStore((s) => s.jobs.find((j) => j.id === id));
}

export function useUnreadCount(): number {
  return useStore((s) => s.notifications.filter((n) => n.userId === s.session.userId && !n.read).length);
}

export function balanceOf(ledger: LedgerEntry[], artisanId: string): number {
  return ledger.filter((l) => l.artisanId === artisanId).reduce((sum, l) => sum + l.amount, 0);
}

// When the admin console (or another tab) changes the shared demo data, reload it here.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === 'sleek-store') void useStore.persist.rehydrate();
  });
}
