/**
 * Products that carry legal risk for a printer, what the customer must declare before ordering
 * them, and what staff must check before printing them. The English declaration is stored on
 * every order as the record of what the customer agreed to.
 *
 * Bump LEGAL_VERSION whenever the policies or these texts change: orders record the version
 * the customer agreed to, and staff are asked to accept the printing rules again.
 */
export const LEGAL_VERSION = '2026-12-10';

export const LEGAL_CHECK_KINDS = [
  'certificate',
  'business',
  'public_notice',
  'brand',
  'wedding',
  'photo',
  'study',
  'student_data',
] as const;
export type LegalCheckKind = (typeof LEGAL_CHECK_KINDS)[number];

/** `none` is stored on products that need no declaration. */
export const PRODUCT_LEGAL_CHECKS = ['none', ...LEGAL_CHECK_KINDS] as const;

export interface Localized {
  en: string;
  hi: string;
}

export interface LegalCheck {
  label: Localized;
  risk: 'high' | 'medium';
  /** What the customer (or the school) confirms before ordering. */
  declaration: Localized;
  /** What staff look at before printing. */
  staffChecks: Localized[];
  /** Staff must record a content check on the order before it can move to printing. */
  staffReview: boolean;
  law: string;
}

export const LEGAL_CHECKS: Record<LegalCheckKind, LegalCheck> = {
  certificate: {
    label: { en: 'Certificates', hi: 'सर्टिफ़िकेट' },
    risk: 'high',
    declaration: {
      en: 'These certificates are issued by my own school, college or organisation, or I have its written permission. They are not marksheets, degrees or any other document I am not entitled to issue.',
      hi: 'ये सर्टिफ़िकेट मेरे अपने स्कूल, कॉलेज या संस्था द्वारा जारी किए जा रहे हैं, या मेरे पास उसकी लिखित अनुमति है। ये मार्कशीट, डिग्री या ऐसा कोई दस्तावेज़ नहीं हैं जिसे जारी करने का मुझे हक़ नहीं है।',
    },
    staffChecks: [
      { en: "See the organisation's letterhead, or a request letter from it.", hi: "संस्था का लेटरहेड, या उसका अनुरोध पत्र देखें।" },
      { en: "Never print marksheets, degrees, experience or salary letters, or a university or board name, for a private person.", hi: "किसी निजी व्यक्ति के लिए मार्कशीट, डिग्री, अनुभव या वेतन पत्र, या किसी विश्वविद्यालय या बोर्ड का नाम कभी न छापें।" },
    ],
    staffReview: true,
    law: 'Bharatiya Nyaya Sanhita 2023, sections 336–340 (forgery)',
  },
  business: {
    label: { en: 'Bill books and letterheads', hi: 'बिल बुक और लेटरहेड' },
    risk: 'high',
    declaration: {
      en: 'The business name, address and GSTIN on this item belong to my own business, and I will use it only for genuine bills and letters.',
      hi: 'इस आइटम पर व्यवसाय का नाम, पता और GSTIN मेरे अपने व्यवसाय के हैं, और मैं इसका उपयोग केवल असली बिल और पत्रों के लिए करूँगा/करूँगी।',
    },
    staffChecks: [
      { en: "See the GST registration certificate, or another proof of the business.", hi: "GST पंजीकरण सर्टिफ़िकेट, या व्यवसाय का कोई और सबूत देखें।" },
      { en: "Keep a copy of the proof with the order.", hi: "सबूत की एक कॉपी ऑर्डर के साथ रखें।" },
    ],
    staffReview: true,
    law: 'CGST Act 2017 (fake invoices); Bharatiya Nyaya Sanhita (forgery)',
  },
  public_notice: {
    label: { en: 'Flyers, posters, banners and pamphlets', hi: 'पर्चे, पोस्टर, बैनर और पैम्फ़लेट' },
    risk: 'high',
    declaration: {
      en: "This is not election material, or if it is, I will give the shop the publisher's signed declaration before printing. It has no hateful, obscene or defamatory content, and no illegal claims such as cures, guaranteed jobs or guaranteed returns.",
      hi: 'यह चुनावी सामग्री नहीं है, और अगर है तो छपाई से पहले मैं दुकान को प्रकाशक की हस्ताक्षरित घोषणा दूँगा/दूँगी। इसमें नफ़रत फैलाने वाली, अश्लील या मानहानिकारक बात नहीं है, और न ही इलाज, पक्की नौकरी या पक्के मुनाफ़े जैसे ग़ैरक़ानूनी दावे हैं।',
    },
    staffChecks: [
      { en: "Read the full text before printing.", hi: "छापने से पहले पूरा लेख पढ़ें।" },
      { en: "Election material: take the publisher's signed declaration (attested by two people who know them), print the printer's and publisher's names and addresses on it, and send a copy to the District Election Officer.", hi: "चुनावी सामग्री: प्रकाशक की हस्ताक्षरित घोषणा लें (उसे जानने वाले दो लोगों से सत्यापित), उस पर प्रिंटर और प्रकाशक का नाम और पता छापें, और एक कॉपी ज़िला निर्वाचन अधिकारी को भेजें।" },
      { en: "Refuse hateful, obscene or defamatory content, and adverts for cures, guaranteed jobs or returns, lotteries, alcohol, tobacco or sex determination.", hi: "नफ़रत फैलाने वाली, अश्लील या मानहानिकारक सामग्री, और इलाज, पक्की नौकरी या मुनाफ़े, लॉटरी, शराब, तंबाकू या लिंग जाँच के विज्ञापन मना करें।" },
    ],
    staffReview: true,
    law: 'Representation of the People Act 1951, s.127A; Bharatiya Nyaya Sanhita; Drugs and Magic Remedies Act 1954; PCPNDT Act 1994',
  },
  brand: {
    label: { en: 'Logos, stickers and visiting cards', hi: 'लोगो, स्टिकर और विज़िटिंग कार्ड' },
    risk: 'high',
    declaration: {
      en: 'The logo, brand name and titles on this item are my own, or I am authorised to use them. It has no government emblem, or police, army, “Press” or similar marks that I am not entitled to use.',
      hi: 'इस आइटम पर लोगो, ब्रांड नाम और पदनाम मेरे अपने हैं, या मुझे इनके उपयोग का अधिकार है। इसमें कोई सरकारी प्रतीक, या पुलिस, सेना, “प्रेस” जैसे निशान नहीं हैं जिनका मुझे हक़ नहीं है।',
    },
    staffChecks: [
      { en: "Print brand logos only for the brand's owner; ask for proof if unsure.", hi: "ब्रांड लोगो केवल ब्रांड के मालिक के लिए छापें; शक हो तो सबूत माँगें।" },
      { en: "Refuse the State Emblem, “Government of India”, police, army or “Press” marks without proof of entitlement.", hi: "अधिकार के सबूत के बिना राजकीय प्रतीक, “भारत सरकार”, पुलिस, सेना या “प्रेस” के निशान मना करें।" },
    ],
    staffReview: true,
    law: 'Trade Marks Act 1999; State Emblem of India (Prohibition of Improper Use) Act 2005; Emblems and Names Act 1950',
  },
  wedding: {
    label: { en: 'Wedding and engagement cards', hi: 'शादी और सगाई के कार्ड' },
    risk: 'medium',
    declaration: {
      en: 'On the wedding date the bride will be at least 18 and the groom at least 21 years old.',
      hi: 'शादी की तारीख़ पर दुल्हन की उम्र कम से कम 18 और दूल्हे की उम्र कम से कम 21 वर्ष होगी।',
    },
    staffChecks: [
      { en: "Look at the ages or dates of birth in the card details.", hi: "कार्ड के विवरण में उम्र या जन्मतिथि देखें।" },
      { en: "Ask for proof of age when in doubt. Refuse under-age weddings.", hi: "शक हो तो उम्र का सबूत माँगें। कम उम्र की शादी के कार्ड मना करें।" },
    ],
    staffReview: true,
    law: 'Prohibition of Child Marriage Act 2006, s.11',
  },
  photo: {
    label: { en: 'Photos of people', hi: 'लोगों की फ़ोटो' },
    risk: 'medium',
    declaration: {
      en: 'I took these photos or have permission to use them. The people shown agree to them being printed, and a parent or guardian agrees for any child shown.',
      hi: 'ये फ़ोटो मैंने ली हैं या मुझे इनके उपयोग की अनुमति है। फ़ोटो में दिख रहे लोग छपाई के लिए सहमत हैं, और किसी बच्चे की फ़ोटो के लिए माता-पिता या अभिभावक सहमत हैं।',
    },
    staffChecks: [{ en: "Refuse intimate or obviously private photos, and photos copied from films, celebrities or stock sites.", hi: "अंतरंग या साफ़ तौर पर निजी फ़ोटो, और फ़िल्मों, मशहूर लोगों या स्टॉक साइटों से कॉपी की गई फ़ोटो मना करें।" }],
    staffReview: false,
    law: 'Copyright Act 1957; Information Technology Act 2000; Bharatiya Nyaya Sanhita',
  },
  study: {
    label: { en: 'Notes and study printing', hi: 'नोट्स और पढ़ाई की छपाई' },
    risk: 'medium',
    declaration: {
      en: 'This is for my own study. I am not printing a whole copyrighted book or paid course material to sell.',
      hi: 'यह मेरी अपनी पढ़ाई के लिए है। मैं बेचने के लिए पूरी कॉपीराइट किताब या पेड कोर्स मटीरियल नहीं छपवा रहा/रही हूँ।',
    },
    staffChecks: [{ en: "Refuse bulk copies of whole books or paid coaching material that are clearly for sale.", hi: "बेचने के लिए साफ़ तौर पर बनाई जा रही पूरी किताबों या पेड कोचिंग मटीरियल की बल्क कॉपी मना करें।" }],
    staffReview: false,
    law: 'Copyright Act 1957, s.52 (fair dealing)',
  },
  student_data: {
    label: { en: 'Student and staff data', hi: 'छात्र और स्टाफ़ डेटा' },
    risk: 'medium',
    declaration: {
      en: 'Our institution has the consent of its staff, and of the parents or guardians of students under 18, to share their names and photos for printing, as the School data terms require.',
      hi: 'हमारी संस्था के पास स्टाफ़ की, और 18 वर्ष से कम उम्र के छात्रों के माता-पिता या अभिभावक की, उनके नाम और फ़ोटो छपाई के लिए साझा करने की सहमति है, जैसा स्कूल डेटा शर्तें माँगती हैं।',
    },
    staffChecks: [
      { en: "Print only for an approved institution account, or on a written request from the school.", hi: "केवल स्वीकृत संस्था खाते के लिए, या स्कूल के लिखित अनुरोध पर छापें।" },
      { en: "Never reuse student photos as samples or in adverts.", hi: "छात्रों की फ़ोटो कभी सैंपल या विज्ञापन में इस्तेमाल न करें।" },
    ],
    staffReview: false,
    law: 'Digital Personal Data Protection Act 2023, s.9 (children)',
  },
};

/** Rules every staff member accepts in the admin panel (again whenever LEGAL_VERSION changes). */
export const STAFF_RULES: Localized[] = [
  { en: "I will not make plastic copies of Aadhaar, PAN, voter ID or any other government card.", hi: "मैं आधार, PAN, वोटर आईडी या किसी भी सरकारी कार्ड की प्लास्टिक कॉपी नहीं बनाऊँगा/बनाऊँगी।" },
  { en: "I will not print fake or altered documents: marksheets, degrees, certificates, bills, receipts or letters that the customer is not entitled to issue.", hi: "मैं नकली या बदले हुए दस्तावेज़ नहीं छापूँगा/छापूँगी: मार्कशीट, डिग्री, सर्टिफ़िकेट, बिल, रसीद या पत्र जिन्हें जारी करने का हक़ ग्राहक को नहीं है।" },
  { en: "I will not print government emblems, or police, army, “Press” or similar marks, without proof that the customer is entitled to them.", hi: "ग्राहक के अधिकार के सबूत के बिना मैं सरकारी प्रतीक, या पुलिस, सेना, “प्रेस” जैसे निशान नहीं छापूँगा/छापूँगी।" },
  { en: "I will not print anything that looks like currency notes, stamp paper or cheques.", hi: "मैं ऐसा कुछ नहीं छापूँगा/छापूँगी जो नोट, स्टांप पेपर या चेक जैसा दिखे।" },
  { en: "I will print brand logos and GSTIN bill books only for the business that owns them, and keep a copy of the proof.", hi: "मैं ब्रांड लोगो और GSTIN वाली बिल बुक केवल उसी व्यवसाय के लिए छापूँगा/छापूँगी जिसकी वे हैं, और सबूत की कॉपी रखूँगा/रखूँगी।" },
  { en: "I will print election material only with the publisher's signed declaration.", hi: "मैं चुनावी सामग्री केवल प्रकाशक की हस्ताक्षरित घोषणा के साथ छापूँगा/छापूँगी।" },
  { en: "I will refuse hateful, obscene or defamatory content, private photos shared without consent, and adverts with illegal claims.", hi: "मैं नफ़रत फैलाने वाली, अश्लील या मानहानिकारक सामग्री, बिना सहमति के निजी फ़ोटो, और ग़ैरक़ानूनी दावों वाले विज्ञापन मना करूँगा/करूँगी।" },
  { en: "I will record the content check on the order before printing any item marked for a legal check.", hi: "क़ानूनी जाँच वाले किसी भी आइटम को छापने से पहले मैं ऑर्डर पर सामग्री जाँच दर्ज करूँगा/करूँगी।" },
  { en: "I will keep customers' files, ID documents and student data private, and never use them as samples.", hi: "मैं ग्राहकों की फ़ाइलें, पहचान दस्तावेज़ और छात्र डेटा निजी रखूँगा/रखूँगी, और उन्हें कभी सैंपल के रूप में इस्तेमाल नहीं करूँगा/करूँगी।" },
  { en: "When in doubt, I will not print, and will ask the owner first.", hi: "शक होने पर मैं नहीं छापूँगा/छापूँगी, और पहले मालिक से पूछूँगा/पूछूँगी।" },
];

/** The declarations an order needs, from its products' legal checks. */
export function requiredChecks(kinds: (string | null | undefined)[]): LegalCheckKind[] {
  const set = new Set(kinds.filter((k): k is LegalCheckKind => (LEGAL_CHECK_KINDS as readonly string[]).includes(k ?? '')));
  return LEGAL_CHECK_KINDS.filter((k) => set.has(k));
}

/** Whether an order's items need a staff content check before printing. */
export function needsStaffReview(items: { legalCheck?: string | null }[]) {
  return requiredChecks(items.map((i) => i.legalCheck)).some((k) => LEGAL_CHECKS[k].staffReview);
}

/** How often staff accept the printing rules again (Settings): `change` = only when the rules change. */
export const RULES_RECONFIRM = ['daily', 'weekly', 'change'] as const;
export type RulesReconfirm = (typeof RULES_RECONFIRM)[number];

const DAY = 86_400_000;
/** The calendar day in India, so "daily" starts at midnight IST, not UTC. */
const indiaDay = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** When a staff member's acceptance runs out, or null if it is not valid now. */
export function rulesValidUntil(
  user: { rulesVersion?: string | null; rulesAcceptedAt?: Date | null } | null | undefined,
  every: RulesReconfirm,
  now = new Date(),
): Date | null {
  if (!user?.rulesAcceptedAt || user.rulesVersion !== LEGAL_VERSION) return null;
  const at = new Date(user.rulesAcceptedAt);
  let until: Date | null = null;
  if (every === 'daily') {
    if (indiaDay(at) !== indiaDay(now)) return null;
    // Next midnight in India (UTC+5:30).
    until = new Date(Date.parse(`${indiaDay(now)}T00:00:00+05:30`) + DAY);
  } else if (every === 'weekly') {
    until = new Date(at.getTime() + 7 * DAY);
  } else {
    return new Date(8.64e15);
  }
  return until > now ? until : null;
}

export const rulesCurrent = (...args: Parameters<typeof rulesValidUntil>) => rulesValidUntil(...args) !== null;
