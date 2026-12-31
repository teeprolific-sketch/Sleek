import type { PolicySection } from './policies';

/**
 * Sleek Terms and Conditions: the general rules for everyone who uses Sleek
 * (customers, artisans, teams, agencies, sellers, delivery partners, guarantors
 * using a link, and visitors). Each account's own terms add the detail for that
 * account type. DRAFT for legal review; [brackets] need Sleek's details.
 */
const ENTITY = '[Me AI legal entity name], RC [number], [registered address], Nigeria';

export const TERMS_SECTIONS: PolicySection[] = [
  {
    heading: '1. Agreement',
    body: [
      `These Terms and Conditions (“Terms”) are an agreement between you and ${ENTITY} (“Sleek”, “we”, “us”, “our”). They apply to the Sleek mobile app, the Sleek website, guarantor links, Sleek Services and any other product or service Sleek offers (together, the “Platform”).`,
      'By creating an account, ticking “I agree”, or using the Platform in any way, you accept these Terms, the Sleek Privacy Policy and the terms for your account type (Customer, Artisan, Team, Agency, Sleek Services Seller or Delivery Partner Terms). Together these form the whole agreement between you and Sleek.',
      'If these Terms and your account terms say different things, your account terms apply for that account type. If anything in them conflicts with Nigerian law that cannot be changed by agreement, the law applies.',
      'If you do not agree, do not use the Platform.',
    ],
  },
  {
    heading: '2. Words used in these Terms',
    body: [
      '“User” means anyone who uses the Platform. “Customer” means a user who books work or orders from Sleek Services. “Professional” means an artisan, a team or agency and its workers, a Sleek Services seller, or a delivery partner.',
      '“Job” means work booked through the Platform. “Order” means a Sleek Services purchase or rental. “Content” means anything shared on the Platform: text, voice notes, photos, videos, reviews, listings, profile and shop page details.',
      '“Sleek Protect Pay” means the protected payment for a job, fee or order, processed through Sleek’s licensed payment partner. “Sleek Protection” means Sleek’s post-job service guarantee on eligible jobs.',
      'Other words have the meaning given in your account terms.',
    ],
  },
  {
    heading: '3. Who can use Sleek',
    body: [
      'You must be at least 16 years old to use Sleek. Users aged 16 or 17 may use Sleek only with the consent of a parent or legal guardian, and extra protections apply (see your account terms). Agencies must be run by an adult.',
      'You must give true, accurate and complete information, keep it up to date, and use only your own identity. One person may hold one account of each type.',
      'You must not use Sleek if Sleek has removed you before, if the law does not allow you to, or on behalf of someone who has been removed.',
      'If you use Sleek for a business, you confirm you are allowed to act for it, and these Terms bind that business too.',
    ],
  },
  {
    heading: '4. What Sleek is (and isn’t)',
    body: [
      'Sleek is a marketplace. It helps customers find verified independent professionals, agree a price, pay safely through Sleek Protect Pay, and resolve problems fairly. Sleek Services is open to everyone: any verified user, whether a customer, an artisan, a team, an agency or a dedicated shop, can sell or rent tools, materials, equipment and supplies (including event and catering kit), delivered by verified delivery partners.',
      'When you open a shop on your profile, the Sleek Services Seller Terms apply to your listings, orders and rentals, on top of the terms for your own account. You keep one profile: your shop is part of it, and breaking the seller rules can affect your whole account.',
      'Professionals are independent. They are not Sleek’s employees, agents or partners. The professional, not Sleek, is responsible for doing the work, providing the goods or making the delivery safely, legally and with reasonable skill and care.',
      'Sleek checks identities, guarantors and skills, and reviews proof-of-work photos before professionals can work. These checks lower risk but cannot remove it. Sleek does not guarantee any professional’s work, except as set out for Sleek Protection.',
      'Ratings, rankings, price guides, badges and AI suggestions are there to help you decide. They are based on information available to Sleek and are not promises about a particular job.',
    ],
  },
  {
    heading: '5. Your account and security',
    body: [
      'You can sign in with your phone number, Google, Apple or email. You are responsible for everything done through your account and for keeping your phone, sign-in details and one-time codes private.',
      'Never share a one-time code. Sleek staff will never ask for it.',
      'Tell Sleek straight away through Support if you think someone else has used your account. Sleek may pause the account to protect you while it checks.',
      'Sleek may ask you to verify again at any time, for example after a change of phone, name, payout account or device, after a safety report, or at random.',
    ],
  },
  {
    heading: '6. Verification',
    body: [
      'Everyone on Sleek does a live face check when they join. Customers verify with that face check only (no ID card), before their first booking. Artisans, teams and agencies also choose the trades they offer and send proof of their work (a video, recorded live in Sleek or posted from their phone, with their face showing), which the Sleek team must approve before their first job. After their first transaction on Sleek (their first job, or their first listing on Sleek Services) they must finish the rest before anything new: a photo of their physical ID matched to their face, a guarantor (SMS code, then a live video and their own ID), and CAC or team details for teams and agencies. They are shown as Sleek Verified only once all of this is done. Anyone who lists on Sleek Services must verify their ID first; it is one check per person and counts across the whole account. Riders verify their ID, a guarantor and their vehicle before they can deliver.',
      'Using a fake, borrowed or altered identity, document, video or guarantor is fraud. It leads to permanent removal and may be reported to the police.',
      'Sleek may refuse, pause or revoke any verification it cannot confirm, and tells you the reason unless doing so would put someone at risk or break the law.',
    ],
  },
  {
    heading: '7. Bookings, orders and agreements between users',
    body: [
      'A job is an agreement between the customer and the professional. It is formed when both accept a price in the price pool and the payment goes into Sleek Protect Pay. An order is an agreement between the customer and the seller, formed when the order is paid.',
      'Sleek is not a party to those agreements, but these Terms and your account terms set rules both sides must follow, and Sleek enforces them (for example through refunds, splits, dispute decisions and penalties).',
      'Agree the scope and price of all work in the app before it starts. Extra work needs a new agreement in the app.',
      'Keep all communication about a job or order in the Sleek chat until the payment is in Sleek Protect Pay. Arranging or paying for work outside Sleek after meeting on Sleek is not allowed and is not protected.',
    ],
  },
  {
    heading: '8. Payments, fees and Sleek Protect Pay',
    body: [
      `All payments for jobs, fees and orders are made through the Platform into Sleek Protect Pay, which is processed by Sleek’s licensed payment partner, [name of licensed payment partner]. Card details are handled only by the payment partner.`,
      'The payment is protected until it is released to the professional, refunded to the customer, or split between them, under the rules in your account terms. Releases happen when the customer approves, automatically after the published time if they don’t respond, or by agreement or a Sleek decision in a dispute.',
      'Professionals pay Sleek a commission, set out in their account terms. Any charge to customers is shown before they pay. [Sleek to confirm whether any customer service fee applies.] Prices are in Naira and include any VAT that applies. [Sleek to confirm VAT treatment.]',
      'Refunds go back to the original payment method, usually within [5–10 working days], depending on the bank.',
      'Never send money to a personal account for anything you found on Sleek. Sleek cannot protect payments made outside the Platform.',
    ],
  },
  {
    heading: '9. Sleek Protection',
    body: [
      'Eligible jobs have Sleek Protection for 14 days after approval: if the work fails because it was done badly, Sleek helps put it right, up to ₦50,000 or the job price if lower, by the same professional or another verified one.',
      'Sleek Protection is a service guarantee, not insurance. It has limits and exclusions, set out on the “Your protection on Sleek” page and in the Customer Terms.',
    ],
  },
  {
    heading: '10. Your content',
    body: [
      'You own the content you share. You give Sleek a non-exclusive, worldwide, royalty-free licence to host, store, copy, process, display and share it as needed to run, improve, promote and protect the Platform, for as long as it is on the Platform and for the retention periods in the Privacy Policy.',
      'Photos and videos on a professional’s shop page and in reviews may be shown to other users and used in Sleek’s promotion of that professional or of Sleek, without payment. [Sleek to confirm promotional use with its lawyer.] You can remove shop page content at any time; copies already shared may take a short time to disappear.',
      'You confirm you have the right to share your content, that it is true, and that it does not break anyone’s rights or the law. Don’t share photos of people without their permission, or anything that shows where a customer lives.',
      'Sleek may check, refuse, blur, edit (for example to remove contact details) or remove any content that breaks these Terms, and may keep a record of it for safety and legal reasons.',
    ],
  },
  {
    heading: '11. Things you must not do',
    body: [
      'Share or ask for phone numbers, emails, links, social handles or bank details in chat before payment is in Sleek Protect Pay, or ask to pay or be paid outside Sleek.',
      'Harass, threaten, abuse, discriminate against or endanger anyone, or behave in a sexual way towards anyone, on or off the Platform in connection with a job or order.',
      'Lie about yourself, your skills, your work, a job, an item or a dispute; post fake reviews; or pay or pressure anyone for a review.',
      'List or ask for anything illegal, stolen, counterfeit, dangerous or prohibited, or services that need a licence you don’t have.',
      'Create more than one account of a type, share or sell an account, or get round verification, chat screening, payment protection, a suspension or a removal.',
      'Copy, scrape, reverse-engineer, overload, attack or interfere with the Platform or its security, or use bots, except as Sleek allows in writing.',
      'Use Sleek to collect other users’ personal data, or contact users for purposes other than the job or order you share.',
      'Breaking these rules can lead to warnings, penalties, suspension, permanent removal, withheld payouts for the amount concerned, and reports to the police or regulators.',
    ],
  },
  {
    heading: '12. Ratings and reviews',
    body: [
      'Customers and professionals rate each other after a job. Reviews must be honest and about the job. Sleek may remove reviews that break these Terms but will not remove a review just because it is negative.',
    ],
  },
  {
    heading: '13. Sleek AI, Ugent and automated features',
    body: [
      'Sleek uses automated tools to help: chat screening for contact details, photo checks, voice-note transcription, price guides, fee suggestions, matching (“Find me someone”), the live ordering agent and Ugent, Me AI’s assistant.',
      'Automated suggestions can be wrong. You are responsible for checking anything before you accept, pay or act on it. Ugent and the live agent can act only with your confirmation.',
      'Important decisions about your account (such as removal, verification revocation or a dispute decision) are made or reviewed by a person at Sleek, and you can ask for a review.',
    ],
  },
  {
    heading: '14. Location, notifications and messages',
    body: [
      'Sleek uses your area to show nearby professionals and estimate distance. Live location is used only during an active trip or delivery, and only shared with the people involved.',
      'Sleek sends notifications, SMS and emails needed to run your account and jobs. You can control most notifications in Settings; some (such as security, payment and safety messages) cannot be switched off.',
      'Marketing messages are sent only with your consent, and you can stop them at any time.',
    ],
  },
  {
    heading: '15. Third-party services',
    body: [
      'Sleek uses trusted providers for payments, identity checks, SMS, email, maps, storage and photo checks. Their own terms may also apply to you when you use them through Sleek (for example the payment partner’s terms when you pay). Sleek is not responsible for services it does not control, but chooses providers carefully and holds them to its standards.',
      'Signing in with Google or Apple is also subject to their terms.',
    ],
  },
  {
    heading: '16. Sleek’s rights in the Platform',
    body: [
      'The Platform, the Sleek name and logo, the design, software and content created by Sleek belong to Sleek or its licensors. You get a personal, limited, non-transferable, revocable right to use the app for its intended purpose while you follow these Terms. Nothing else is licensed to you.',
      'If you send ideas or feedback, Sleek may use them freely without paying you.',
    ],
  },
  {
    heading: '17. Changes to the Platform and these Terms',
    body: [
      'Sleek may change, add or remove features, trades, cities, fees and rules to improve the Platform, meet the law or keep people safe.',
      'For changes to these Terms that affect your rights or money, Sleek tells you in the app and by email at least 14 days before they take effect, and asks you to agree again where the law requires it. Changes needed by law or to stop fraud or a safety risk may take effect sooner.',
      'Some features are marked “beta” (for example Yoruba, Hausa and Igbo translations). They may change and may contain mistakes.',
    ],
  },
  {
    heading: '18. Availability',
    body: [
      'Sleek works hard to keep the Platform available and secure, but it may sometimes be slow or unavailable, for example during maintenance, network or power problems, or events outside Sleek’s control. When Sleek’s systems cause a delay, payment, release and penalty timers are paused, and nobody is penalised for it.',
    ],
  },
  {
    heading: '19. Suspension, removal and closing your account',
    body: [
      'Sleek may warn, restrict, suspend or remove an account that breaks these Terms or your account terms, or to protect users, the Platform or the public. In serious cases this can happen straight away.',
      'You are told the reason unless that would put someone at risk or break the law. You can appeal through Support within 14 days. A member of the Sleek team who did not make the original decision reviews it.',
      'You can close your account at any time in Settings once you have no open jobs, orders, disputes or payouts. Money owed to you is paid out, less any amount you owe under these Terms. Some records are kept as the law requires (see the Privacy Policy).',
      'Sections that by their nature should continue after closure (for example payments owed, content licences already used, liability, disputes and law) continue to apply.',
    ],
  },
  {
    heading: '20. Disclaimers',
    body: [
      'Apart from what these Terms and your account terms expressly promise, the Platform is provided “as is” and “as available”. Sleek does not promise that any professional, customer, item, price guide or suggestion will meet your needs, or that the Platform will be free from errors.',
      'Nothing in these Terms takes away rights you have under the Federal Competition and Consumer Protection Act 2018, the Nigeria Data Protection Act 2023 or any other law that cannot be excluded.',
    ],
  },
  {
    heading: '21. Limits on liability',
    body: [
      'Sleek is responsible for doing what these Terms say it will do, with reasonable skill and care.',
      'As far as the law allows, Sleek is not responsible for: the acts or omissions of users; losses it could not reasonably foresee; indirect losses such as loss of profit, business or opportunity; or losses caused by events outside its reasonable control.',
      'As far as the law allows, Sleek’s total liability to you for any claim about a job or order is limited to the amount paid through the Platform for that job or order, plus any Sleek Protection payment due. [Sleek’s lawyer to confirm the cap.]',
      'Nothing in these Terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else the law does not allow to be limited.',
    ],
  },
  {
    heading: '22. Your responsibility to Sleek',
    body: [
      'If you break these Terms or the law, or your content or work causes a claim against Sleek, you agree to cover Sleek’s reasonable losses and costs from that claim, to the extent the claim was caused by you. This does not apply to anything Sleek caused.',
    ],
  },
  {
    heading: '23. Events outside anyone’s control',
    body: [
      'Neither Sleek nor any user is responsible for failing to do something because of events outside their reasonable control, such as flooding, fire, epidemics, strikes, curfews, civil unrest, government action, or widespread power, network or banking outages. The affected side must tell the other in the app as early as possible. Jobs and orders affected are rescheduled, cancelled, refunded or split under your account terms.',
    ],
  },
  {
    heading: '24. Complaints and disputes',
    body: [
      `Complaints: contact Support in the app (Help → Talk to Support), [support email] or [support phone number]. Sleek acknowledges complaints within 24 hours and aims to resolve them within [10 working days]. Support can reply in English, Pidgin, Yoruba, Hausa or Igbo.`,
      'Disputes between users about a job or order are handled through the Sleek dispute process in the account terms, with a second review if asked for within 14 days.',
      'If a dispute with Sleek itself isn’t resolved, both sides agree to try mediation first, at [the Lagos Multi-Door Courthouse or another mediator to be named], before going to court. This does not stop you complaining to the FCCPC, the NDPC or any other regulator.',
    ],
  },
  {
    heading: '25. Law',
    body: [
      'These Terms are governed by the laws of the Federal Republic of Nigeria. The courts of [Lagos State] have jurisdiction, without affecting any right you have to bring a claim where you live. [Sleek’s lawyer to confirm.]',
    ],
  },
  {
    heading: '26. General',
    body: [
      'Sleek may transfer its rights and duties under these Terms to another company, for example if Sleek is reorganised or sold, and will tell you. You may not transfer your account or these Terms without Sleek’s written agreement.',
      'If any part of these Terms is found invalid, the rest still applies. If Sleek doesn’t enforce a right straight away, it can still enforce it later.',
      'Notices to you are sent in the app, by SMS or to your email. Notices to Sleek go through Support or to [legal contact email].',
      'These Terms are written in English. Translations are for convenience; if they differ, the English version applies.',
      `Sleek: ${ENTITY}. Email: [legal contact email].`,
    ],
  },
];
