import { create } from 'zustand';
import { cn } from '@/lib/utils';
import type { LocalizedString } from '@/types/api';

/**
 * The admin panel is in English, but the legal and safety texts can be read in Hindi too, so every
 * staff member understands the rules they accept. The choice is remembered on this device.
 */
export type LegalLang = 'en' | 'hi';
const KEY = 'pg-admin-legal-lang';

function readLang(): LegalLang {
  try {
    return localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export const useLegalLang = create<{ lang: LegalLang; setLang: (lang: LegalLang) => void }>((set) => ({
  lang: readLang(),
  setLang: (lang) => {
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
    set({ lang });
  },
}));

/** Picks the English or Hindi text of a server field. */
export const pick = (value: LocalizedString | undefined, lang: LegalLang) => (lang === 'hi' && value?.hi ? value.hi : (value?.en ?? ''));

/** English / हिंदी switch shown on every legal and safety screen. */
export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useLegalLang();
  return (
    <div role="group" aria-label="Language / भाषा" className={cn('inline-flex shrink-0 rounded-full border bg-card p-0.5 text-sm', className)}>
      {(['en', 'hi'] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cn('rounded-full px-3 py-1 font-medium transition-colors', lang === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {l === 'en' ? 'English' : 'हिंदी'}
        </button>
      ))}
    </div>
  );
}

/** Interface text for the legal and safety screens, in both languages. */
const TEXT = {
  en: {
    rulesTitle: 'Printing rules',
    rulesIntro: 'A printer can be held responsible for what it prints. Please read and accept these rules before you start.',
    rulesAgain: {
      daily: 'You accept these rules once a day.',
      weekly: 'You accept these rules once a week.',
      change: 'The rules changed since you last accepted them.',
    },
    rulesFull: 'The full list is in the',
    rulesFullEnd: 'and on the Legal & safety page.',
    contentPolicy: 'Content policy',
    rulesTick: 'I have read these rules and will follow them. When in doubt, I will not print and will ask the owner.',
    rulesAccept: 'Accept and continue',
    rulesThanks: 'Thank you. Rules accepted.',
    customerConfirmed: 'The customer confirmed',
    theCustomer: 'The customer',
    theSchool: 'The school',
    schoolConfirmed: 'The school confirmed',
    agreesTo: (party: string) => `${party} agrees to the`,
    terms: 'Terms',
    refundPolicy: 'Refund policy',
    schoolTerms: 'School data terms',
    and: 'and',
    legalCheck: 'Legal check',
    checked: 'Checked',
    checkBefore: 'Check before printing',
    pendingDesc: 'This order has items that can create legal trouble. Check the content below before printing: the order cannot go to printing until you do.',
    doneDesc: 'What the customer agreed to, and the content check for risky items.',
    risk: { high: 'high risk', medium: 'medium risk' },
    law: 'Law',
    agreement: "Customer's agreement",
    channel: { online: 'online, by the customer', counter: 'at the counter, recorded by staff', staff: 'by phone or email, recorded by staff' },
    agreedOn: (channel: string, date: string, version: string) => `Agreed ${channel} on ${date} · policy version ${version}`,
    noAgreement: 'No agreement on record (order placed before consent was recorded).',
    checkedBy: (name: string, date: string) => `Checked by ${name} on ${date}`,
    notePlaceholder: "What did you check? e.g. “Saw the school's letterhead”, “GST certificate copied”, “Read the flyer: no election or illegal claims”",
    safeToPrint: 'I checked it: safe to print',
    reviewDone: 'Content check recorded. The order can go to printing.',
    notSafe: 'Not safe? Cancel the order with a reason and refund it. See',
    legalSafety: 'Legal & safety',
    waiting: (n: number) => `${n} order${n > 1 ? 's' : ''} waiting for a content check before printing`,
    gapsLine: 'Shop details missing on the website',
    openLegal: 'Open Legal & safety',
    gaps: {
      legalName: 'Registered business name',
      address: 'Real shop address',
      phone: 'Shop phone number',
      email: 'Shop email',
      grievanceName: 'Grievance officer name',
      grievanceContact: 'Grievance officer email or phone',
    } as Record<string, string>,
    // Legal & safety page
    pageTitle: 'Legal & safety',
    pageDesc: 'Policies, the products that can create legal trouble, and what to check before printing them. Every customer agrees to the policies before ordering, and every order keeps a record of it.',
    gapsTitle: 'Fill in your shop details: online shops must show them',
    missing: 'Missing',
    openSettings: 'Open Settings',
    waitingTitle: (n: number) => `Orders waiting for a content check (${n})`,
    waitingDesc: 'These cannot go to printing until someone checks the content and records it on the order.',
    productsTitle: 'Products that can create legal trouble',
    productsDesc: "Customers tick the declaration before ordering (online and at the counter). Items marked “check before printing” are blocked until staff record the content check. Change a product's check in Products & prices.",
    hidden: '(hidden)',
    noProducts: 'No products marked yet.',
    customerDeclares: 'Customer declares:',
    staffCheck: 'Staff check:',
    noCheck: 'No legal check',
    rulesCardDesc: (date: string, every: string) => `Every staff member accepts these ${every}. You last accepted them on ${date}.`,
    every: { daily: 'once a day', weekly: 'once a week', change: 'whenever they change' },
    nextDue: (date: string) => `Next time: ${date}.`,
    policiesTitle: 'Policies on the website',
    policiesDesc: (v: string) => `What customers agree to. Version ${v}.`,
    filesTitle: 'Files are deleted automatically',
    filesId: (d: number) => `ID documents: ${d} days after the order is completed.`,
    filesOther: (d: number) => `Other order files and proofs: ${d} days after the order is completed.`,
    filesUnused: 'Uploads never used in an order: 48 hours.',
    changeSettings: 'Change in Settings',
    staffTitle: 'Staff who accepted the rules',
    notNeeded: 'Not needed',
    notYet: 'Not yet',
    checklistTitle: 'Owner checklist',
    checklistDesc: 'From the legal audit. Have a lawyer confirm it.',
    checklist: [
      'Fill in the registered business name, real address, GSTIN and grievance officer in Settings.',
      'Print the Content policy and pin it at the counter. Never make plastic copies of Aadhaar, PAN or voter ID cards.',
      'Keep a folder of proofs: GST certificates for bill books, letters for certificates, publisher declarations for election work.',
      'Get each school to sign the School data terms once.',
      'Have a lawyer review the policy pages once, then every year. Have a CA confirm GST and the Shops & Establishments registration.',
      'Report cyber incidents to CERT-In within 6 hours; tell affected people about a data breach.',
      'Answer every complaint within 48 hours.',
    ],
    policies: {
      '/terms': 'Terms of service',
      '/privacy': 'Privacy policy',
      '/refund-policy': 'Refund and cancellation',
      '/shipping-policy': 'Shipping and delivery',
      '/content-policy': 'Content policy (what we refuse to print)',
      '/institution-terms': 'School data terms',
    } as Record<string, string>,
  },
  hi: {
    rulesTitle: 'छपाई के नियम',
    rulesIntro: 'प्रिंटर जो छापता है, उसके लिए वह ज़िम्मेदार ठहराया जा सकता है। काम शुरू करने से पहले कृपया ये नियम पढ़ें और स्वीकार करें।',
    rulesAgain: {
      daily: 'ये नियम आप दिन में एक बार स्वीकार करते हैं।',
      weekly: 'ये नियम आप हफ़्ते में एक बार स्वीकार करते हैं।',
      change: 'पिछली बार स्वीकार करने के बाद नियम बदल गए हैं।',
    },
    rulesFull: 'पूरी सूची',
    rulesFullEnd: 'और कानूनी और सुरक्षा पेज पर है।',
    contentPolicy: 'सामग्री नीति',
    rulesTick: 'मैंने ये नियम पढ़ लिए हैं और इनका पालन करूँगा/करूँगी। शक होने पर मैं नहीं छापूँगा/छापूँगी और मालिक से पूछूँगा/पूछूँगी।',
    rulesAccept: 'स्वीकार करें और आगे बढ़ें',
    rulesThanks: 'धन्यवाद। नियम स्वीकार हो गए।',
    customerConfirmed: 'ग्राहक ने पुष्टि की',
    theCustomer: 'ग्राहक',
    theSchool: 'स्कूल',
    schoolConfirmed: 'स्कूल ने पुष्टि की',
    agreesTo: (party: string) => `${party} सहमत हैं:`,
    terms: 'शर्तें',
    refundPolicy: 'रिफ़ंड नीति',
    schoolTerms: 'स्कूल डेटा शर्तें',
    and: 'और',
    legalCheck: 'कानूनी जाँच',
    checked: 'जाँच हो गई',
    checkBefore: 'छापने से पहले जाँचें',
    pendingDesc: 'इस ऑर्डर में ऐसे आइटम हैं जिनसे कानूनी परेशानी हो सकती है। छापने से पहले नीचे सामग्री जाँचें: जाँच दर्ज होने तक ऑर्डर छपाई में नहीं जा सकता।',
    doneDesc: 'ग्राहक ने किस बात पर सहमति दी, और जोखिम वाले आइटम की सामग्री जाँच।',
    risk: { high: 'ज़्यादा जोखिम', medium: 'मध्यम जोखिम' },
    law: 'क़ानून',
    agreement: 'ग्राहक की सहमति',
    channel: { online: 'ऑनलाइन, ग्राहक द्वारा', counter: 'काउंटर पर, स्टाफ़ द्वारा दर्ज', staff: 'फ़ोन या ईमेल से, स्टाफ़ द्वारा दर्ज' },
    agreedOn: (channel: string, date: string, version: string) => `${date} को सहमति दी गई (${channel}) · नीति संस्करण ${version}`,
    noAgreement: 'कोई सहमति दर्ज नहीं है (सहमति दर्ज होने से पहले का ऑर्डर)।',
    checkedBy: (name: string, date: string) => `${name} ने ${date} को जाँचा`,
    notePlaceholder: 'आपने क्या जाँचा? जैसे “स्कूल का लेटरहेड देखा”, “GST सर्टिफ़िकेट की कॉपी ली”, “पर्चा पढ़ा: कोई चुनावी या ग़ैरक़ानूनी दावा नहीं”',
    safeToPrint: 'मैंने जाँच लिया: छापना सुरक्षित है',
    reviewDone: 'सामग्री जाँच दर्ज हो गई। ऑर्डर अब छपाई में जा सकता है।',
    notSafe: 'सुरक्षित नहीं? कारण लिखकर ऑर्डर रद्द करें और पैसे लौटाएँ। देखें',
    legalSafety: 'कानूनी और सुरक्षा',
    waiting: (n: number) => `${n} ऑर्डर छपाई से पहले सामग्री जाँच का इंतज़ार कर रहे हैं`,
    gapsLine: 'वेबसाइट पर दुकान की जानकारी अधूरी है',
    openLegal: 'कानूनी और सुरक्षा पेज खोलें',
    gaps: {
      legalName: 'पंजीकृत व्यावसायिक नाम',
      address: 'दुकान का असली पता',
      phone: 'दुकान का फ़ोन नंबर',
      email: 'दुकान का ईमेल',
      grievanceName: 'शिकायत अधिकारी का नाम',
      grievanceContact: 'शिकायत अधिकारी का ईमेल या फ़ोन',
    } as Record<string, string>,
    pageTitle: 'कानूनी और सुरक्षा',
    pageDesc: 'नीतियाँ, वे प्रोडक्ट जिनसे कानूनी परेशानी हो सकती है, और उन्हें छापने से पहले क्या जाँचना है। हर ग्राहक ऑर्डर से पहले नीतियों पर सहमति देता है, और हर ऑर्डर में इसका रिकॉर्ड रहता है।',
    gapsTitle: 'दुकान की जानकारी भरें: ऑनलाइन दुकानों को यह दिखानी ज़रूरी है',
    missing: 'अधूरी जानकारी',
    openSettings: 'सेटिंग्स खोलें',
    waitingTitle: (n: number) => `सामग्री जाँच का इंतज़ार कर रहे ऑर्डर (${n})`,
    waitingDesc: 'जब तक कोई सामग्री जाँचकर ऑर्डर पर दर्ज न करे, ये छपाई में नहीं जा सकते।',
    productsTitle: 'वे प्रोडक्ट जिनसे कानूनी परेशानी हो सकती है',
    productsDesc: 'ग्राहक ऑर्डर से पहले घोषणा पर टिक करते हैं (ऑनलाइन और काउंटर पर)। “छापने से पहले जाँचें” वाले आइटम तब तक रुके रहते हैं जब तक स्टाफ़ जाँच दर्ज न करे। किसी प्रोडक्ट की जाँच प्रोडक्ट और कीमतें में बदलें।',
    hidden: '(छिपा हुआ)',
    noProducts: 'अभी कोई प्रोडक्ट चिह्नित नहीं है।',
    customerDeclares: 'ग्राहक घोषणा करता है:',
    staffCheck: 'स्टाफ़ जाँच:',
    noCheck: 'कोई कानूनी जाँच नहीं',
    rulesCardDesc: (date: string, every: string) => `हर स्टाफ़ सदस्य ये नियम ${every} स्वीकार करता है। आपने पिछली बार ${date} को स्वीकार किए।`,
    every: { daily: 'दिन में एक बार', weekly: 'हफ़्ते में एक बार', change: 'नियम बदलने पर' },
    nextDue: (date: string) => `अगली बार: ${date}।`,
    policiesTitle: 'वेबसाइट पर नीतियाँ',
    policiesDesc: (v: string) => `ग्राहक इन पर सहमति देते हैं। संस्करण ${v}।`,
    filesTitle: 'फ़ाइलें अपने आप हटती हैं',
    filesId: (d: number) => `पहचान दस्तावेज़: ऑर्डर पूरा होने के ${d} दिन बाद।`,
    filesOther: (d: number) => `ऑर्डर की बाकी फ़ाइलें और प्रूफ़: ऑर्डर पूरा होने के ${d} दिन बाद।`,
    filesUnused: 'जो अपलोड ऑर्डर में नहीं जुड़े: 48 घंटे बाद।',
    changeSettings: 'सेटिंग्स में बदलें',
    staffTitle: 'नियम स्वीकार करने वाला स्टाफ़',
    notNeeded: 'ज़रूरी नहीं',
    notYet: 'अभी नहीं',
    checklistTitle: 'मालिक की चेकलिस्ट',
    checklistDesc: 'कानूनी ऑडिट से। किसी वकील से इसकी पुष्टि करवाएँ।',
    checklist: [
      'सेटिंग्स में पंजीकृत व्यावसायिक नाम, असली पता, GSTIN और शिकायत अधिकारी भरें।',
      'सामग्री नीति छापकर काउंटर पर लगाएँ। आधार, PAN या वोटर आईडी की प्लास्टिक कॉपी कभी न बनाएँ।',
      'सबूतों का फ़ोल्डर रखें: बिल बुक के लिए GST सर्टिफ़िकेट, सर्टिफ़िकेट के लिए पत्र, चुनावी काम के लिए प्रकाशक की घोषणा।',
      'हर स्कूल से एक बार स्कूल डेटा शर्तों पर हस्ताक्षर करवाएँ।',
      'नीति पेजों की एक बार, फिर हर साल वकील से जाँच करवाएँ। CA से GST और दुकान व स्थापना पंजीकरण की पुष्टि करवाएँ।',
      'साइबर घटना 6 घंटे में CERT-In को बताएँ; डेटा उल्लंघन होने पर प्रभावित लोगों को सूचित करें।',
      'हर शिकायत का जवाब 48 घंटे में दें।',
    ],
    policies: {
      '/terms': 'सेवा की शर्तें',
      '/privacy': 'गोपनीयता नीति',
      '/refund-policy': 'रिफ़ंड और रद्द करने की नीति',
      '/shipping-policy': 'शिपिंग और डिलीवरी नीति',
      '/content-policy': 'सामग्री नीति (हम क्या नहीं छापते)',
      '/institution-terms': 'स्कूल डेटा शर्तें',
    } as Record<string, string>,
  },
};

export type LegalText = (typeof TEXT)['en'];

/** The legal and safety interface text in the chosen language. */
export function useLegalText(): LegalText & { lang: LegalLang } {
  const lang = useLegalLang((s) => s.lang);
  return { ...(TEXT[lang] as LegalText), lang };
}

/** Dates in the chosen language. */
export const formatLegalDate = (iso: string | Date, lang: LegalLang, withTime = false) =>
  new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
