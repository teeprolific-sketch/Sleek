import type { Lang } from './index';

/**
 * Support replies in the customer's language. Sleek Support agents who speak
 * each language are assigned by the reply language chosen on the ticket.
 * [Sleek to confirm support staffing per language.] Yoruba, Hausa and Igbo are beta.
 */
export const SUPPORT_LANGS: { code: Lang; label: string; agent: string }[] = [
  { code: 'en', label: 'English', agent: 'Zainab (Sleek Support)' },
  { code: 'pcm', label: 'Pidgin (Naija)', agent: 'Efe (Sleek Support)' },
  { code: 'yo', label: 'Yorùbá', agent: 'Bọ́lá (Sleek Support)' },
  { code: 'ha', label: 'Hausa', agent: 'Aisha (Sleek Support)' },
  { code: 'ig', label: 'Igbo', agent: 'Chiamaka (Sleek Support)' },
];

export const supportAgent = (l: Lang) => (SUPPORT_LANGS.find((x) => x.code === l) ?? SUPPORT_LANGS[0]).agent;

/** “Ticket received” and the first reply, in the chosen language. */
export function supportCopy(l: Lang, name: string, subject: string, safety: boolean): { received: string; firstReply: string } {
  switch (l) {
    case 'pcm':
      return {
        received: `We don collect your ticket. ${safety ? 'We dey call safety agent now now.' : 'Sleek Support go reply you within 15 minutes, 7am–10pm.'}`,
        firstReply: `How far ${name}, thank you say you reach us. I dey look “${subject}” now. I go update you for here soon.`,
      };
    case 'yo':
      return {
        received: `A ti gba ìbéèrè rẹ. ${safety ? 'À ń pe òṣìṣẹ́ ààbò báyìí.' : 'Òṣìṣẹ́ Sleek Support yóò dá ọ lóhùn láàárín ìṣẹ́jú 15, 7am–10pm.'}`,
        firstReply: `Ẹ n lẹ́ ${name}, ẹ ṣé tí ẹ kàn sí wa. Mo ń wo “${subject}” báyìí. Màá sọ fún yín níbí láìpẹ́.`,
      };
    case 'ha':
      return {
        received: `Mun karɓi tikitinka. ${safety ? 'Ana sanar da jami’in tsaro yanzu.' : 'Ma’aikacin Sleek Support zai ba ka amsa cikin minti 15, 7am–10pm.'}`,
        firstReply: `Sannu ${name}, mun gode da tuntuɓarmu. Ina duba “${subject}” yanzu. Zan sanar da kai a nan nan ba da jimawa ba.`,
      };
    case 'ig':
      return {
        received: `Anyị anatala tiketi gị. ${safety ? 'A na-akpọ onye nchekwa ugbu a.' : 'Onye ọrụ Sleek Support ga-aza gị n’ime nkeji 15, 7am–10pm.'}`,
        firstReply: `Ndewo ${name}, daalụ maka ịkpọtụrụ anyị. Ana m elele “${subject}” ugbu a. Aga m agwa gị ebe a n’oge na-adịghị anya.`,
      };
    default:
      return {
        received: `Ticket received. ${safety ? 'A safety agent is being alerted now.' : 'A Sleek Support agent usually replies within 15 minutes, 7am–10pm.'}`,
        firstReply: `Hi ${name}, thanks for reaching out. I’m looking into “${subject}” now. I’ll update you here shortly.`,
      };
  }
}
