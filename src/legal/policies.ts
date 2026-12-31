/**
 * Sleek policies, shown in the app and agreed to at sign-up.
 *
 * DRAFT FOR REVIEW. Written from how Sleek works today. Anything Sleek still has
 * to decide or supply is in [square brackets]. The whole text must be reviewed
 * by a Nigerian lawyer before launch (NDPA 2023, FCCPA 2018, CBN payment rules,
 * Lagos State consumer protection law and any trade-specific regulations).
 *
 * Every account sees only the Privacy Policy and the terms for its own account
 * type. The rules on refunds, splits and disputes are the same for both sides:
 * each set of terms explains them from that side's point of view.
 */

import { TERMS_SECTIONS } from './terms';

export const POLICY_VERSION = '2026-12-23';

export type PolicyId = 'terms' | 'privacy' | 'customer' | 'artisan' | 'team' | 'agency' | 'seller' | 'rider';
export type AccountKind = 'customer' | 'individual' | 'team' | 'agency' | 'seller' | 'rider';

export interface PolicySection {
  heading: string;
  body: string[];
}
export interface Policy {
  id: PolicyId;
  title: string;
  summary: string;
  sections: PolicySection[];
}

type Pro = 'artisan' | 'team' | 'agency';
type Who = 'customer' | Pro | 'seller' | 'rider';

const ENTITY = '[Me AI legal entity name], RC [number], [registered address], Nigeria';
const SUPPORT = 'Support in the app (Help → Talk to Support), [support email] or [support phone number], [support hours]';
const PAY_PARTNER = '[name of licensed payment partner]';

const PENALTY_NOTE =
  'Penalties are Sleek’s standard defaults. Sleek can change them with at least 14 days’ notice in the app and by email, and applies them the same way to everyone, using the job timeline, chat history, check-ins, photos and payment records. You can appeal any penalty through Support within 14 days (see “Suspension, appeals and closing your account”).';

// ---------------------------------------------------------------------------
// Shared building blocks (worded for the reader)
// ---------------------------------------------------------------------------

function about(who: Who, title: string): PolicySection {
  const role = { customer: 'a customer', artisan: 'an individual artisan', team: 'a team account', agency: 'an agency or enterprise account', seller: 'a Sleek Services seller', rider: 'a Sleek delivery partner' }[who];
  return {
    heading: 'About these terms',
    body: [
      `These are the ${title} between you and ${ENTITY} (“Sleek”, “we”, “us”). They apply when you use Sleek as ${role}. Together with the Sleek Privacy Policy, they are the whole agreement between you and Sleek for that use.`,
      'By ticking “I agree” when you sign up, or by using Sleek afterwards, you accept these terms. Sleek records which version you agreed to and when. If you do not agree, do not use Sleek.',
      who === 'customer'
        ? 'You must be at least 16 years old to use Sleek. If you are 16 or 17, the extra rules in “If you are under 18” apply, and your parent or legal guardian must agree to you using Sleek. [Sleek’s lawyer to confirm the minimum age and the under-18 rules.]'
        : who === 'agency'
          ? 'Agency and enterprise accounts must be opened by an adult (18 or over) with authority to bind the business, such as a director or owner.'
          : 'You must be at least 16 years old to use Sleek, including to offer a service, sell or deliver. If you are 16 or 17, the extra rules in “If you are under 18” apply, and your parent or legal guardian must agree to these terms with you. [Sleek’s lawyer to confirm the minimum age and the under-18 rules against the Child Rights Act 2003, state Child Rights Laws and the Labour Act.]',
      who === 'team' || who === 'seller' || who === 'rider' ? 'You don’t need a registered business (CAC) to use Sleek as a team, a seller or a delivery partner. You can add a CAC number if you have one.' : 'You must use Sleek in your own name, or in the name of a business you are allowed to act for.',
      'Sleek may update these terms. For changes that affect your rights or money, Sleek tells you in the app and by email at least 14 days before they take effect, and asks you to agree again where the law requires it. Changes needed by law, or to stop fraud or a safety risk, can take effect sooner. The version in force when a job or order was booked applies to that job or order.',
      'Nothing in these terms takes away rights you have under Nigerian law that cannot be excluded, including your rights under the Federal Competition and Consumer Protection Act 2018 (FCCPA) and the Nigeria Data Protection Act 2023 (NDPA).',
      'If any part of these terms is found to be invalid, the rest still applies. If Sleek does not enforce a rule straight away, it can still enforce it later.',
    ],
  };
}

const DEFINITIONS: PolicySection = {
  heading: 'Words we use',
  body: [
    '“Customer”: someone who books an artisan or orders from Sleek Services. “Artisan”: a verified professional offering a trade on Sleek, working alone (individual), as a team, or through an agency. “Worker”: a verified person working under a team or agency account.',
    '“Seller”: anyone on Sleek who sells or rents items on Sleek Services, whether a customer, an artisan, a team, an agency or a dedicated shop. Sellers are verified and a registered business is not needed. “Delivery partner” or “rider”: a verified person who delivers Sleek Services orders.',
    '“Job”: work booked through Sleek. “Order”: a Sleek Services purchase or rental.',
    '“Booking fee”: an optional fee the artisan sets for a trade, paid after the artisan accepts and before the chat opens. “Inspection fee”: a fee for the artisan to come and see the problem before quoting. “Consultancy fee”: a fee for advice or planning before the work is priced.',
    '“Price pool”: the place in the job chat where both sides propose, counter and accept a price. Once both accept, the price is locked.',
    '“Sleek Protect Pay”: the protected payment for a job, fee or order. It is processed by Sleek’s licensed payment partner and stays protected until it is released, refunded or split under these terms.',
    '“Proof of work”: photos taken in the Sleek app when the work is finished. “Auto-release”: release of a job payment to the artisan when the customer does not approve or dispute in time (24, 48 or 72 hours after proof of work, depending on job size).',
    '“Dispute”: a formal disagreement about a job or order, handled by Sleek. “Split”: a decision (agreed by both sides or made by Sleek) that divides the money in Sleek Protect Pay between the customer and the artisan (or seller).',
    '“Sleek Protection”: Sleek’s service guarantee on eligible approved jobs (see “Sleek Protection and liability”).',
    '“Guarantor”: someone who vouches for a professional account in two phases: an SMS code, then a live video and a photo of their own ID sent through a private link that lasts 48 hours.',
    '“Sleek team”: Sleek staff who review verifications, disputes, safety reports and support requests through the Sleek admin console. Every staff action is recorded in an audit log.',
    '“Strike”: a recorded breach of the rules that counts towards suspension.',
  ],
};

const IDS = 'NIN (slip or card), international passport, driver’s licence (FRSC) or permanent voter’s card (PVC). Foreign nationals living in Nigeria can use their passport with a residence permit (CERPAC). Accepted documents in other countries are listed in the app. [Sleek to confirm the final list per country with its verification partner.]';

function verificationPro(who: Pro | 'seller' | 'rider'): PolicySection {
  const extra =
    who === 'team'
      ? 'Teams do not need CAC registration and are not flagged without it. Instead, the team owner and every worker go through the full verification below.'
      : who === 'agency'
        ? 'Agencies must give their CAC registration (RC or BN number). If you are not registered yet you can still apply, but the account is flagged for review and Sleek may limit the number of active jobs until registration is confirmed.'
        : who === 'seller'
          ? 'Sellers do not need CAC registration and the store is not flagged without it. You can add a CAC number if you have one.'
          : who === 'rider'
            ? 'Delivery partners also give their vehicle type, plate number and driver’s licence (except bicycles), which Sleek checks.'
            : '';
  const work = who === 'seller' ? 'sell' : who === 'rider' ? 'deliver' : 'receive jobs';
  return {
    heading: 'Verification: before your account opens and before you can work',
    body: [
      `Identity. Confirm your phone number and email, then verify your identity with any accepted ID: ${IDS} The name on the ID must match the name on your Sleek account. Sleek checks the document with the issuing authority (for example NIMC, the Nigeria Immigration Service, FRSC or INEC) through a licensed verification partner.`,
      'Photo of the physical ID. You must photograph the real card or passport (the hard copy) with the Sleek camera. Photos of a phone or computer screen, scans, photocopies and pictures from your gallery are refused.',
      'Live face check and face match. You follow random movements on camera (for example blink, turn left, smile) so a photo or recording cannot be used. Everyone does this first; your face is later matched with the photo on your ID.',
      'Guarantor, phase 1. You name an adult who has known you for at least a year (for example an employer, the master who trained you, a trade association leader, a religious leader or a senior family member). Sleek texts them a code; you enter it to show they agreed. One person can guarantee only one Sleek account, and you cannot be your own guarantor.',
      'Guarantor, phase 2. Sleek then sends your guarantor a private live link that expires after 48 hours. On camera they say their full name, their occupation and answer one random question (about themselves or about you), and they photograph their own physical ID. The Sleek team reviews it. If the link expires you can send a new one; if the guarantor is not accepted you can send a new link or choose someone else.',
      who === 'seller' || who === 'rider'
        ? `Your account opens when the checks above are done${who === 'rider' ? ' and your vehicle is saved' : ' and your CAC step is complete'}. ${extra}`
        : `Proof of work. For each trade you offer, send a video of you doing real work, between 30 seconds and 10 minutes. Record it live in Sleek or post it from your phone; either way your face must show, or it will not be approved. A video already used on another skill or account is refused. A member of the Sleek team watches every video and approves or rejects it. Some high-risk trades also need a certificate or licence photo. You can be booked only for trades the Sleek team has approved. Your first transaction. Your account opens with your live face check, your trades and at least one approved proof of work. You can then do one transaction on Sleek: your first job, or your first listing on Sleek Services (listing always needs your ID first). After that you cannot accept new work or list anything new until your ID${who === 'artisan' ? ' and guarantor are' : who === 'team' ? ', guarantor and team details are' : ', guarantor and CAC details are'} verified. Sleek reminds you. You are shown as Sleek Verified only once it is all done. Withdrawals to your bank wait for your ID check; your earnings stay safe in your Sleek balance. ${extra}`,
      who === 'seller' || who === 'rider'
        ? `You can open your account and set everything up once the onboarding checks are done, but you cannot ${work} until the Sleek team has verified your guarantor’s live check. Until then you are not shown to customers.`
        : `You cannot ${work} until the Sleek team has approved at least one proof of work. After your first transaction you cannot ${work} again until your ID and your guarantor’s live check are verified.`,
      'The Sleek team aims to decide every verification review within 24 hours of receiving it. If it takes longer, you are told why. [Sleek to confirm the published review time and staffing hours.]',
      'One person, one account. Using someone else’s identity, a borrowed or fake ID, a fake guarantor, a pre-recorded or edited video, or forged documents leads to permanent removal. Money in Sleek Protect Pay for you is frozen while Sleek investigates, and the case may be reported to the police.',
      'Sleek can ask you to verify again at any time, for example after a change of name, phone, payout account or device, after a safety report, or at random. Your identity or a skill can be revoked if a later review finds a problem; you are told the reason by email and can appeal.',
    ],
  };
}

const VERIFICATION_CUSTOMER: PolicySection = {
  heading: 'Verifying your account',
  body: [
    'Before you can book, confirm your phone number and do a live face check, once, when you join. You do it in the app or on the web: you follow random movements on camera and answer two quick questions, so a photo or recording cannot be used. No ID card is needed. Sleek keeps the result and a reference to the check, not a video of you.',
    'One person can have one customer account. Booking for someone else (for example a parent) is allowed, but you remain responsible for the booking, the payment and the behaviour of the people at the address.',
    'Professionals marked Sleek Verified have passed an ID check matched to their face, a two-phase guarantor check and (for artisans) proof of their skills reviewed by the Sleek team. A professional who is not yet Sleek Verified has passed a live face check and had proof of their work approved by the Sleek team; they can take only one job (or make one listing) before they must finish the rest. Your money is protected in Sleek Protect Pay either way. Verification lowers risk but cannot remove it; see “Safety”.',
  ],
};

function howItWorks(who: Who): PolicySection {
  if (who === 'customer')
    return {
      heading: 'How Sleek works for you, step by step',
      body: [
        '1. Find someone. Search by trade, city and area, or use “Find me someone” and Sleek picks the best available verified artisan. Only artisans whose guarantor and skill have been approved by the Sleek team are shown. Starting prices on profiles are a guide only.',
        '2. Book with two questions: what you need (typed, a voice note, or a photo taken in the app) and when. The artisan has 3 hours to accept or decline. If nobody accepts, the request closes and nothing is charged.',
        '3. Fee before work. Each artisan decides, for each kind of request (a repair, a new installation, a big project, or advice), whether you pay a booking, inspection or consultation fee first, and how much, within limits Sleek sets. You see it before you send the request. If there is one, you pay it after they accept and before anything else happens; it goes into Sleek Protect Pay. It stays protected until the price is agreed (or, for an inspection or consultation, until it has been done). If the artisan, team or agency doesn’t reply within 3 hours of your payment, declines, or cancels, you get it all back. If you cancel before they reply, you also get it all back. Once they have replied, if you no longer need the job, half comes back to you and half goes to the artisan, because they set that time aside for you and turned other work away. If the artisan marks the fee as counting towards the job, it comes off the price if you go ahead.',
        '4. Chat. Talk in the in-app chat (text, voice notes and photos). Phone numbers, emails, links and social handles are blocked until payment is in Sleek Protect Pay.',
        '5. Inspection or consultancy, if needed. If the problem must be seen or planned first, the artisan can ask for an inspection or consultancy fee in the chat (Sleek AI may suggest which). You agree the amount in the price pool and pay it into Sleek Protect Pay. It is released to the artisan when they mark the inspection or consultation done; if it doesn’t happen, you get it back.',
        '6. Agree the price in the price pool. Either side can propose or counter. When both accept, the price is locked. Extra work later needs a new agreement in the app.',
        '7. Pay into Sleek Protect Pay (card, bank transfer or USSD). Your money is protected. Both phone numbers and your exact address now unlock so the artisan can reach you. On any job, even one that takes a day, you choose to pay in full or bit by bit in 2 or 3 parts, whatever the price. You pay the first part now; when the artisan finishes a stage, you check it and approve it, and that part is then paid to the artisan; then you pay the next part. Work pauses until the next part is paid. If a part stays unpaid after a stage is finished, you get reminders, new bookings wait from day 3, and Sleek follows up on day 7. There is no interest or extra charge.',
        '8. Materials. The artisan can send a list of items to buy in the chat. You can buy them anywhere, or order them from Sleek Services with the live agent and have them delivered to you or to the artisan.',
        '9. The work. You can see when the artisan is on the way. They take photos before and after in the app. If they need more time, they ask in the app and you approve or decline. Jobs that take several days: the artisan confirms the number of working days before you pay and posts an update (a note and usually a photo) each working day.',
        '10. Approve or dispute. When the artisan sends proof of work, check it. Approve to release the payment, or open a dispute before approving. If you do neither, the payment is released automatically 24, 48 or 72 hours after proof of work depending on job size (you are reminded before this happens).',
        '11. Rate and tip. Rate the artisan (they also rate you). Tips are optional and go 100% to the artisan. Eligible jobs then have Sleek Protection for 14 days.',
      ],
    };
  if (who === 'seller')
    return {
      heading: 'How Sleek Services works for you, step by step',
      body: [
        '1. Get verified and open your store (see Verification). You can add listings while your guarantor is being reviewed, but they are shown to customers only once you are fully verified.',
        '2. List products (to sell) or rentals (with a daily price and refundable deposit). Use honest titles, prices, stock and photos.',
        '3. A customer orders, either from the shop or through the live agent from an artisan’s materials list. The full amount is paid to Sleek before you are told; you never collect money yourself.',
        '4. Confirm and pack within 24 hours. A verified Sleek rider is assigned; check their name and plate number before handing over.',
        '5. The rider delivers to the customer or to their artisan, with a delivery photo. Delivery is confirmed in the app.',
        '6. You are paid 80% of the item price once delivery is confirmed (rental deposits are handled separately, see Rentals). Payouts go to a bank account in your verified name.',
      ],
    };
  if (who === 'rider')
    return {
      heading: 'How Sleek Delivery works for you, step by step',
      body: [
        '1. Get verified (identity, two-phase guarantor, vehicle). You can go online only once the Sleek team has verified your guarantor.',
        '2. Go online to receive delivery requests near you. Each request shows the pickup area, the drop-off area and what you will earn.',
        '3. Accept only what you can complete. Go to the seller shown in the app, check the items against the order, and confirm pickup.',
        '4. Deliver only to the address in the app, to the customer or their artisan. Take the delivery photo in the app.',
        '5. You receive 80% of the delivery fee once delivery is confirmed. Never collect cash or transfers from anyone.',
      ],
    };
  const team = who !== 'artisan';
  return {
    heading: 'How Sleek works for you, step by step',
    body: [
      `1. Get verified (see Verification). Set up your profile, starting prices${team ? ', workers and calendar' : ''} and your fees for each trade.`,
      '2. Go online. Customers find you by trade, city and area, ranked by rating, reliability, distance and availability. “Find me someone” may also offer you a job.',
      '3. A request arrives with two answers: what the customer needs (text, voice note or photo) and when. Accept or decline within 3 hours. Requests you don’t answer close automatically.',
      '4. Fee before work. For each trade and each kind of request (repair, installation, big project, advice) you choose whether the customer pays a booking, inspection or consultation fee first, its amount (within Sleek’s limits) and whether it counts towards the job price. The customer pays it after you accept, before the chat opens. It goes into Sleek Protect Pay and is released to you (minus Sleek’s 20%) once the price is agreed; an inspection or consultation fee also when you mark it done. Reply within 3 hours of their payment, or it is refunded to them in full. If you decline or cancel, they get it all back. If the customer cancels before you reply, they get it all back. Once you have replied, if the customer no longer needs the job, you keep half (minus Sleek’s 20%) for the time you set aside. If no price is agreed within 7 days, the request closes the same way.',
      '5. Inspection or consultancy. If you need to see the problem or plan first, ask for an inspection or consultancy fee in the chat (Sleek AI may suggest which). Agree the amount in the price pool. Once paid into Sleek Protect Pay, it is released to you when you mark the inspection or consultation done.',
      '6. Agree the job price in the price pool. Once both sides accept, the price is locked.',
      '7. The customer pays into Sleek Protect Pay. Both phone numbers and the exact address unlock. For jobs that take several days, confirm the number of working days before they pay; the days are blocked on your calendar and you post an update each working day. On any job, even a one-day job, the customer chooses to pay in full or in 2 or 3 parts: each part is protected before its stage starts. You never pay anything to Sleek or the customer for this. When a stage is done, ask for the next part in the app; when the customer pays it, the finished stage is released to you (minus Sleek’s 20%). Don’t start a stage until its part is protected. If the customer leaves a part unpaid, Sleek reminds them, holds their new bookings and follows up; the finished stage’s money stays protected for you.',
      '8. Send a materials list in the chat if items are needed. The customer can order them from Sleek Services through the live agent, delivered to them or to you.',
      `9. Tap “On my way” and arrive in the agreed window.${team ? ' Only the verified worker assigned to the job may attend.' : ''} At the door, check in before any work: the app checks you’re at the address, takes a live selfie matched to your verified ID, and you enter the customer’s 4-digit door code (or the customer lets you start from their phone). 4 wrong codes, or a face that doesn’t match twice, blocks the start and alerts Sleek support. Take before and after photos in the app. Ask for more time in the app if you need it.`,
      '10. Send proof of work. The customer approves, disputes, or the payment is released automatically 24, 48 or 72 hours later depending on job size.',
      '11. You receive 80% of the job price in Earnings, plus 100% of any tip. Rate the customer.',
    ],
  };
}

function money(who: Who): PolicySection {
  if (who === 'customer')
    return {
      heading: 'Money: what you pay and when',
      body: [
        'You pay only what you agree in the app: any fee before work the artisan has set (booking, inspection or consultation), any inspection or consultation fee you agree in the price pool, the job price you agree in the price pool, any materials you order, and delivery fees for Sleek Services. There are no hidden charges from the artisan. [Sleek to state any customer service fee or payment processing charge here, or confirm there is none.]',
        'All payments go into Sleek Protect Pay through Sleek’s licensed payment partner, ' + PAY_PARTNER + ', not to anyone’s personal account. Card details are handled only by the payment partner.',
        'If you pay in parts, each part stays in Sleek Protect Pay until you approve that stage by paying the next part (the last part follows the rules below). Parts already released for approved stages are not refunded if the job is later cancelled; any part still protected follows the cancellation and dispute rules.',
        'The job price stays in Sleek Protect Pay until you approve the work, until it is released automatically after proof of work if you don’t respond, or until a refund, split or dispute decision.',
        'Tips are optional and go 100% to the artisan.',
        'Prices are in Naira. Your bank or card issuer may charge its own fees, which Sleek does not control. [Sleek to state the VAT treatment of fees and prices.]',
        'Never pay an artisan, seller or rider outside Sleek. Payments outside Sleek are not protected by Sleek Protect Pay or Sleek Protection, and asking for or making them breaks these terms.',
      ],
    };
  const what = who === 'seller' ? 'every sale and rental fee' : who === 'rider' ? 'every delivery fee' : 'every booking fee, inspection fee, consultancy fee, job payment and cancellation fee paid to you';
  return {
    heading: 'Money: your prices, Sleek’s 20% and your payouts',
    body: [
      who === 'seller' ? 'You set your own prices, stock, rental deposits and delivery fee (₦0 means free delivery).' : who === 'rider' ? 'Delivery fees are set by each seller, never by Sleek, and shown before you accept.' : 'You set your own fees. For each trade you choose a booking fee (₦0 means none), and in each chat you can ask for an inspection or consultancy fee and agree it with the customer. Job prices are agreed in the price pool. Sleek never sets your price or any fee amount. It may suggest typical prices and which kind of fee a trade usually charges, but every amount is yours to set.',
      `Sleek takes 20% of ${what} on Sleek as its commission. You receive the other 80%.${who === 'artisan' || who === 'team' || who === 'agency' ? ' Tips are 100% yours.' : ''} Sleek may change the rate with at least 30 days’ notice; the rate when a job or order was booked applies to it.`,
      'If money is refunded to the customer, Sleek’s commission on that amount is not charged. In a split, the 20% applies only to the part released to you.',
      'Released money appears in Earnings straight away. You can withdraw manually or set a daily or weekly payout with a minimum balance. Payouts go only to a bank account in your verified name, confirmed by name enquiry with your bank. Changing your payout account triggers extra checks and may delay the next payout by up to [48 hours].',
      'Sleek can pause a payout while a dispute, chargeback, fraud check or safety investigation is open, and only for the amount concerned. You are told why and for how long.',
      'Chargebacks. If a customer’s bank reverses a payment and Sleek loses the chargeback after giving evidence, the amount can be recovered from your future earnings. Sleek defends chargebacks using the chat, timeline and photos.',
      'Taxes. You are an independent professional, not a Sleek employee. You are responsible for your own income tax and any other tax on your earnings. Where the law requires Sleek to deduct tax or collect VAT, it will do so and show it on your statements. [Sleek to confirm withholding tax and VAT treatment with its tax adviser.]',
      'You can download statements of your earnings, commission and payouts in the app.',
    ],
  };
}

function protectPay(who: Who): PolicySection {
  const you = who === 'customer';
  return {
    heading: 'Sleek Protect Pay: how protected payments work',
    body: [
      'Payments for jobs, fees and orders go into Sleek Protect Pay, which is processed by Sleek’s licensed payment partner, ' + PAY_PARTNER + '. The money is protected: neither side can take it out on their own. [Sleek to confirm the account structure and licence with its payment partner and lawyer.]',
      'Money in Sleek Protect Pay can end in only four ways: released to the artisan or seller; refunded to the customer; split between them; or, for rentals, the deposit refunded or kept against damage. Each outcome is shown in the job timeline.',
      'Booking fees are released when the price is agreed. Inspection and consultancy fees are released when the artisan marks them done, or when the price is agreed. Job payments are released when the customer approves, or automatically after proof of work: 24 hours for short jobs, 48 hours for normal jobs and 72 hours for large jobs.',
      you
        ? 'Before an automatic release you get a reminder. If something is wrong, open a dispute before the time runs out: the money is then frozen until it is resolved.'
        : 'If the customer opens a dispute before release, the money is frozen until it is resolved. You can see the countdown to automatic release in the job.',
      'Phone numbers and the exact address unlock only after the job price is in Sleek Protect Pay, so neither side can be pressured to deal outside Sleek.',
    ],
  };
}

function cancellations(who: Who): PolicySection {
  if (who === 'seller' || who === 'rider') {
    return {
      heading: 'Cancellations',
      body: [
        'Customers can cancel a Sleek Services order free of charge until the seller confirms it. After the seller confirms and before pickup, the customer gets a full refund of the items and delivery fee, and the seller is not penalised. After pickup, the order can be refused at the door only for the reasons in “Returns, refunds and splits”.',
        who === 'seller' ? 'If you cannot fulfil a paid order (out of stock, price error), cancel it in the app straight away. The customer is refunded in full and you get 1 strike unless the cause was outside your control.' : 'If you must abandon a delivery after accepting it, tell the customer and Sleek in the app straight away. Unless the reason was outside your control (for example an accident, a breakdown or a safety risk), you get 1 strike.',
        'If an order cannot be completed because of something outside anyone’s control (see “Other situations”), it is cancelled and refunded with no penalty.',
      ],
    };
  }
  const you = who === 'customer';
  return {
    heading: 'Cancellations and no-shows',
    body: [
      'Before the artisan accepts: the customer can cancel for free.',
      'After the artisan accepts, before the chat starts: the customer can cancel and any booking fee is refunded in full.',
      'A fee paid before work (booking, inspection or consultation) that is still protected: if the artisan doesn’t reply within 3 hours, declines or cancels, the customer gets all of it back. If the customer cancels before the artisan replies, they also get all of it back. Once the artisan has replied, if the customer no longer needs the job, half is refunded and half goes to the artisan for the time they set aside. If no price is agreed within 7 days of payment, the request closes and the fee is split the same way.',
      'Inspection or consultancy fee paid, but not yet done: if the customer cancels, it is refunded in full unless the artisan has already set out (tapped “On my way”), in which case 50% goes to the artisan for the trip. If the artisan cancels, it is refunded in full.',
      'Job price in Sleek Protect Pay, customer cancels 24 hours or more before the agreed start: full refund of the job price.',
      'Job price in Sleek Protect Pay, customer cancels less than 24 hours before the start: 90% is refunded and 10% goes to the artisan for the time they reserved.',
      'Artisan cancels a job that is already paid: the customer gets a full refund of the job price and any unused inspection or consultancy fee, and the artisan gets 1 strike.',
      'After the work has started, a job can only be stopped by agreement (a split) or through a dispute.',
      'Customer no-show: the artisan arrives in the window, checks in at the door in the app (location and a selfie matched to their live face check and verified ID), reports that nobody is there, and waits 30 minutes (counted from the booked start time if they arrived early). If nobody comes, it counts as a customer no-show: the whole booking or inspection fee goes to the artisan, 10% of the job price goes to the artisan for the trip, and the rest is refunded. The customer can appeal within 14 days; Sleek decides on the proof: the check-in time, location and selfie, the chat and the job’s timeline. The fee and trip payment stay in Sleek Protect Pay for those 14 days: they are paid to the artisan when the 14 days end with no appeal, or as soon as Sleek turns an appeal down. If the appeal is upheld, they are returned to the customer.',
      'Artisan no-show (more than 60 minutes late without agreement, or not arriving): the customer is refunded in full, including all fees, the artisan pays a ₦2,000 no-show penalty from their earnings, and gets 1 strike.',
      you
        ? 'Cancellations are free for both sides when the cause is outside anyone’s control (see “Other situations”), as long as you tell the other side in the app as early as you can.'
        : 'Cancellations are free for both sides when the cause is outside anyone’s control (see “Other situations”), as long as you tell the customer in the app as early as you can and Sleek can verify the reason.',
      'Refunds from cancellations go back to the original payment method, usually within [5–10 working days] depending on the bank. [Sleek to confirm refund timing with its payment partner.]',
    ],
  };
}

function refundsAndSplits(who: Who): PolicySection[] {
  if (who === 'seller' || who === 'rider') {
    return [
      {
        heading: 'Returns, refunds and splits',
        body: [
          'Full refund to the customer (items and delivery): the item never arrived; it is the wrong item; it is damaged on arrival (shown in the delivery photo or reported within 24 hours with photos); it is counterfeit; or it is materially different from the listing. The cost falls on whoever caused the problem: the seller for wrong, fake or misdescribed items, the rider for damage or loss caused by careless handling, and Sleek where neither is at fault.',
          'Partial refund (split): part of an order is missing or damaged, or an item works but has a defect the listing didn’t mention and the customer chooses to keep it at a lower price. Both sides can agree the split in the app; otherwise Sleek decides.',
          'Change of mind: [Sleek to decide whether change-of-mind returns are allowed, within what time and who pays return delivery.] Items that are used, cut to size, mixed, installed or perishable cannot be returned for change of mind.',
          'Rentals: the deposit is refunded within 24 hours of the item coming back in the same condition, judged from the photos taken at pickup and return. Damage beyond normal wear, missing parts or late return can be charged against the deposit, with photos and an explanation. If the cost is more than the deposit, Sleek helps both sides agree the balance. [Sleek to set the late-return fee per day.]',
          'Refunds go back to the original payment method, usually within [5–10 working days]. Sleek’s commission is not charged on refunded amounts.',
        ],
      },
      disputes(who),
    ];
  }
  const you = who === 'customer';
  return [
    {
      heading: 'Refunds',
      body: [
        'Full refund to the customer of everything in Sleek Protect Pay: the artisan declines or never replies; the artisan cancels; the artisan doesn’t turn up; the person who arrives is not the verified artisan or assigned worker; the artisan asks for payment outside Sleek; the work is not done at all; or Sleek finds fraud by the artisan.',
        'Partial refund (a split, see below): part of the work is done properly and part is not, or the job ends early for a reason that is not fully one side’s fault.',
        'No refund of the job price: the work was done as agreed and approved, or released automatically after proof of work with no dispute opened in time. Problems found later may be covered by Sleek Protection (see below).',
        'Fees: a booking fee is refundable only until the artisan replies in the chat (or if the artisan cancels or breaks these terms). An inspection or consultancy fee is refundable until the inspection or consultation is done.',
        'Materials: money paid to Sleek Services for materials follows the Sleek Services rules (wrong, damaged or undelivered items are refunded). Materials the customer bought elsewhere are between the customer and that shop, but if the artisan asked for the wrong items or damaged them, that can be taken into account in a split.',
        'Refunds go back to the original payment method, usually within [5–10 working days]. ' + (you ? 'You will see each refund in the job timeline.' : 'Sleek’s commission is not charged on refunded money. Refunds never come out of money already paid to you, except after a lost chargeback (see Money).'),
      ],
    },
    {
      heading: 'Splits: when money is divided between both sides',
      body: [
        'A split divides the money in Sleek Protect Pay for a job between the customer (refund) and the artisan (payment). Sleek uses splits so that neither side loses everything when a job only partly worked out.',
        'Situations that call for a split: (a) part of the work is finished and the rest is not; (b) the work is finished but has defects the artisan cannot or will not fix within a reasonable time; (c) the customer changes or reduces the work after it started; (d) the job has to stop for a reason outside anyone’s control after work began (for example a power outage, flooding, a curfew or a safety risk); (e) both sides share the blame; (f) the customer prevents the artisan from finishing (for example refuses access after the work started); (g) materials were bought for the job but not used, or were wrong; (h) the artisan damaged something during the work and the damage is offset against payment.',
        'How a split is worked out: the share of the agreed work that was actually completed to an acceptable standard, judged from the before and after photos, the chat, check-ins and any inspection; plus or minus costs that were reasonably spent (for example materials the artisan bought with receipts); minus the reasonable cost of fixing defects or damage caused by the artisan.',
        `Example: the agreed price is ₦50,000 for tiling two rooms. One room is finished well, the second is half done when the job stops. Completed work is about 75%, so ₦37,500 is released to the artisan${you ? '' : ' (you receive ₦30,000 after Sleek’s 20%)'} and ₦12,500 is refunded to the customer.`,
        'Agreeing a split yourselves: either side can propose a split in the job (“Propose a split”). The other side has 48 hours to accept, counter or ask Sleek to decide. A split you both accept is final and is carried out at once. [Sleek to confirm the in-app split proposal flow before launch.]',
        `If you don’t agree, open a dispute and Sleek decides the split (see Disputes).${you ? '' : ' Sleek’s 20% applies only to the part released to you.'} Booking fees are not part of a split unless the artisan broke these terms.`,
        you ? 'You will never be asked to pay more than the price you agreed, unless you agree extra work in the app.' : 'You will never receive less than your share of properly completed work because of something that was the customer’s fault.',
      ],
    },
    disputes(who),
    {
      heading: 'Other situations and what happens',
      body: [
        `The customer is not home at the agreed time: the customer no-show rule applies after the artisan has checked in at the door, reported nobody there in the app and waited 30 minutes (from the booked start time at the earliest).`,
        'The customer won’t be at the address: before paying, they choose who meets the artisan. Someone else gets the door code by SMS with the artisan’s photo. If nobody will be there, the customer sees the artisan’s selfie and location and lets them start from their phone.',
        'The person at the door is not the artisan in the app, the door code is wrong 4 times, or the selfie doesn’t match twice: the job can’t start and Sleek support is alerted at once to call both sides. If the wrong person came, the customer is refunded in full.',
        'The artisan is running late: they must tap “On my way” and tell the customer in the app before the window starts. 15–30 minutes late without notice: a warning. 30–60 minutes: the customer can cancel free with a full refund including fees, and the artisan gets 1 strike; if the customer goes ahead, 10% of the job price is returned to the customer from the artisan’s payment. More than 60 minutes: an artisan no-show.',
        'More work is found once the job starts: the artisan stops and explains in the chat. Extra work needs a new price agreed in the price pool and paid into Sleek Protect Pay before it starts. Work done without that agreement does not have to be paid for.',
        'The price of materials changes: the artisan updates the materials list and the customer decides whether to buy. The agreed job price does not change unless both agree a new price in the app.',
        'The job needs more time on the day: the artisan asks for an extension in the app; the customer approves or declines. A declined extension is not a reason to leave unfinished work without telling the customer.',
        'Damage to property: the artisan must report it in the chat with photos straight away. The cost can be taken into account in a split or a dispute decision, and may be covered by Sleek Protection within its limits. Serious damage may also be a matter for insurance or the courts; Sleek will share the job records with both sides on request.',
        'Injury or a safety incident: use SOS in the app and contact emergency services first. Sleek’s safety team suspends the account(s) involved while it investigates and cooperates with the police. Payments are frozen until the facts are clear.',
        'An accusation of theft: report it in the app as soon as possible with any evidence. Sleek suspends the accused account while it investigates, shares records with the police if a report is made, and decides payment through a dispute. False accusations are treated as serious misconduct.',
        'Power outage, fuel scarcity, heavy rain or flooding, a public holiday, a strike, a curfew or civil unrest: either side can reschedule or cancel without penalty if the job cannot safely or reasonably go ahead, as long as they say so in the app as early as possible. If work had started, a split applies.',
        'Illness, bereavement or a family emergency: tell the other side in the app as early as you can. Sleek waives penalties for genuine emergencies once, and more often with evidence.',
        'Someone other than the verified artisan or assigned worker turns up: the customer should not let them start, and should report it in the app. The job is refunded in full and the artisan account is suspended pending review.',
        'Unsafe working conditions (exposed wiring, unsafe height, aggressive animals, threats): the artisan can stop and leave without penalty, after telling the customer and Sleek in the app. Payment for work done is decided by agreement or a split.',
        'Children or vulnerable people at the address: an adult account holder must be present for the whole job unless the service itself is childcare, tutoring or caregiving that was booked for that purpose.',
        'A payment fails or is taken twice: the job does not progress until payment is confirmed. Duplicate payments are refunded automatically, usually within [5–10 working days].',
        'Sleek is down or the app doesn’t work: payment deadlines, auto-release timers and penalty timers are paused for the length of the outage. Nobody is penalised for something Sleek’s systems caused.',
        'The death or serious incapacity of either side: Sleek pauses all timers, refunds unused fees and decides any payment in Sleek Protect Pay fairly with the family or representative.',
      ],
    },
  ];
}

function disputes(who: Who): PolicySection {
  const you = who === 'customer';
  return {
    heading: 'Disputes: how Sleek decides',
    body: [
      you
        ? 'If the work or order isn’t right, open a dispute before you approve it (or before automatic release). Choose the reason, explain, and add photos taken in the app.'
        : 'If the customer opens a dispute, you are told straight away and can respond with your side and photos in the app. You can also open a dispute yourself (for example if a customer refuses to approve finished work without a reason).',
      'The money for that job or order is frozen in Sleek Protect Pay until the dispute is resolved. Nobody can withdraw it.',
      'Each side has 48 hours to give their account and evidence. Sleek may ask both sides questions, ask for more photos, or arrange an inspection by another verified artisan. [Sleek to decide who pays for an independent inspection.]',
      'A member of the Sleek team reviews everything: the chat, the agreed price and scope, the job timeline, check-ins, before and after photos, voice notes, delivery photos and the history of both accounts. Messages sent outside Sleek cannot be verified and carry less weight.',
      'Possible decisions: release the full amount to the artisan or seller; refund the customer in full; split the money (see Splits); ask the artisan to come back and fix the work within an agreed time before release; or arrange for another verified artisan to fix it, paid from the money in Sleek Protect Pay or under Sleek Protection.',
      'Sleek aims to decide within 3 working days of receiving both sides’ evidence, and tells both sides the decision and the reason in writing in the app. [Sleek to confirm the published decision time.]',
      'Appeal: either side can appeal once within 14 days, with new information. A senior member of the Sleek team who was not involved reviews it, and their decision is final within Sleek.',
      'Sleek’s decision is about the money in Sleek Protect Pay. It does not stop either side from going to the Federal Competition and Consumer Protection Commission (FCCPC), a consumer protection agency, mediation or the courts.',
      'Lying, editing photos, threatening the other side or pressuring them to close a dispute leads to the dispute being decided against you and to suspension.',
    ],
  };
}

function guarantee(who: Who): PolicySection {
  const you = who === 'customer';
  return {
    heading: 'Sleek Protection and liability',
    body: [
      'Sleek Protection is Sleek’s service guarantee on eligible jobs: after a job is approved (or released automatically), the customer has 14 days to claim if the work fails because of poor workmanship. Sleek can pay up to ₦50,000 per job (and never more than the job price) towards putting it right, by the same artisan or another verified one. Jobs above ₦300,000 need a custom contract. [Sleek to confirm with its lawyer and insurer, and to list exclusions such as misuse, normal wear, and parts or materials supplied by the customer.]',
      you ? 'To claim, open the job and choose “Claim Sleek Protection” within 14 days, with photos. Sleek usually decides within 3 working days.' : 'An approved Sleek Protection claim caused by poor work counts as a lost dispute on your account. Sleek may ask you to put the work right first.',
      'Sleek runs the marketplace, verification, payments and dispute process. The work itself is done by the artisan (or seller or rider) as an independent professional, not as Sleek’s employee or agent. The artisan is responsible for doing the work safely, legally and with reasonable skill and care, and for having any licence their trade requires.',
      who === 'agency' || who === 'team' ? 'We strongly recommend public liability insurance for teams and agencies, and it may be required for some high-risk trades. Sleek Protection does not replace your own insurance.' : 'Sleek recommends that artisans in high-risk trades (for example electrical, gas, roofing and building work) hold suitable insurance.',
      'Sleek is responsible for doing what these terms say it will do, with reasonable skill and care. Sleek is not responsible for losses it could not reasonably foresee, or for losses caused by events outside its control, but nothing in these terms limits Sleek’s liability for death or personal injury caused by its negligence, for fraud, or for anything else the law does not allow it to limit. [Sleek to agree the wording of any liability cap with its lawyer.]',
    ],
  };
}

function ratings(who: Who): PolicySection {
  return {
    heading: 'Ratings and reviews',
    body: [
      'After a job, customers rate artisans and artisans rate customers (professionalism, clarity and payment behaviour). After an order, customers can rate the seller and rider. Ratings affect ranking and who gets offered work first.',
      'Reviews must be honest and about the job. Sleek removes reviews that contain contact details, insults, discrimination, private information, or that are about something other than the job, and reviews written in exchange for money, discounts or threats.',
      'Asking for a good review in exchange for something, threatening a bad review, or retaliating against someone for an honest review is not allowed.',
      who === 'customer' ? 'Your average rating as a customer is visible to artisans before they accept.' : 'You can reply to a review once, politely. If you believe a review breaks these rules, report it in the app and Sleek will look at it within 3 working days.',
    ],
  };
}

const CONDUCT: PolicySection = {
  heading: 'Keeping everything on Sleek, and respectful behaviour',
  body: [
    'Phone numbers, emails, links, social media handles and requests to pay outside Sleek are blocked in chats, listings, profiles, reviews and photos. Both phone numbers and the exact address unlock automatically once the payment is in Sleek Protect Pay.',
    'Every blocked attempt is recorded. 5 attempts in 30 days suspends the account automatically for review.',
    'Arranging, paying for or completing a job or order outside Sleek after meeting on Sleek leads to permanent removal of both accounts involved, and the work is not covered by Sleek Protect Pay or Sleek Protection.',
    'Treat everyone with respect. Harassment, threats, violence, sexual misconduct, discrimination (including on ethnicity, religion, gender, disability or state of origin), drunkenness or drug use on a job, and filming people without consent lead to immediate suspension while Sleek investigates, and may be reported to the police.',
    'Do not create fake accounts, fake bookings, fake reviews or fake disputes, and do not try to get around verification, the chat filter, payment protection or a suspension.',
  ],
};

function safety(who: Who): PolicySection {
  return {
    heading: 'Safety',
    body: [
      'If you are in danger, call emergency services first (112, or [local numbers]). Then use SOS in the app: it alerts the Sleek safety team and your trusted contact (if you added one) with the job details.',
      'You can share a live trip with a trusted contact while a job or delivery is active. Live location is shared only during an active trip and only with the people involved.',
      who === 'customer' ? 'Keep valuables secured, check the artisan’s name and photo when they arrive, and make sure the person matches the app. Give your door code only once the face matches; never share it in advance.' : 'You can refuse or stop any job where you feel unsafe, after telling the customer and Sleek in the app.',
      'The Sleek safety team responds to SOS alerts [24 hours a day / hours to be confirmed], suspends accounts while it investigates serious reports, and cooperates with the police where the law allows.',
    ],
  };
}

function penalties(who: Who): PolicySection {
  if (who === 'customer')
    return {
      heading: 'Penalties for customers',
      body: [
        'Customer no-show: see “Cancellations and no-shows”. 3 customer no-shows in 90 days: for the next 60 days you must have the full job price in Sleek Protect Pay before an artisan travels to you.',
        'Repeatedly refusing to approve finished work without a reason, or opening disputes that are found to be false: a warning, then a 14-day booking suspension, then permanent removal.',
        'Contact sharing or off-app payment requests: see “Keeping everything on Sleek”.',
        'Abusive or unsafe behaviour towards an artisan, worker, seller or rider: suspension, and permanent removal for serious or repeat cases.',
        'Chargebacks for work you received and approved: the account is suspended until the matter is resolved.',
        PENALTY_NOTE,
      ],
    };
  if (who === 'seller')
    return {
      heading: 'Penalties for sellers',
      body: [
        'Paid order not confirmed and packed within 24 hours: the order is cancelled, the customer refunded, and you get 1 strike.',
        'Wrong, damaged or misdescribed item: the customer is refunded, you pay the return delivery, and repeated cases lead to strikes.',
        'Counterfeit, stolen or prohibited items: the listing is removed, the payout for that order is paused, and the store is suspended pending review. A second offence leads to permanent removal, and Sleek may report it to the authorities.',
        'Contact details in listings or photos, or asking for payment outside Sleek: see “Keeping everything on Sleek”.',
        '3 strikes in 30 days: store hidden for 7 days. 5 strikes in 90 days: account review, which can lead to removal.',
        PENALTY_NOTE,
      ],
    };
  if (who === 'rider')
    return {
      heading: 'Penalties for delivery partners',
      body: [
        'Picking up more than 30 minutes after accepting without telling the seller in the app: a warning and lower priority for new deliveries.',
        'Accepting and then abandoning a delivery without a valid reason: 1 strike.',
        'Lost or damaged items caused by careless handling: after review, the cost may be deducted from your earnings, up to the value of the items.',
        'Asking for extra money, collecting cash, or delivering anywhere other than the address in the app: permanent removal.',
        'Letting someone else use your account, or using a different vehicle from the one you registered: permanent removal.',
        'Dangerous riding or driving reported with evidence, or breaking traffic laws while delivering: suspension pending review.',
        '3 strikes in 30 days: suspended for 7 days. 5 strikes in 90 days: account review.',
        PENALTY_NOTE,
      ],
    };
  const team = who !== 'artisan';
  return {
    heading: 'Penalties',
    body: [
      'Lateness and no-shows: see “Other situations” and “Cancellations and no-shows”. An artisan no-show costs ₦2,000 from earnings and 1 strike.',
      'Cancelling a job that is already paid into Sleek Protect Pay: 1 strike, and it lowers your ranking.',
      'Not replying within 3 hours after a fee is paid: the fee is refunded to the customer in full and it counts against your response rate.',
      'Losing 3 disputes in 90 days, or approved Sleek Protection claims caused by poor work: an account review, which can lead to a skill being revoked.',
      'Sending someone who is not the verified artisan or assigned worker: that person is removed permanently and the account is suspended for 14 days.',
      'Asking for more money than agreed, or for payment outside Sleek: permanent removal.',
      'Fake identity, fake guarantor, forged documents or fake or reused proof-of-work photos: permanent removal, money frozen during the investigation, and a possible police report.',
      team ? 'Strikes, lateness and no-shows by a worker count against the worker and against the team or agency account.' : 'Strikes stay on your record for 90 days.',
      '3 strikes in 30 days: suspended for 7 days. 5 strikes in 90 days: account review, which can lead to removal.',
      PENALTY_NOTE,
    ],
  };
}

const SUSPENSION: PolicySection = {
  heading: 'Suspension, appeals and closing your account',
  body: [
    'Sleek can suspend an account straight away to protect people or money (for example during a safety investigation, suspected fraud or a serious complaint). Otherwise Sleek warns you first and gives you a chance to respond.',
    'You are told the reason for a suspension or removal in the app and by email, unless telling you would put someone at risk or break the law.',
    'Appeals: reply through Support within 14 days. A member of the Sleek team who did not make the original decision reviews it and replies within [5 working days].',
    'While suspended you cannot accept new work or bookings. Money already earned for completed work is still paid, unless it is paused for an open dispute, chargeback or investigation.',
    'You can close your account at any time in Settings once you have no open jobs, orders, disputes or payouts. Sleek keeps some records after closure where the law requires it (see the Privacy Policy).',
    'Sleek can close an account for serious or repeated breaches of these terms, or if Sleek stops offering its service, with notice where possible. Money owed to you is paid out, less any amounts you owe under these terms.',
  ],
};

function lawAndContact(): PolicySection {
  return {
    heading: 'Complaints, law and contact',
    body: [
      `Complaints: contact ${SUPPORT}. Sleek acknowledges complaints within 24 hours and aims to resolve them within [10 working days].`,
      'If a complaint about Sleek itself is not resolved, both sides agree to try mediation first, at [the Lagos Multi-Door Courthouse or another mediator to be named], before going to court. This does not limit your right to complain to the FCCPC, the NDPC or any other regulator. [Sleek’s lawyer to confirm whether arbitration should apply to business accounts.]',
      'These terms are governed by the laws of the Federal Republic of Nigeria.',
      `Sleek: ${ENTITY}. Email: [legal contact email].`,
    ],
  };
}

function privacySummary(): PolicySection {
  return {
    heading: 'Your data',
    body: [
      'How Sleek collects, uses, shares and protects your personal data, and your rights, are explained in the Sleek Privacy Policy, which you also agreed to. In short: Sleek shares only what a job needs, never sells personal data, keeps your phone number and exact address hidden until payment is protected, and keeps only the results of identity checks, not your full ID number.',
    ],
  };
}

// ---------------------------------------------------------------------------
// Account-specific sections
// ---------------------------------------------------------------------------

const CUSTOMER_DUTIES: PolicySection = {
  heading: 'What Sleek expects from you as a customer',
  body: [
    'Describe the job honestly, including anything that makes it harder or riskier (for example the age of the wiring, access problems, pets or stairs). Photos and voice notes help the artisan quote accurately.',
    'Be available at the address in the agreed window, give safe access to the work area and to power and water where needed, and keep children and pets away from the work.',
    'Pay only through Sleek, approve finished work promptly, or open a dispute with a clear reason. Don’t hold approval back to get extra work for free.',
    'Treat artisans, workers and riders with respect. You are responsible for the people at your address during the job.',
  ],
};

const ARTISAN_DUTIES: PolicySection = {
  heading: 'What Sleek expects from you as a professional',
  body: [
    'Do the work you agreed with reasonable skill and care, safely and legally, using suitable materials. Explain the work and the price before you start, and clean up after.',
    'Offer only skills Sleek has approved for you. Keep any licence or certificate your trade requires up to date.',
    'Use only the in-app chat, price pool and payments. Agree any change of price or scope in the app before doing extra work.',
    'Arrive in the agreed window, check in, take before and after photos in the app, and tell the customer early if anything changes.',
    'Respect the customer’s home, property and privacy. Don’t bring anyone who isn’t verified and assigned to the job.',
  ],
};

const TEAM_RULES: PolicySection = {
  heading: 'Running a team on Sleek',
  body: [
    'The team owner is the account holder and is responsible to customers and to Sleek for every job the team takes, including the conduct and quality of every worker.',
    'Teams do not need CAC registration, and a team without it is not flagged. Instead, the owner and every worker must pass full verification: ID with a photo of the physical card, a live face check with live questions, and proof-of-work photos reviewed by the Sleek team. The owner also gives a guarantor who completes both phases.',
    'Add every worker in the app. A worker can be assigned a job only for skills the Sleek team has approved for that worker. Remove workers who leave straight away.',
    'Only the verified worker assigned to a job may attend. The customer sees that worker’s name and photo before they arrive.',
    'Choose a shared calendar (everyone visible to the owner) or individual calendars. You are responsible for not double-booking workers.',
    'How you pay your workers is between you and them. Sleek pays the team account. You must follow Nigerian labour law for anyone you employ.',
  ],
};

const AGENCY_RULES: PolicySection = {
  heading: 'Running an agency or enterprise account',
  body: [
    'Agencies must register with their CAC number (RC or BN). A director or owner passes full identity verification and gives a guarantor who completes both phases. Without CAC registration the account is flagged and Sleek may cap active jobs until it is confirmed.',
    'Every worker passes full verification and has each skill approved by the Sleek team before being assigned. The agency is responsible for the conduct and quality of all its staff on Sleek jobs.',
    'Agencies can take larger and multi-day jobs. Jobs above ₦300,000, and ongoing contracts, need a written custom contract agreed in the app. [Sleek to provide the custom contract template.]',
    'If a business customer needs invoices, Sleek can issue them for the amounts paid through Sleek. [Sleek to confirm VAT invoicing.]',
    'Repeated use of unverified staff, or fraud by staff, can lead to removal of the whole agency account.',
  ],
};

const SELLER_RULES: PolicySection[] = [
  {
    heading: 'Who can sell',
    body: [
      'Sleek Services is for everyone. Customers, artisans, teams and agencies can open a shop on their own profile from “Sell or rent yours”, and businesses can open a shop-only account. There is one set of seller rules for all of them.',
      'Everyone who lists on Sleek Services must verify their ID first, matched to their live face check. You do it once: it is the same check for your whole account, so a customer or artisan who has verified their ID never needs to do it again, and an artisan who verifies it to list has also done their ID check for jobs. Shop-only seller accounts also need a guarantor before their store opens.',
      'A shop on your profile is part of your account. Strikes and suspensions for selling apply to the whole account, and the other way round.',
    ],
  },
  {
    heading: 'Food, drink and catering items',
    body: [
      'Packaged food and drink must be sealed, labelled, within date and NAFDAC-registered where the law requires it.',
      'Cooked food is not sold as a listing. It is booked as a job from a verified food professional (for example a Chef, Culinary Specialist or Caterer), so it is covered by Sleek Protect Pay and the job rules.',
      'Catering kit (burners, pots, chafing dishes, coolers, food packs) can be sold or rented like any other item. Gas burners and cylinders must be in safe working order and come with their hoses and regulators.',
    ],
  },
  {
    heading: 'Listings',
    body: [
      'List only genuine items you have in stock or can supply within the time shown, with honest titles, descriptions, condition, prices and your own photos. Keep stock levels up to date.',
      'Prohibited: counterfeit or stolen goods, weapons, drugs, hazardous chemicals without the required licence, expired products, items that break Standards Organisation of Nigeria (SON) rules, and anything illegal in Nigeria. [Sleek to publish the full prohibited items list.]',
      'No phone numbers, links or social handles in listings or photos.',
      'Sleek can hide a listing that breaks these rules, and tells you why.',
    ],
  },
  {
    heading: 'Orders and handover',
    body: [
      'Confirm and pack each paid order within 24 hours. Pack items safely for the journey; you are responsible for damage caused by poor packing.',
      'Hand items only to the verified rider shown in the app, after checking their name and plate number.',
      'Orders for materials from an artisan’s list may be delivered to the customer or to the artisan’s job site, as shown in the order.',
    ],
  },
];

const RIDER_RULES: PolicySection[] = [
  {
    heading: 'Deliveries and handling',
    body: [
      'Ride or drive only the vehicle you registered, with a valid licence, insurance and papers as the law requires. Wear a helmet on a motorbike. Follow traffic laws.',
      'Check items against the order at pickup and report anything missing or damaged before you leave.',
      'Keep items safe and dry, and deliver only to the address in the app. If the customer isn’t available, follow the in-app steps (wait, message, and Sleek will tell you whether to return the items).',
      'Customers and sellers see your name, photo, vehicle and plate number, and your phone number once the order is paid. Your live location is shared with the customer only while you are delivering their order.',
      'Accidents: make sure everyone is safe, call emergency services if needed, then report it in the app. Sleek pauses your timers and decides the order fairly.',
    ],
  },
];

const CUSTOMER_UNDER_18: PolicySection = {
  heading: 'If you are under 18',
  body: [
    'You can book jobs on Sleek from age 16. If you are 16 or 17, these extra rules protect you.',
    'When you sign up, you give the name and phone number of your parent or legal guardian, and you confirm that they agree to you using Sleek. Sleek texts them to let them know. They can ask Sleek to close your account or see your data at any time.',
    'When a professional comes to your home, an adult (your parent, guardian or another adult who lives there) should be present for the whole job.',
    'Payments, refunds, splits and disputes work exactly as for adults. Refunds go back to the card or account you paid from.',
    'If you ever feel unsafe, stop the job, leave or ask the professional to leave, and use SOS in the app. Sleek treats any report involving a young person as urgent.',
    '[Sleek’s lawyer to confirm these rules, including whether contracts with 16- and 17-year-olds need a parent or guardian to agree to them.]',
  ],
};

const UNDER_18: PolicySection = {
  heading: 'If you are under 18',
  body: [
    'You can offer a service, sell or deliver on Sleek from age 16. If you are 16 or 17, these extra rules protect you. They apply automatically, using the date of birth you gave and confirmed by your ID.',
    'Your guarantor must be your parent or legal guardian. In their live check they confirm who they are and that they consent to you working on Sleek, and they agree to these terms with you. They can withdraw their consent at any time through Support, which closes your account.',
    'You can offer any trade except high-risk ones (for example electrical work, gas, roofing, building, security, driving, childcare and caregiving). These open on your 18th birthday once your skill proof is approved.',
    'You can only work between 7am and 7pm, and your working hours are kept inside that window. Customers can’t book you outside it. Work must not get in the way of your schooling or training.',
    'Delivery partners under 18 deliver by bicycle only. Motorbikes, cars and vans need an adult driver’s licence.',
    'Your earnings can be paid into your own bank account or your verified parent or guardian’s account.',
    'Never go to a job where you feel unsafe. You can stop and leave any job without penalty after telling the customer and Sleek in the app. Use SOS if you are in danger. Sleek treats any report involving a young professional as urgent.',
    'Your date of birth is seen only by the Sleek team, not by customers.',
    '[Sleek’s lawyer to confirm these rules against the Child Rights Act 2003, state Child Rights Laws, the Labour Act and the NDPA before launch.]',
  ],
};

// ---------------------------------------------------------------------------
// The policies
// ---------------------------------------------------------------------------

function proTerms(who: Pro, title: string, summary: string, extra: PolicySection[]): Policy {
  return {
    id: who,
    title,
    summary,
    sections: [about(who, title), DEFINITIONS, howItWorks(who), verificationPro(who), ...extra, ...(who === 'agency' ? [] : [UNDER_18]), ARTISAN_DUTIES, money(who), protectPay(who), cancellations(who), ...refundsAndSplits(who), guarantee(who), ratings(who), CONDUCT, safety(who), penalties(who), SUSPENSION, privacySummary(), lawAndContact()],
  };
}

export const POLICIES: Policy[] = [
  {
    id: 'terms',
    title: 'Sleek Terms and Conditions',
    summary: 'The general rules for everyone who uses Sleek: who can use it, what Sleek is and isn’t, accounts, payments and Sleek Protect Pay, content, conduct, AI features, liability, complaints and law. Your account’s own terms add the detail.',
    sections: TERMS_SECTIONS,
  },
  {
    id: 'privacy',
    title: 'Sleek Privacy Policy',
    summary: 'What Sleek collects about everyone who uses it (including guarantors), why, who sees it, how long it is kept and your rights. Applies to every account.',
    sections: [
      {
        heading: 'Who we are',
        body: [
          `Sleek is an artisan marketplace operated by ${ENTITY} (“Sleek”, “we”). We are the data controller for personal data processed through the Sleek app, the Sleek website, guarantor links and the Sleek admin console.`,
          'Data Protection Officer: [name], [privacy contact email]. You can also write to us through Support in the app.',
          'This policy follows the Nigeria Data Protection Act 2023 (NDPA) and the guidance of the Nigeria Data Protection Commission (NDPC). [Sleek to confirm its NDPC registration as a data controller of major importance, if applicable.]',
        ],
      },
      {
        heading: 'What we collect',
        body: [
          'Account details: name, phone number, email address, state, city and area, account type, and how you signed in (phone, Google, Apple or email). If you sign in with Google or Apple we receive only your name and email address.',
          'Identity verification: the type of ID you chose (NIN, passport, driver’s licence, voter’s card or another accepted document), its number, a photo of the physical document, a live selfie and liveness video, and the face-match result. The check is carried out by our licensed verification partner. Sleek keeps the result, the document type, the last 4 characters of the number, a one-way fingerprint of the number (so one ID cannot open two accounts) and the document photo for review. We do not keep the full ID number or your face images after the check, except where a review or investigation needs them.',
          'Guarantors: the name, phone number, relationship and occupation you give us; then, from the guarantor themselves, their short live video (in which they say their full name, occupation and an answer to one question), the type and last 4 characters of their ID, a photo of their physical ID, and the face-match result.',
          'Professional accounts also give us: proof-of-work photos taken in the app (showing you at work), certificates where needed, CAC registration details for agencies (teams, sellers and delivery partners don’t need a registered business, but can add a CAC number if they have one), date of birth, workers’ verification details, and payout bank details (we keep the bank name, the last 4 digits and the verified account name; the full number is held by our payment partner).',
          'Delivery partners also give us their vehicle type, plate number and driver’s licence number, and share their live location while they are delivering an order.',
          'Jobs and orders: what you book, sell or deliver, descriptions, voice notes, photos, prices, fees, payment status, ratings, reviews, disputes, splits, refunds and the job timeline.',
          'Chat and support: messages, voice notes and photos in job chats and support conversations. They are checked automatically for contact details before they are delivered, and voice notes may be transcribed by Sleek AI so the other side can read them.',
          'Location: your area at all times; your exact address only after payment is in Sleek Protect Pay; live location only during an active delivery or an artisan’s trip to you, and only while that trip is active.',
          'Payments: payment method type, amount, reference and status. Card details are handled by our payment partner and never reach Sleek.',
          'Device and safety data: device type, app version, sign-in times, IP address and approximate location, used to secure accounts and stop fraud.',
        ],
      },
      {
        heading: 'Why we use it (and our legal basis)',
        body: [
          'To run the service you asked for: accounts, bookings, Sleek Protect Pay, payouts, deliveries and support (contract).',
          'To keep people safe and stop fraud: identity checks, guarantor checks, reviews of proof-of-work photos by the Sleek team, blocking contact sharing, detecting fake or duplicate accounts, investigating safety reports and disputes (legitimate interests and legal obligation).',
          'To meet legal duties: tax, accounting, anti-money-laundering and responding to lawful requests from authorities (legal obligation).',
          'To improve Sleek: matching, pricing guidance and fraud models, using data that is aggregated or de-identified where possible (legitimate interests).',
          'Marketing messages only with your consent. You can switch them off at any time in Notification settings.',
          'Biometric data (face images and face templates) is sensitive personal data. We process it only for identity verification, with your explicit consent given when you start the face check (and the guarantor’s explicit consent when they start their live check).',
        ],
      },
      {
        heading: 'Who sees it',
        body: [
          'Other users see only what a job needs: customers see an artisan’s name, photo, approved skills, ratings and area; artisans see a customer’s first name, area and rating. Phone numbers and the exact address are shared only after payment is in Sleek Protect Pay. Nobody else on Sleek sees your ID, your ID photo or your guarantor’s details.',
          'Each account sees only its own terms, dashboard and data. A customer cannot see an artisan’s, seller’s or rider’s account terms, earnings or verification, and the other way round.',
          'Sleek team members see personal data only as their role needs (for example the verification team sees ID photos and videos; finance sees payments). Phone numbers and addresses are hidden from staff unless they record a reason, and every view and action is in an audit log.',
          'Service providers acting for Sleek under contract: payments (for example Paystack), identity verification (for example Smile ID, Prembly or Youverify), SMS (for example Termii), email (for example Resend), maps (for example Google Maps Platform), secure file storage (for example Cloudflare R2) and photo text checks (for example Google Cloud Vision). [Final provider list.]',
          'Your guarantor is told your name and that you named them. They do not see your ID or anything else about your account.',
          'Authorities, when the law requires it or to protect someone’s safety.',
          'Ugent, Me AI’s personal assistant, only if you link it yourself; it can act only with your confirmation and you can unlink it at any time.',
          'We do not sell personal data.',
        ],
      },
      {
        heading: 'Notice to guarantors',
        body: [
          'If someone named you as their guarantor, Sleek received your name, phone number, relationship and occupation from them, and texts you a code and then a private link (valid for 48 hours).',
          'If you complete the live check, Sleek receives your short video, your ID details and a photo of your physical ID, and runs a liveness and face-match check. The Sleek team reviews it to confirm you are a real person who knows the applicant.',
          'Being a guarantor on Sleek means you confirm that you know the person and believe them to be honest. [Sleek’s lawyer to confirm whether a guarantor takes on any financial liability; this draft assumes they do not.] Sleek may contact you if there is a serious problem with the person’s account.',
          'If the person is 16 or 17, you must be their parent or legal guardian, and in your live check you also confirm that you consent to them working on Sleek and to Sleek processing their data.',
          'You can refuse, ignore the messages, or later withdraw as a guarantor through Support; the person will then need a new guarantor. You have the same data rights as any other user (see “Your rights”).',
        ],
      },
      {
        heading: 'Transfers outside Nigeria',
        body: ['Some providers store or process data outside Nigeria. When they do, we rely on the safeguards allowed by the NDPA (adequacy, contractual clauses or your consent) and we choose providers with strong security. [List of countries and safeguards.]'],
      },
      {
        heading: 'How long we keep it',
        body: [
          'Account and job records: while your account is open, then 6 years for tax and dispute purposes.',
          'Chat messages and voice notes: 2 years after the job closes, longer if a dispute or investigation needs them.',
          'Live location during a trip: deleted 30 days after the trip ends unless needed for a safety case or dispute.',
          'Proof-of-work photos: while the skill is active on your account, then 1 year.',
          'Identity results and ID document photos: while the account exists, then [2 years] for ID photos and 6 years for results. Face images are not kept by Sleek after the check.',
          'Guarantor videos and ID photos: while the account they guarantee is open, then [1 year], unless needed for an investigation.',
          'Blocked messages and safety reports: 3 years.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          'You can ask to see your data, correct it, get a copy in a common format, object to some uses, withdraw consent, or delete your account (Settings → Privacy, or through Support). We reply within 30 days.',
          'Some data must be kept after deletion where the law requires it (for example payment records) or to settle open disputes.',
          'You can complain to the Nigeria Data Protection Commission (ndpc.gov.ng).',
        ],
      },
      { heading: 'Security', body: ['Data is encrypted in transit and at rest. Staff access is limited by role and protected by a password, a personal PIN and a one-time code. Every staff action is recorded in an audit log that cannot be deleted. If a personal data breach is likely to put you at risk, we tell the NDPC within 72 hours and tell you without undue delay.'] },
      {
        heading: 'Age, children and young professionals',
        body: [
          'We ask everyone for their date of birth. Nobody under 16 can open a Sleek account. From 16 you can book jobs, offer a service, sell or deliver. Agencies must be run by an adult, and guarantors must be adults.',
          'For anyone aged 16 or 17, we process their personal data with the consent of their parent or legal guardian, as the NDPA requires for children. A customer names their parent or guardian at sign-up, and we text that parent or guardian. A professional’s parent or guardian must be their guarantor and gives consent in their live check. The guardian can ask to see, correct or delete the young person’s data, and can withdraw consent, which closes the account.',
          'We collect no more about a young professional than about an adult, and we never use their data for marketing without their guardian’s consent. Their date of birth is seen only by the Sleek team, not by customers. Sleek uses it to apply the under-18 rules (no high-risk trades, work only between 7am and 7pm, and deliveries by bicycle only).',
          'We also collect the name and phone number of a 16- or 17-year-old customer’s parent or guardian, only to tell them about the account and to act on their requests. Artisans may provide services to households with younger children (for example tutoring or childcare), but children under 16 cannot use Sleek. [Sleek’s lawyer to confirm the age rules and the NDPA consent approach.]',
        ],
      },
      { heading: 'Changes', body: ['We will tell you in the app and by email before material changes take effect, and ask you to agree again where the law requires it.'] },
    ],
  },
  {
    id: 'customer',
    title: 'Customer Terms',
    summary: 'How booking and paying works for customers, what happens with cancellations, refunds, splits and disputes, Sleek Protection, and the rules both sides follow.',
    sections: [about('customer', 'Customer Terms'), DEFINITIONS, howItWorks('customer'), VERIFICATION_CUSTOMER, CUSTOMER_UNDER_18, CUSTOMER_DUTIES, money('customer'), protectPay('customer'), cancellations('customer'), ...refundsAndSplits('customer'), guarantee('customer'), ratings('customer'), CONDUCT, safety('customer'), penalties('customer'), SUSPENSION, privacySummary(), lawAndContact()],
  },
  proTerms('artisan', 'Artisan Terms', 'For individual artisans: verification (ID, two-phase guarantor, proof-of-work photos reviewed by Sleek), your fees and Sleek’s 20%, getting paid, cancellations, refunds, splits, disputes and penalties.', []),
  proTerms('team', 'Team Account Terms', 'For teams: full verification for the owner and every worker (no CAC needed), running jobs with workers, fees and Sleek’s 20%, refunds, splits, disputes and penalties.', [TEAM_RULES]),
  proTerms('agency', 'Agency & Enterprise Terms', 'For agencies and companies: CAC and director verification, staff verification, larger contracts, fees and Sleek’s 20%, refunds, splits, disputes and penalties.', [AGENCY_RULES]),
  {
    id: 'seller',
    title: 'Sleek Services Seller Terms',
    summary: 'For anyone selling or renting on Sleek Services: who can sell, food and catering items, listings, orders and handover, fees, returns, rentals, refunds, splits, disputes and penalties.',
    sections: [about('seller', 'Sleek Services Seller Terms'), DEFINITIONS, howItWorks('seller'), verificationPro('seller'), UNDER_18, ...SELLER_RULES, money('seller'), protectPay('seller'), cancellations('seller'), ...refundsAndSplits('seller'), ratings('seller'), CONDUCT, safety('seller'), penalties('seller'), SUSPENSION, privacySummary(), lawAndContact()],
  },
  {
    id: 'rider',
    title: 'Sleek Delivery Partner Terms',
    summary: 'For riders and drivers: verification, safe handling, timing, Sleek’s 20% of delivery fees, cancellations, lost or damaged items, disputes and penalties.',
    sections: [about('rider', 'Sleek Delivery Partner Terms'), DEFINITIONS, howItWorks('rider'), verificationPro('rider'), UNDER_18, ...RIDER_RULES, money('rider'), cancellations('rider'), ...refundsAndSplits('rider'), ratings('rider'), CONDUCT, safety('rider'), penalties('rider'), SUSPENSION, privacySummary(), lawAndContact()],
  },
];

export const policy = (id: PolicyId) => POLICIES.find((p) => p.id === id)!;

/** Everyone agrees to the Terms and Conditions and the Privacy Policy, plus (and can see only) their own account terms. */
export function policiesFor(kind: AccountKind): PolicyId[] {
  const own: Record<AccountKind, PolicyId> = { customer: 'customer', individual: 'artisan', team: 'team', agency: 'agency', seller: 'seller', rider: 'rider' };
  return ['terms', 'privacy', own[kind]];
}

/** Policies an account can read: its own (as policiesFor), plus the Seller Terms, because anyone can open a shop on Sleek Services. */
export function visiblePolicies(kind: AccountKind): PolicyId[] {
  const own = policiesFor(kind);
  return kind === 'rider' || own.includes('seller') ? own : [...own, 'seller'];
}

/** The account kind of a signed-in user, for policy visibility. */
export function accountKindOf(u: { role: string; accountType?: string } | undefined): AccountKind | undefined {
  if (!u) return undefined;
  if (u.role === 'customer') return 'customer';
  if (u.role === 'seller') return 'seller';
  if (u.role === 'rider') return 'rider';
  if (u.role === 'artisan') return (u.accountType as AccountKind) ?? 'individual';
  return undefined;
}

export function policyMarkdown(p: Policy): string {
  return [`# ${p.title}`, '', `_Version ${POLICY_VERSION} · DRAFT for review. Items in [square brackets] need Sleek’s details or decisions; have a Nigerian lawyer review before launch._`, '', p.summary, '', ...p.sections.flatMap((s) => [`## ${s.heading}`, '', ...s.body.map((b) => `- ${b}`), ''])].join('\n');
}
