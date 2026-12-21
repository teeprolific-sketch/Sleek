# Sleek API

Node + TypeScript (Fastify) + PostgreSQL. It runs **the same trust rules as the app**: it imports `../src/domain` directly, so escrow, the Price Pool, chat moderation, availability, ranking and verification can never drift between client and server.

## Run locally

```bash
cd server
npm install
cp .env.example .env    # dev defaults work without it (mock payments, local Postgres)
npm run migrate
npm run seed            # demo artisans, demo customer (0800 000 0001) and admin; dev/staging only
npm run dev             # http://localhost:8080 — scheduler runs inside the process
npm test                # integration tests against a real Postgres (TEST_DATABASE_URL)
```

In development, `POST /v1/auth/otp` returns a `devCode`. `POST /v1/dev/payments/:reference/complete` simulates a customer finishing Paystack checkout by sending a correctly signed webhook. Both are disabled in production.

## How money moves
1. `POST /v1/jobs/:id/escrow` checks that the price is locked and the slot is free, records a pending payment and returns a Paystack checkout URL.
2. The customer pays in Paystack checkout (card / bank transfer / USSD).
3. Paystack calls `POST /v1/webhooks/paystack`. The server checks the HMAC-SHA512 signature, **re-verifies the charge with Paystack** and checks the amount against the locked price. Then, in one transaction that holds a row lock on the artisan, it re-checks capacity. If the slot is still free, the job becomes `funded` and the address is unlocked. If someone else took the slot in the meantime, the payment is **refunded automatically**.
4. Release happens on customer approval or by the scheduler's auto-release (24/48/72h). It writes a ledger credit. A unique `(job_id, type)` index makes a double release impossible.
5. Cancellations and dispute outcomes refund the original charge through Paystack. If a refund fails, admins are alerted.
6. A payout is a ledger debit plus a Paystack transfer to a recipient whose account name matched the verified identity. A failed transfer webhook credits the money back.

## Arrival check (before any work starts)
A secure 4-digit door code is made when the job is funded. The artisan's copy of the job **never contains the code** (or the full phone of the person meeting them), and the code is never put in chat or notifications.
- `PUT /v1/jobs/:id/arrival/meet` (customer): who meets the artisan: `me`, `someone` (name and phone, who gets the code by SMS) or `remote` (the customer lets them start from their phone). `POST …/arrival/resend-code` sends it again (at most once a minute).
- `POST /v1/jobs/:id/arrival/check-in` (artisan): `{ lat, lng, mocked? }` must be at the address (200 m from an exact map point, 2 km from an area centre). Mock locations are refused.
- `POST …/arrival/selfie` (artisan): an `arrival_selfie` upload taken in the last 10 minutes, checked for a live person and matched to the verified ID (the assigned worker's on team jobs). 2 failures block the start and alert Sleek support.
- `POST …/arrival/code` (artisan): 4 wrong codes block the start and alert support; wrong tries are saved before the error is returned. `POST …/arrival/confirm` (customer): `{ itsThem }` for a remote start, or "that's not them".
- `POST /v1/jobs/:id/start` refuses with `arrival_required` until the check is cleared.
- Nobody at the door: `POST …/arrival/nobody-here`, wait 30 minutes, then `POST /v1/jobs/:id/no-show`: every fee goes to the artisan, plus 10% of the job price for the trip; the rest is refunded. That money stays held for the 14-day appeal window (`noShow.payout`), with no earnings entry or revenue line until the scheduler pays it out on day 14 (never while an appeal is open). The customer can `POST …/no-show/appeal` within 14 days.
- Running late: `POST …/arrival/late {minutes: 15|30}` (customer, once per paid job, from 2 hours before the start). The artisan is told, and the wait at the door grows by that many minutes before a no-show can be closed.
- Support: `POST /v1/admin/jobs/:id/arrival` (`let_start` or `new_code`), `GET /v1/admin/no-show-appeals`, `POST /v1/admin/jobs/:id/no-show-appeal` (`upheld` keeps it and pays the held money out at once; `reversed` returns the fee and trip to their own payments and only takes back from earnings what was already paid out).
- 3 no-shows in 90 days: the customer must pay the full price (not in parts) for the next 60 days.

## Saved addresses and the door pin (from `src/domain/address.ts`)
- `POST /v1/me/addresses` adds or edits an address by label (`was` renames one). It needs a real street (not the sign-up placeholder), unique names, no phone numbers or links, and at most 10 addresses. Optional `lat`/`lng` must be in Nigeria and within 5 km of the chosen area (25 km of the city). A new street clears the old pin.
- `PUT /v1/me/addresses/:label/pin {pin: {lat, lng} | null}` pins the exact door. `DELETE /v1/me/addresses/:label` removes one (the last one stays).
- Unpaid requests at that address follow an edit or a new pin. Paid jobs keep the address and pin the artisan was given. The artisan never sees the pin before payment.
- With a pin, check-in must be within 200 m of it (2 km of the area centre without). You can't book without an address, or pay while the street is still the placeholder.

## Age rules (same as the app, from `src/domain/age.ts`)
- `POST /v1/auth/register` needs `dateOfBirth` (`YYYY-MM-DD`). Nobody under 16; agency accounts 18+.
- Customers aged 16–17 also send `guardian: { name, phone }`. The parent or guardian gets an SMS.
- The date of birth is never sent to other users: profiles, search and jobs leave it out, and customers are only told a professional "works between 7am and 7pm".
- Professionals aged 16–17:
  - bookings and approved extra time stay between 7am and 7pm (`not_bookable`, `outside_hours`);
  - working hours are kept inside 7am–7pm;
  - no high-risk trades (`trade_not_allowed`);
  - their guarantor must be their parent or legal guardian (`guardian_required`);
  - `PUT /v1/payout-account` takes `holder: "guardian"` to pay into that parent or guardian's account.

## Scheduler (every minute, one instance at a time via a Postgres advisory lock)
- Auto-release proof-of-work jobs whose window has passed
- Cancel `price_agreed` jobs that weren't paid within 24h
- Expire Ugent confirmation requests after 30 minutes
- Tell the artisan when the 30-minute no-show wait at an unanswered door is over
- Pay held no-show money to the artisan once the 14-day appeal window is over (never while an appeal is open)
- Auto-suspend users with 5+ blocked off-app attempts in 30 days

## Providers
| Concern | Adapter | Status |
| --- | --- | --- |
| Payments | `providers/payments.ts`: `PaystackGateway`, `MockGateway` | Paystack adapter written against Paystack's REST API (initialize, verify, refund, bank resolve, transfer recipient, transfer, webhooks). **Not yet run against a Paystack test account.** |
| Identity / KYC | `providers/identity.ts`: `MockIdentity` | Needs a NIMC-licensed partner (Smile ID, Prembly, Youverify, Dojah). Implement `IdentityProvider`. |
| SMS OTP | `providers/sms.ts`: `ConsoleSms` | Needs Termii / Africa's Talking / WhatsApp OTP. |
| Media storage | `providers/storage.ts`: `MockStorage` | Needs a private bucket with signed PUT/GET URLs (S3/GCS/R2). |
| Push notifications | `repo.notify` | Writes in-app notifications. Add Expo push sending there. |

## Deploy

```bash
docker build -f server/Dockerfile -t sleek-api .
```

Then run the image with the variables from `.env.example`, behind HTTPS. Set the Paystack webhook URL to `https://<host>/v1/webhooks/paystack`.
