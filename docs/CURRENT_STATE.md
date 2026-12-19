# Sleek: current state (beta)

Written 28 November 2026 against branch `claude/sleek-artisan-marketplace-app-pwem54` (commit `1667371`), as Section 0 of the master build prompt. It compares what is in the repo today with that prompt.

## 1. Summary

Sleek has two well-tested halves that **are not yet connected**:

- **The mobile app** (Expo / React Native) covers almost every screen a customer, an artisan, a team/agency and an admin need. It runs entirely on a local demo store (Zustand + AsyncStorage + seed data). It never calls the API.
- **The API** (Fastify + Postgres) implements the core trust rules for real: OTP login, jobs, price agreement, Paystack escrow with verified webhooks, release, refunds, disputes, payouts, chat screening, reviews, safety alerts, referrals and an Ugent gateway. Its payment adapter has not been run against a real Paystack test account.

Both halves share one rules layer (`src/domain`), so the app and the server cannot disagree about escrow, screening, availability or ranking.

Measured against the master prompt, the biggest gaps are:

1. The app is not wired to the API.
2. There are no zones, matching offers, quotes with a breakdown, booking fee, arrival state or live tracking.
3. Business rules are hard-coded constants, not admin settings.
4. Money is whole naira with no currency code.
5. The admin is a role inside the mobile app, not a separate, locked-down console.
6. Photos and voice notes are not screened (there are no voice notes yet).
7. Production has no logging, monitoring or general rate limiting.

## 2. Stack

| Layer | What is used |
| --- | --- |
| Mobile app | Expo SDK 58, React Native 0.88, React 19, expo-router (file routes in `src/app`), TypeScript 6 |
| App state | Zustand with `persist` to AsyncStorage (store version 3, with migrations) |
| Rules layer | `src/domain/*.ts`: pure TypeScript with no I/O, shared by the app and the server |
| Backend | Node 20+, Fastify 5, zod validation, `pg` (no ORM), `tsx` runtime, own HS256 JWT |
| Database | PostgreSQL 16. Plain SQL migrations in `server/migrations` (001, 002) |
| Payments | `server/src/providers/payments.ts`: `PaystackGateway` (written, untested against Paystack) and `MockGateway` |
| Identity / SMS / storage | Interfaces with mock implementations only (`providers/identity.ts`, `sms.ts`, `storage.ts`) |
| Background work | In-process scheduler, run every minute under a Postgres advisory lock (`server/src/scheduler.ts`) |
| Hosting | `server/Dockerfile` only. There is no CI, no infrastructure-as-code and no staging definition |
| Web preview | `expo export --platform web` with `EXPO_PUBLIC_DEMO=1` (demo data, simulated camera) |
| AI services | None external. Chat screening and the Ugent intent parser (`src/ugent/parser.ts`) are rule-based |

## 3. Folder map

```
src/
  app/          expo-router screens (customer, artisan, admin, team, chat, job, escrow, verify, ...)
  components/   UI kit (ui.tsx), job parts, maps placeholder, feedback, logo
  domain/       the business rules plus tests (escrow, pricePool, moderation, ranking, availability,
                verification, trust, timeline, protection, payouts, referrals, tips, ...)
  store/        the Zustand store: the whole demo backend in the client
  data/         seed data, categories (60 trades)
  i18n/         English plus Nigerian Pidgin
  services/     client-side payment and identity adapters (mocks)
  ugent/        Ugent intent parser and actions
  theme/        White / Black / Blue themes
server/
  src/app.ts    every route (no separate routes folder; src/routes is empty)
  src/services/ jobs, artisans, features, admin, agent (Ugent), misc (orders, media)
  src/providers payments, identity, sms, storage
  migrations/   001_init.sql, 002_features.sql
  test/         integration tests against a real Postgres
docs/           ARCHITECTURE, BACKEND_CONTRACT, BRAND, UGENT
```

## 4. What exists

### Data model (server)

Domain objects are stored as **JSONB documents** that mirror `src/domain/types.ts`. Indexed columns are added only for what gets filtered or locked.

| Table | Holds |
| --- | --- |
| `users` | Customers, artisans and admins, in one table with a `role` column |
| `otps` | OTP codes |
| `jobs` | Jobs (`customer_id` and `artisan_id` are both required, so an artisan is chosen at creation) |
| `messages` | Chat messages |
| `violations` | Blocked off-app attempts |
| `disputes`, `reviews`, `customer_reviews` | Disputes, reviews of artisans, artisans' reviews of customers |
| `notifications` | In-app notifications |
| `ledger` | Append-only artisan money ledger; a unique `(job_id, type)` index stops double release |
| `payments` | Every PSP charge, refund and transfer, keyed by reference (this makes webhooks idempotent) |
| `payouts`, `orders` | Artisan payouts; Sleek Services orders |
| `media` | Who uploaded what, for which purpose, and when |
| `liveness_sessions` | Identity liveness sessions |
| `agent_requests` | Ugent confirmation requests |
| `audit_log` | Admin and system actions |
| `safety_alerts`, `referrals`, `guarantee_claims` | Safety button alerts, referrals, Sleek Protection claims |
| `admin_notes` | Staff notes on users and jobs |

### Job lifecycle (today)

`requested → price_agreed → funded → in_progress → proof_submitted → completed`

Side branches: `disputed → resolved`, `cancelled`, `declined`. The transitions are enforced on the server by the domain functions, and every job carries an in-document `timeline` array.

### Features that work end to end on the server (with tests)

- **Login and sessions:** phone OTP login, with limits on codes per hour and on wrong attempts. The `devCode` shortcut is disabled in production.
- **Price agreement:** the "Price Pool". Either side can offer or counter; only the other side can accept; once locked, the price cannot change.
- **Escrow funding:** a Paystack checkout. The webhook's HMAC-SHA512 signature is checked, the charge is **re-verified with Paystack**, and the amount is checked against the locked price. Funding takes a row lock and re-checks capacity; if someone else took the slot, the payment is refunded automatically.
- **Address privacy:** the address is hidden from the artisan until escrow is funded (`jobView`).
- **Release:** on approval, or by auto-release after 24, 48 or 72 hours depending on job size. A commission of 10% (8% for Trusted artisans) is written to the ledger.
- **Cancellation, refunds and disputes:** cancellation quotes and refunds. Disputes take evidence and a response, and an admin resolves them as release, refund or a split.
- **Payouts:** Paystack transfers to an account whose name matches the verified identity. A failed transfer credits the money back.
- **Chat screening:** catches phone numbers in digits, spaced, dotted, lookalike-letter and number-word forms (English, Yoruba, Igbo and Hausa words). It also catches emails including "at gmail dot com", links, handles, call or WhatsApp requests, off-app payment, and numbers **split across messages**. After 5 blocked attempts in 30 days the account is suspended automatically.
- **After the job:** two-way reviews, tips, "more time" requests, the safety button (alerts admin), a trusted contact, referrals, and Sleek Protection claims (7 days, ₦50k cap).
- **Ugent gateway:** scoped agent tokens that can be revoked, a tool list, and confirmation requests that expire after 30 minutes.
- **Admin endpoints:** metrics, verification queue, disputes, safety alerts, violations, suspensions and notes.

### App-only features (demo store, no server yet)

- Onboarding.
- Identity verification UI: NIN, randomised liveness challenges, and per-skill in-app video with a face-match gate.
- Team/agency accounts with workers.
- Availability with a 30-minute travel buffer.
- Ranking and search.
- Sleek Services shop and rentals.
- Favourites, rebooking, history, earnings, payout settings, notification settings, insights.
- Offline banner and a chat outbox.
- Three themes, English and Pidgin.
- Controlled uploads: camera only, no gallery.

### Tests

| Suite | Result |
| --- | --- |
| App (`npm test`, jest) | 4 suites, **122 tests passing** |
| Server (`cd server && npm test`, real Postgres) | **29 tests passing** |
| Type checks (`tsc --noEmit`, app and server) | Clean |
| Secrets scan of the full git history (live and test API keys, private keys, cloud and GitHub tokens) | **Nothing found** |

## 5. Half-built

| Area | State |
| --- | --- |
| App ↔ API | Not connected. `src/store/index.ts` (1,239 lines) re-implements the backend locally. `docs/BACKEND_CONTRACT.md` maps store actions to endpoints, but there is no API client. |
| Paystack | The adapter is complete on paper but has not been run against a Paystack test account. |
| Identity / KYC | `MockIdentity` only. The provider has not been chosen. |
| SMS | `ConsoleSms` only. Push notifications are in-app records only (no Expo push). |
| Media | `MockStorage`. Uploads record metadata, but no files are stored. |
| Admin | Admin screens live **inside the mobile app** (`src/app/admin`, `safety-queue`, `trust-safety`, `review-skill`, `resolve`). The server has 14 admin routes under `/v1/admin`. |
| Maps | `NearbyMap` is a schematic placeholder. `docs/ARCHITECTURE.md` says "no maps SDK" on purpose. |
| Seeds | The server seed loads the app's demo dataset. There is no demo **zone**, because zones don't exist yet. |

## 6. Missing compared with the master prompt

Grouped by section. A ✱ marks items where the current behaviour **conflicts** with the prompt, so a decision is needed (see section 9).

- **§3 Data model:** no Zone, ConfigSetting, feature flags, Quote / QuoteChangeRequest, EscrowHold (as its own record), Refund (as its own record), SkillProof (as its own table), VerificationRecord, Guarantor, PriceRange, ScreeningResult, GoLiveSession, LocationPing, TrackingSession, JobPhoto (with stages), SupportTicket, FraudSignal, Plan / Subscription / PlanVisit, Partner, Promo, AdminUser / AdminRole, or job event log table.
  - ✱ Money is whole naira with no currency column. The prompt wants kobo plus a currency code.
- **§4 State machine:**
  - States that don't exist yet: `matching`, `quoted`, `artisan_en_route` (only an "en-route" ping exists), `arrived`, `payout_released`, `quote_change_requested`, `artisan_no_show`, `customer_no_show`.
  - Our `funded` maps to `payment_held` and `proof_submitted` to `awaiting_confirmation`.
  - Before-photos are not required to start.
- **§5.1 Zones:** none. `users.city` is free text, and there is no waitlist.
- **§5.2 Onboarding:**
  - ✱ Skills are proven by an automated in-app video gate. There is no timed assessment, quiz, portfolio review, probation, guarantor, digital ID card or QR verification page.
  - The badge levels differ: today they are Identity Verified, per-skill Verified, Trusted and Team/Agency.
- **§5.3 Booking:**
  - ✱ The customer picks an artisan directly (`artisan_id` is required).
  - There is no upfront fee, no Go Live voice assistant and no landmark field.
  - Price ranges are only artisans' "starting prices".
- **§5.3a Screening:**
  - Text screening is strong.
  - Missing: voice notes and their transcription, photo OCR/classification, a review queue for borderline items, appeals, and configurable thresholds.
  - ✱ Phone numbers are **never** shared, even after payment. The prompt unlocks both numbers at `payment_held`.
- **§5.4 Matching:** ranking exists (`ranking.ts`, `matching.ts`). Missing: offers to artisans with an acceptance timeout, fallback, an ops alert when nobody is matched, time-to-match metrics, and logging of matching features and outcomes.
- **§5.5 Quotes:** ✱ the Price Pool is a single number. There is no labour/materials breakdown, no fixed-price jobs and no mid-job quote change with a top-up.
- **§5.6 Payments:**
  - ✱ Funds sit in Sleek's own Paystack balance and are paid out with `source: 'balance'`. The prompt says Sleek must not hold customer funds itself.
  - There is no booking fee, no virtual-account bank transfer flow, no second provider and no daily reconciliation.
- **§5.7 Payouts:** manual, triggered by the artisan. There is no automatic same-day payout on completion and no cooling-off when payout details change.
- **§5.8 Guarantee:** ✱ "Sleek Protection" (7 days, ₦50k cap) exists. There is no 20%-of-commission reserve ledger and no "redo with another artisan".
- **§5.9 / 5.10 Safety and tracking:**
  - The safety button, trusted contact, gender preference and en-route ping exist.
  - There is no live two-way map tracking, no arrival check-in with a distance check, no "meet me here" and no lateness detection.
  - The emergency button shows no emergency numbers, and the trusted contact has no live share link.
- **§5.11 Cancellations:** ✱ the fee depends on time to start (≥24h free, otherwise 10% to the artisan), not on the job's stage. There are no no-show states.
- **§5.12 Photos:** proof of work exists. There is no stage tagging (before/during/after), no requirement for before-photos, and no marketing-consent flag.
- **§5.13 Ratings:** two-way ratings exist. They are not blind: neither side should see the other's rating until both are in.
- **§5.14 Disputes:** exist. Missing: chat attached automatically as evidence, a dispute window from config, SLA timers and a written playbook.
- **§5.15 Support:** a help screen only. No tickets and no WhatsApp link.
- **§5.16 Fraud:** only the off-app suspension rule exists. No device fingerprint, FraudSignal queue, promo velocity rules or collusion signals.
- **§5.17 Offline:** a chat outbox and network banner exist. Check-ins, photos and status changes are not queued, there is no idempotency key on mutating endpoints, and there is no SMS fallback.
- **§5.18 Languages:** English and Pidgin exist. Yoruba, Igbo and Hausa are "coming soon". No speech-to-text.
- **§5.19 Legal and privacy:** export and delete entry points exist in Settings. Missing: versioned terms with recorded acceptance, retention jobs, and a privacy-request workflow.
- **§5.20 Analytics:** `/v1/admin/metrics` returns basic counts. No event pipeline, no GMV vs revenue split, no funnels.
- **§5.21 Engineering:** no CI, monitoring, alerting, structured production logs, backup/restore runbook, incident playbook or staging environment.
- **§6 and §7:** none of it, except partial referrals and an Ugent integration that is **already built**. The prompt places Ugent "only after Sleek is stable" (§6.15).
- **§9 Admin console:**
  - ✱ Admins are ordinary users with `role = 'admin'`. They use the same OTP login and the same JWT (30-day session) with no 2FA, have a single all-powerful role, see unmasked data, and give no reasons for their actions.
  - About 13 actions write to `audit_log`. There is no separate admin API namespace and no maker-checker approval.

## 7. Obvious bugs and security risks

Ordered by severity.

1. **No logging in production.** `Fastify({ logger: env === 'development' ? … : false })` turns logs off outside development, so production failures would be invisible. There are no request IDs and no redaction rules.
2. **Admin access is too broad and too weak.** It is phone-OTP only, with no 2FA, one role, 30-day tokens, unmasked phone numbers and addresses, and no reason required for sensitive actions. One SIM-swap gives full admin control.
3. **Customer funds sit in Sleek's own PSP balance** between charge and payout. This is a regulatory risk under the prompt's own rule. It needs a licensed hold, escrow or split product, and legal sign-off.
4. **No general rate limiting.** Only OTP requests are limited. Booking, chat, offers and webhooks are not.
5. **Mutating endpoints are not idempotent.** A network retry can double-submit offers, messages or check-ins. Payments are protected by reference; other actions are not.
6. **Long-lived tokens.** User sessions last 30 days and agent tokens 180 days. Suspension is checked on every request, but there is no per-session revocation or refresh rotation for user tokens.
7. **Uploads aren't real or checked.** `MockStorage` stores nothing, and nothing checks content type or size for media, or screens photos for contact details.
8. **The client holds the whole demo database.** All users and jobs live in AsyncStorage on the device. That is fine for the demo, but it must never be the production data path.
9. **Hard-coded business rules:**
   - commission 10% / 8% (`escrow.ts`);
   - auto-release 24/48/72 hours;
   - Protection 7 days / ₦50k / ₦300k;
   - cancellation 24 hours / 10%;
   - off-app suspension at 5 attempts in 30 days;
   - the price limit of ₦1,000 to ₦50m.

   All of these need to move to config.
10. **Money precision.** Amounts are whole naira, with ×100 conversion at the Paystack boundary. That is safe today, but it can't represent kobo fees, foreign currency or FX.
11. **Smaller items:**
    - `trustProxy: true` trusts any `X-Forwarded-For`. That's acceptable only behind a known proxy, and it matters for IP-based region signals later.
    - There is no CORS policy (fine for mobile, needed for the admin web app).
    - `src/routes/` is empty and all 90 routes sit in one 385-line `app.ts`.

No secrets were found in the code or the git history. `.env` files are git-ignored, and `server/.env.example` holds placeholders only.

## 8. Technical debt

- **JSONB documents** for jobs and users make reporting, constraints and the new relational entities hard. Recommendation: keep the documents, and add typed tables or columns for anything that needs constraints, joins, money or reporting. Don't do a big-bang rewrite.
- **Business logic exists twice.** It lives in the server services and in the client store. Once the app talks to the API, the store's "backend" code should be deleted and the store becomes a cache.
- **One routes file.** Split `server/src/app.ts` into route modules (customer, artisan, admin, partner, webhooks).
- **Scheduler inside the API process.** Fine for one instance; it should become a separate worker as load grows.
- **Features outside the prompt's scope**, to keep behind flags: Sleek Services (shop and rentals), team/agency accounts and the Ugent gateway.
- **"No maps SDK".** This rule in `ARCHITECTURE.md` must be revisited for §5.10 tracking. A lightweight, low-data map is still possible.

## 9. Conflicts that need a founder decision

These are not bugs. The current beta made a choice the prompt changes. The plan assumes the **prompt wins** unless you say otherwise.

| # | Today | Prompt | Proposed |
| --- | --- | --- | --- |
| 1 | Customer picks an artisan, then they negotiate a single price (Price Pool) | Matching sends the job to artisans in ranked order; the artisan sends a quote (labour + materials) | Keep "Book [name]" for direct and repeat bookings, and add "Find me someone" matching. Replace the Price Pool with Quotes; a customer counter-offer becomes "ask for a revised quote". |
| 2 | Phone numbers are never shared | Both numbers unlock at `payment_held` | Follow the prompt. Use number masking or relay calls later if possible. |
| 3 | Commission 10% (8% for Trusted) | Configurable | Default 10%. Keep a "Trusted" override as a config rule. |
| 4 | Auto-release after 24/48/72h by job size | Configurable auto-confirm window | Keep the size-based defaults as config values. |
| 5 | Cancellation by time to start | By job stage | Stage-based, as in the prompt, with the current numbers as starting defaults. |
| 6 | Sleek Protection (7 days, ₦50k cap) | Sleek Guarantee, funded by 20% of commission | Rename to Sleek Guarantee and fund it from the reserve ledger. Keep the cap and window as config. |
| 7 | Sleek Services, team/agency accounts, Ugent are live in the app | Not in Phase 1 (Ugent is §6.15) | Keep the code, behind feature flags, **off** for the launch zone. |
| 8 | Admin lives inside the mobile app | Separate web console behind `/admin/v1` | Build `admin/` as a separate React + TypeScript web app. Remove admin screens from the mobile app once it reaches parity. |
| 9 | Money held in Sleek's Paystack balance | Licensed partner's hold, escrow or split | Needs a provider and legal decision (see the plan, decision D1). |

The full list of choices, including which providers to use, is in section 6 of `docs/IMPLEMENTATION_PLAN.md`.

## Update, 1 December 2026: verification, locations and policies

- **Any accepted ID.** Everyone (customers, artisans, workers, sellers, riders and guarantors) can verify with any ID accepted in their country: NIN, international passport, driver’s licence (FRSC), voter’s card (PVC), or a residence permit for foreign nationals (Ghana and “other country” passports also listed). A photo of the physical card or passport is required, taken with the Sleek camera; screens, scans and photocopies are refused. Rules: `src/domain/idDocuments.ts`.
- **Guarantor, two phases.** Phase 1 is the SMS code. Phase 2 is a private live link (`/g/[token]`, valid 48 hours) where the guarantor says their full name and occupation, answers one random question on video, and photographs their own ID. The Sleek team reviews it. Rules: `src/domain/guarantor.ts`; server: `server/src/services/guarantor.ts` and the `/v1/verification/guarantor*`, `/v1/guarantor/:token*` and `/v1/admin/guarantors*` routes.
- **No work until reviewed.** Accounts open once onboarding checks are done, but nobody receives jobs, sells or delivers until the Sleek team has verified the guarantor and (for artisans) approved a skill video. `readyForWork()` / `workBlockers()` in `src/domain/activation.ts` gate search, booking, going online and rider dispatch.
- **Skill videos.** Skill videos are 30 seconds to 10 minutes long. Every video is reviewed by the Sleek team before approval, with a 24-hour target. The admin console has a “Review before work” queue with deadlines.
- **Teams don’t need CAC.** Teams are never flagged for not having CAC; agencies still need CAC.
- **Locations and banks.** All 36 states and the FCT, their main cities, and many areas in Lagos and Abuja (`src/data/locations.ts`). There are 58 Nigerian banks and money accounts (`src/data/banks.ts`).
- **Trades and directory.** There are 400 trades: the 100 core trades plus 300 more in `src/data/moreTrades.ts`. The directory has 2 verified artisans per trade, placed in fitting cities with names from that region (`src/data/directory.ts`). This demo data is generated on load and is not saved, so the stored demo data stays small (about 100 KB).
- **Dropdowns.** Every choice is a dropdown (`src/components/Select.tsx`, including `LocationSelect` for State → City → Area).
- **Policies.** Policies were rewritten in full, about 32,000 words. Each account sees and agrees to only the Privacy Policy and its own terms. Each set of terms covers refunds, splits, disputes and other situations from that side’s point of view, with unknowns in [brackets]. Source: `src/legal/policies.ts`; generated copies are in `docs/policies/`.

## Update, 4 December 2026: checked against Master Build Prompt v2

This section reviews the repo against **v2** of the master prompt (commit `9e0f954`). Sections 1 to 9 above were written against v1. Where they disagree with this section, this section wins.

### What has been built since 28 November

- **Separate admin console** (`admin/`, React + esbuild, browser demo data):
  - roles (RBAC) and three-step staff sign-in: email and password, a personal 6-digit PIN, then a one-time code;
  - an undo for admin actions;
  - a "Review before work" queue with deadlines, where staff watch the skill video before approving.
  
  It is not yet wired to the server's `/v1/admin` routes.
- **Money rules:**
  - Sleek's commission is **20%** (`COMMISSION_RATE = 0.2` in `src/domain/escrow.ts`). The Trusted discount is gone (`TRUSTED_COMMISSION_RATE` equals the base rate).
  - Artisans set their own booking, inspection and consultancy fees per trade (`src/domain/fees.ts`). There is no Sleek default fee; the fixed ₦500 booking fee was removed.
  - Sleek takes 20% of every fee and of every job payment, and of rider delivery fees.
  - Customer-facing copy says "Sleek Protect Pay" and "your money is protected"; the 20% appears only in professional terms.
- **Booking flow today:** two questions, then the request goes to the artisan. The artisan accepts, the booking fee (if any) is paid, the chat opens, and the price is agreed in the chat's fee/price pool, with an AI suggestion. A "find me someone" match screen exists.
- **Verification:**
  - Any accepted ID (NIN, passport, driver's licence, PVC, residence permit), photographed with the Sleek camera.
  - Liveness checks and per-skill videos of 30 seconds to 10 minutes, each reviewed by the team.
  - A guarantor with an SMS code plus a 48-hour live link.
  - Nobody works until they have been reviewed.
- **Ages and windows:** the minimum age is 16. Ages 16 and 17 need guardian consent, and under-18 status is hidden from other users. Sleek Protection lasts 14 days and appeals 14 days.
- **Catalogue and profiles:** 400 trades; all 36 states plus the FCT with cities and areas; 58 banks; every choice is a dropdown. Shop-style artisan profiles show price ranges by job and area (`priceGuide.ts`).
- **Other account types:** teams and agencies with workers. Sleek Services sellers (products and rentals) and delivery riders.
- **Languages:** English, Pidgin, Yoruba, Hausa and Igbo.
- **Legal:** full policies, plus the Terms and Conditions (26 sections, `src/legal/terms.ts`), with consent at sign-up.
- **UI:** neutral grey surfaces, with brand sky blue kept for actions and brand deep blue for the logo.
- **Tests:** app 163 passing (Jest); server 29 passing (real Postgres); `tsc` clean.

### Conflicts with Section 1a (20% on everything, artisans set every fee) and with "no subscriptions"

Nothing in the app charges a subscription or sells a paid premium tier, warranty or boost. That was checked by searching the app, server and admin code. Sleek Protection is free cover, not a paid add-on. These are the conflicts:

| # | Today | v2 rule | Proposed fix |
| --- | --- | --- | --- |
| M1 | **Tips** pass 100% to the artisan with no commission (`src/domain/tips.ts`) | 20% on "any other fee a customer pays" | **Founder decision.** A tip is a gift, not a fee, and taking 20% of it may feel wrong to customers. Option A: keep tips commission-free as a documented exception. Option B: apply 20% like everything else. |
| M2 | Late cancellation pays the artisan 10% of the job **with no Sleek commission** (`escrow.ts`, `commission: 0`) | 20% applies to cancellation fees | Treat the cancellation fee as a transaction line: 20% to Sleek, 80% to the artisan. The cancellation rules also move from time-based to stage-based (v1 conflict #5). |
| M3 | Fee cap `MAX_FEE = ₦500,000` (`fees.ts`); job price limits ₦1,000 to ₦50m (`pricePool.ts`) | "No Sleek defaults, minimums or maximums" | Remove the business minimums and maximums. Keep only technical sanity bounds (more than ₦0, and below a very high fraud-review threshold set in admin) and call them fraud checks, not prices. |
| M4 | `defaultFeeType()` in `categories.ts` picks the fee **type** shown first for each trade (booking, inspection or consultancy) | Sleek sets no fees | This sets only the type, never an amount, so it is acceptable. It stays as a hint the artisan can change. No change needed. |
| M5 | Sleek Services delivery fee is a flat **₦2,500 set by Sleek** (`store`, `DELIVERY_FEE`) | Sleek sets no prices | The rider or seller sets the delivery fee, or it's off while Services is behind a flag (see S1). |
| M6 | Shop product and rental sales record **no Sleek commission line** for the seller | 20% on every transaction | Write a ledger line for each order line (gross, 20%, 80%). |
| M7 | The ledger stores a single `commission` number on the job's escrow. Fees store `commission` / `toArtisan`. There is no transaction-type column and no crew split. | Every line records `gross`, `sleek_commission`, `artisan_share` (and the crew split) | Add a typed `ledger_lines` table (see the plan, milestone 2v.1). |
| M8 | Money is **whole naira** with no currency code | Kobo integers plus a currency code | Migrate to kobo (`bigint`) plus `currency`; this was already planned in 1.0, but it is now required for exact 20/80 splits. |
| M9 | Admin metric `commission` sums jobs only; there's no "GMV vs revenue by transaction type" | Revenue = 20% by transaction type, never GMV | A revenue report by line type (12G). |
| M10 | The guarantee reserve doesn't exist | The reserve is funded from **Sleek's 20%**, not the artisan's 80% | A reserve ledger at a configurable percentage of commission (default 20% of the 20%). |

### Other conflicts with v2

| # | Today | v2 | Proposed fix |
| --- | --- | --- | --- |
| V1 | The **booking form accepts a voice note** (`src/app/book/[id].tsx`) | Voice notes only in the screened in-app chat (5.3a, §8) | Remove the voice note from the booking form; keep text and photos. Chat voice notes stay, but each must be transcribed and screened before delivery (needs speech-to-text, decision D3). |
| V2 | 5.3 says "see the ₦500 booking fee clearly" | 1a and the booking-fee bullets say artisan-set, possibly zero | The spec contradicts itself; **1a wins** (it says it overrides everything). The app already shows the artisan's own fee. |
| V3 | Request → artisan accepts → booking fee → **price agreed in chat** | Matching → **quote (labour + materials)** → accept → pay into escrow | Keep direct booking for "Book [name] again" and "My team", and add ranked matching with timeouts. Replace the free-form price pool with structured quotes and QuoteChangeRequests. |
| V4 | Contact details and the address **unlock after payment** in the app, but the server's `jobView` unlocks the address after funding but has no phone-number unlock | Both phone numbers and the exact location unlock at `payment_held` | Align the server and add tests. |
| V5 | Spec text uses "escrow" | Founders' rule: never say "Sleek holds the money" | Engineering docs keep the word "escrow". Customer-facing copy says "Sleek Protect Pay" / "your money is protected", processed by a licensed partner. |
| V6 | The guarantor is **mandatory** for everyone working | The spec doesn't require one | Keep it (founders' decision, 1 December). Record it as a deliberate addition. |
| V7 | Professionals can be **16 or 17** (with guardian consent) | The spec is silent; 12.38 and 12.40 assume adult artisans | **Founder decision.** Should under-18 professionals be excluded from emergency (12.8), night and vulnerable-person (12.40) jobs? Proposed: yes. |
| S1 | Sleek Services (shop, rentals, riders), teams/agencies and Ugent are live in the demo | §8 says B2B is out of scope; 6.15 says Ugent only after Sleek is stable; 12.34 defines **crew accounts** | Put Services and Ugent behind feature flags, **off** for launch. Teams become 12.34 crew accounts (lead + verified members + an automatic split of the 80%). Agencies stay flagged off. |
| S2 | Sleek Protection: 14 days, ₦50k cap, only Trusted or high-rated artisans | Sleek Guarantee on every job booked and paid through Sleek; redo, partial refund or full refund | Rename to Sleek Guarantee in engineering terms (the customer-facing name is a founder choice). Eligibility, cap and window come from config. Add "send another artisan". |
| S3 | No door code, arrival selfie, arrival distance check or live tracking | 12.36 and 12.37 are **Phase 1, mandatory**: no selfie, no start and no payout | New Phase 1 milestone (2v.3). It needs face match from the identity provider (D2). |
| S4 | The availability calendar exists with a 30-minute travel buffer | 12.26 adds holiday mode and "match only inside availability" | Small extension. |
| S5 | Price guide shows "starting prices" and ranges by job and area from **demo data** | 12.9: "₦X–₦Y recently in your area" from **completed Sleek jobs only**, hidden when data is thin | Rebuild `priceGuide.ts` on completed-job data with a minimum sample size. |
| S6 | Favourites exist | 12.1: one favourite per trade, per home, shared in a family, with first refusal and then matching | Extend favourites into "My team". |

### v2 items that are new (nothing built yet)

- **Customers:**
  - compare;
  - General Technician, inspections and second opinions;
  - budget mode;
  - milestones;
  - multi-day projects;
  - family accounts;
  - emergency tier;
  - AI photo diagnosis;
  - lateness credit;
  - neighbours social proof;
  - home passport;
  - estate day;
  - tenant-to-landlord requests;
  - simple mode;
  - seasonal nudges;
  - gifting;
  - split the bill;
  - care tips;
  - receipts and invoices;
  - insurance claim pack;
  - loyalty tiers;
  - accessibility (partial today);
  - Ask a pro.
- **Artisans:**
  - job bundling;
  - apprentices;
  - artisan-to-artisan referrals (customer referrals exist);
  - parts price checker;
  - shareable profile (the shop profile exists in the app, but not as a public link);
  - unlock higher-value jobs;
  - AI quote helper;
  - earnings demand map (the earnings timeline and insights exist).
- **Trust:**
  - door code;
  - arrival selfie;
  - verified customer badge (customer verification exists, but no badge rule);
  - property pre-check;
  - vulnerable person flag;
  - yearly re-verification.
- **Operations:**
  - AI first-line support;
  - traffic- and weather-aware scheduling;
  - AI satisfaction check-in;
  - offline maps;
  - public status page.

The mapping to phases and milestones is in `docs/IMPLEMENTATION_PLAN.md`, sections 9 to 13.

> **Founder answers, 4 December 2026:** M1 (tips) is settled: Sleek takes nothing from tips. S1 is settled: Services, riders, agencies and Ugent stay on at launch. Customers keep seeing "Sleek Protection". Professionals aged 16 and 17 can do emergency and night jobs. Full list: `docs/IMPLEMENTATION_PLAN.md` section 12.1.
