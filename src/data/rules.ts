/**
 * Sleek's strict rules, explained. Shown wherever a rule might feel like it's
 * in the way ("Why?" links), so people understand what it protects them from.
 */
export type RuleId = 'contacts' | 'payInApp' | 'cameraOnly' | 'verification' | 'guarantor' | 'pricePool' | 'autoRelease' | 'bookingFee' | 'reviewFirst' | 'proof';

export interface RuleInfo {
  title: string;
  rule: string;
  why: string;
  forCustomers: string;
  forPros: string;
}

export const RULES: Record<RuleId, RuleInfo> = {
  contacts: {
    title: 'Why phone numbers are hidden at first',
    rule: 'Phone numbers, emails, links and social handles are blocked in chat until the job price is in Sleek Protect Pay. Then both numbers unlock automatically.',
    why: 'Most scams start by moving the conversation off the app, where nobody can see what was agreed and payment isn’t protected.',
    forCustomers: 'Nobody can pressure you to pay outside Sleek, and if something goes wrong, the chat is the record Sleek uses to help you.',
    forPros: 'Customers can’t take your work and refuse to pay. Everything agreed in chat counts in your favour in a dispute.',
  },
  payInApp: {
    title: 'Why every payment goes through Sleek',
    rule: 'All fees and job prices are paid into Sleek Protect Pay, never to a personal account.',
    why: 'Money in Sleek Protect Pay is protected and can’t disappear. It’s released when the work is approved, or refunded or split fairly if it isn’t.',
    forCustomers: 'You only pay for work you approve. Payments outside Sleek have no protection at all.',
    forPros: 'The money is already there before you start, so you never chase payment.',
  },
  cameraOnly: {
    title: 'Why photos and videos are taken live',
    rule: 'Photos and videos are taken with the Sleek camera, not picked from the gallery. The one exception is a proof-of-work video, which can be posted from your phone: your face must show, and the Sleek team watches every one.',
    why: 'Live pictures can’t be borrowed from the internet or someone else’s work, and they can be checked for hidden phone numbers.',
    forCustomers: 'The work, proof photos and IDs you see are real and recent.',
    forPros: 'Your genuine work can’t be copied by someone pretending to be you.',
  },
  verification: {
    title: 'Why verification is so thorough',
    rule: 'Everyone starts with a live face check. Professionals also send a video of their work, face showing, which the Sleek team must approve before their first job. After their first job or listing they prove their ID (with a photo of the real card) and name a guarantor.',
    why: 'People let professionals into their homes. Proper checks are what make that safe, and they keep fake accounts out.',
    forCustomers: 'Everyone you book is a real, checked person with someone who vouches for them.',
    forPros: 'Being verified sets you apart from unverified competitors, and customers trust you from the first job.',
  },
  guarantor: {
    title: 'Why a guarantor is needed',
    rule: 'Every professional names a guarantor who confirms by SMS, then records a short live video and photographs their own ID.',
    why: 'A real person who knows you and is willing to stand behind you is one of the strongest protections against fraud.',
    forCustomers: 'The professional has someone who knows them and vouched for them.',
    forPros: 'It’s a one-off step, and it tells customers you have nothing to hide.',
  },
  pricePool: {
    title: 'Why prices are agreed in the price pool',
    rule: 'Either side proposes or counters in the price pool. Once both accept, the price is locked.',
    why: 'A clear agreed price stops arguments later. Locked means nobody can change it after the work starts.',
    forCustomers: 'No surprise charges. Extra work needs a new agreement you approve.',
    forPros: 'What was agreed is what you get, and it’s already protected in Sleek Protect Pay before you start.',
  },
  autoRelease: {
    title: 'Why payment is released automatically',
    rule: 'If the customer neither approves nor disputes in time (24, 48 or 72 hours after proof of work, depending on job size), the payment is released.',
    why: 'Finished work should be paid for. The time gives customers a fair chance to check the work, with a reminder before it runs out.',
    forCustomers: 'Check the work and open a dispute before the time runs out if something isn’t right.',
    forPros: 'You’re never left waiting forever for a customer who doesn’t respond.',
  },
  bookingFee: {
    title: 'Why some artisans charge a booking fee',
    rule: 'An artisan can set a booking fee for a trade (₦0 means none). It’s paid after they accept, and becomes theirs once they reply.',
    why: 'It shows the request is serious and pays for the artisan’s time looking at it. If they don’t reply within 3 hours, or you cancel before they reply, you get it all back. Once they’ve replied, cancelling gets you half back.',
    forCustomers: 'You only pay after the artisan accepts, and it’s refunded if they don’t reply.',
    forPros: 'It filters out time-wasters. You choose the amount, or none.',
  },
  reviewFirst: {
    title: 'Why the Sleek team reviews before work starts',
    rule: 'New skill videos and guarantor checks are reviewed by a person at Sleek, usually within 24 hours, before anyone can receive work.',
    why: 'Automatic checks catch a lot, but a person watching the video catches what machines miss.',
    forCustomers: 'Every skill you see has been watched and approved by Sleek.',
    forPros: 'Once approved, you’re trusted across the platform.',
  },
  proof: {
    title: 'Why proof-of-work photos are needed',
    rule: 'Artisans take photos in the app when the work is finished, before asking for approval.',
    why: 'Photos are the clearest record of what was done, for both sides.',
    forCustomers: 'You can see the finished work, even if you weren’t home.',
    forPros: 'Good proof photos win disputes and lead to faster approval.',
  },
};
