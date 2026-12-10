# Legal audit: policies and product risks

Prepared 10 December 2026 for the owner of Printing Galaxy and the lawyer who reviews the website. It is based on Indian law as generally understood and on the code and catalogue in this repository. It is a checklist for that review, not legal advice. No website can be made "free of legal issues" by its text alone: the protection comes from the policies **plus** what the counter actually does.

## 1. Policies on the website

All six pages are in English and Hindi, linked from every page footer, and listed in the sitemap.

| Page | Address | What it covers |
|---|---|---|
| Terms of service | `/terms` | Who we are, age 18+ (students order with a guardian), prices incl. GST and no hidden charges, rights in uploaded files, proofs and colour variation, payment, handover, when the shop may cancel, liability (without cutting Consumer Protection Act rights), complaints, National Consumer Helpline 1915, governing law and courts, English version prevails |
| Privacy policy | `/privacy` | Written for the DPDP Act 2023: what is collected, purposes, consent and withdrawal, files, ID documents, children, student data, who data is shared with, retention table, security and breach notice, browser storage, rights (including nomination), grievance and Data Protection Board |
| Refund and cancellation | `/refund-policy` | Cancel before work starts, cancel after work starts (cost of work done is shown first), double or failed payments, refund timing, faulty items, what is not refundable, delivery fee, institution credit |
| Shipping and delivery | `/shipping-policy` | Local delivery only, fee shown before paying, estimated times and missed event dates, address errors, delivery code, damage in delivery |
| **Content policy (new)** | `/content-policy` | What the shop refuses to print, and why. See section 3 |
| **School data terms (new)** | `/institution-terms` | Institution accounts; the school is the data fiduciary and the shop is its processor; parental consent; deletion; signatures and seals |

Also changed:
- **Checkout tick** now says the customer owns or has permission for every upload and that it follows the Content policy. A Content policy link sits next to Terms and Refunds.
- **Institution sign-up** now links to the Terms and the School data terms.
- **ID-document texts** (FAQ, footer, privacy) no longer suggest the shop makes plastic Aadhaar or PAN cards.

## 2. What the software now enforces

| Safeguard | Where | How it works |
|---|---|---|
| **Agreement to the policies** | Website checkout, school orders, counter and staff-entered orders | No order can be placed without it: the server refuses the order. The order stores the time, the policy version and who recorded it (the customer online, or the staff member at the counter) |
| **Declaration for each risky product** | Product page notice, checkout, counter form | Each product carries a *legal check* (see section 3). The customer sees the declaration on the product page and must tick it at checkout. The server refuses the order without it and stores the exact wording on the order. The customer can see it later on their order page |
| **Content check before printing** | Admin → order → *Legal check* card | For certificates, bill books, letterheads, flyers, banners, posters, logos, stickers, visiting cards and wedding cards, the order **cannot be moved to printing** until a staff member records what they checked. Only the owner can override, with a reason |
| **Printing rules for staff** | Admin panel, on first sign-in | Staff and the owner must read and accept 10 printing rules before using the panel, and again whenever the rules change. The owner sees who has accepted them |
| **Legal & safety page** | Admin → System → Legal & safety | Policy links, risky products with what to check and which law applies, orders waiting for a check, missing shop details, file deletion periods, staff acceptance and the owner checklist. The dashboard shows an alert when something needs attention |
| **Automatic file deletion** | Background job | ID documents: 30 days after completion. All other order files and proofs: 90 days (Admin → Settings → Privacy). The privacy policy states both |

The legal check of each product is set in **Admin → Products & prices → (product) → Legal check**. Existing products are marked by running `npm run legal-checks -w backend` once on the live database. The script changes only products still set to "None".

## 3. Products ranked by legal risk

### High risk: refuse, or print only with proof

| Product | What can go wrong | Law involved | How to stay safe |
|---|---|---|---|
| **Plastic copies of Aadhaar / PAN / voter ID cards** (removed) | Look-alike government cards; UIDAI has warned against PVC copies made in the open market; misuse of other people's IDs | Aadhaar Act 2016; forgery under the Bharatiya Nyaya Sanhita (BNS) | Removed from the code and the database (`npm run remove-pvc -w backend -- --apply` on any other database). Do not make them at the counter either. Photocopies of a customer's own document only |
| **Certificate printing** (sold to the public) | Fake marksheets, degrees, experience letters, sports or course certificates | BNS forgery sections (336–340); cheating | Print only for the organisation that issues them, with its letterhead or a request from it. Consider making it quote-only for the public, so staff see every job first |
| **Bill book (duplicate)** | Bill books with someone else's GSTIN, used for fake GST invoices | CGST Act (fake invoices); BNS forgery | Ask for the GST registration certificate and keep a copy with the order |
| **Hand bills, flyers, flex banners, roll-up standees, A3 posters, school pamphlets** | Election material without the printer's declaration; hate speech; illegal adverts (cures, sex determination, guaranteed returns); defamation | Representation of the People Act 1951, section 127A; BNS (promoting enmity, obscenity, defamation); Drugs and Magic Remedies Act 1954; PCPNDT Act 1994 | Election work only with the signed publisher's declaration. Print the shop's and the publisher's name on it and send the copy to the District Election Officer. Keep a register of these jobs. Staff read every flyer before printing |
| **Logo stickers, logo key chains, visiting cards, letterheads** | Copied brand logos (counterfeit stickers), "Police", "Press", "Govt of India" or "Army" vehicle stickers, impersonation of a company or official | Trade Marks Act 1999; State Emblem of India (Prohibition of Improper Use) Act 2005; Emblems and Names Act 1950; Motor Vehicles rules | Brand logos only for the brand owner. No emblem or "Police" or "Press" work without proof of entitlement |

### Medium risk: allowed, with care

| Product | What can go wrong | How to stay safe |
|---|---|---|
| **Student / teacher ID cards, out-pass cards, student list with photos** | Children's personal data. The DPDP Act needs verifiable parental consent, and bans tracking children | Now covered by the School data terms. Also get each school to **sign** a printed copy once. Never use student photos as samples. Delete lists when a school leaves |
| **Report cards, fee cards, fee receipt books** | Forged report cards or receipts | Already sold to approved institutions only. Keep it that way, and print signatures or seals only on orders from that school's account |
| **Photo prints, frames, photo key chains, name slips, photo calendars, passport photos** | Someone else's photos, celebrity or stock images, intimate images, children's photos without a parent | Covered by the checkout tick and the Content policy. Staff refuse obviously private or copied images. For passport photos, don't promise that an authority will accept them |
| **Notes, PPT and colour prints, project files (typing)** | Photocopying whole copyrighted books or paid coaching material for resale | Study extracts for personal use are generally treated as fair dealing (DU photocopy case, Delhi High Court, 2016). Refuse bulk copies of whole books for sale. Project files: typing and binding only; do not advertise writing projects |
| **Wedding, engagement and save-the-date cards** | Invitations for an under-age marriage | Prohibition of Child Marriage Act 2006 punishes anyone who promotes such a marriage, and some districts tell printers to check ages. Look at the dates of birth on the card details, and ask for proof of age when in doubt |

### Low risk

Spiral notes copies, school diaries, homework booklets, medals, shields, ties and belts (school's own logo), envelopes, birthday and festival cards, shagun envelopes (as long as there are no currency images).

## 4. Website-level findings

| # | Finding | Risk | Action |
|---|---|---|---|
| W1 | Legal name, address and grievance officer appear only once filled in **Admin → Settings**. The seed address is a placeholder ("Main Market, Your City") | E-Commerce Rules 2020 require them. Razorpay also checks them | **Owner:** fill in real values before going live |
| W2 | Ordinary order files were kept with no time limit | The DPDP Act expects data to be deleted once its purpose is over | **Done:** deleted 90 days after the order is completed (can be changed in Settings) |
| W3 | The server did not store that the customer agreed, when, or to what | Weak evidence in a dispute | **Done:** every order stores the consent record and the exact declarations |
| W4 | `AUDIT.md` F1: a customer can be charged twice for the same cart | The refund policy now promises a full refund of double payments, so this bug costs refunds and complaints | Fix F1 |
| W5 | The **Prices include GST** setting is on. If it is ever switched off, product pages do not say "+ GST", but checkout adds it | Drip pricing is a banned dark pattern (Guidelines for Prevention and Regulation of Dark Patterns 2023) | Keep it on, or show "+ GST" on product pages first |
| W6 | Claims such as "Same-day on most prints" | Misleading advertisement under the Consumer Protection Act if not true | Keep claims true. Change them if the shop gets slower |
| W7 | Reviews are marked "verified purchase" and moderated | Removing genuine negative reviews or adding fake ones is unfair trade practice | Moderate only for abuse, spam or private data |
| W8 | The name "Printing Galaxy" and its logo | A clash with an existing trademark could force a rename | Lawyer: run a trademark search, and consider filing for the mark |

## 5. Owner checklist

1. Fill in the registered name, address, GSTIN and grievance officer in Admin → Settings (W1).
2. Run `npm run remove-pvc -w backend` (dry run), then with `-- --apply`, and `npm run legal-checks -w backend` on the live site. Never make plastic ID-card copies at the counter.
3. Print the Content policy and pin it at the counter. Tell staff that every flyer, banner, certificate, bill book and logo job is checked against it.
4. Keep a folder for proof copies: GST certificates for bill books, letters for certificates, publisher declarations for election work.
5. Get each school to sign the School data terms once.
6. Have a lawyer review the six policy pages, then once a year. Have a CA confirm GST and your Shops & Establishments registration.
7. Data breaches: report cyber incidents to CERT-In within 6 hours. Tell affected people and the Data Protection Board as the DPDP Rules require.
8. Answer every complaint within 48 hours. Most legal trouble starts as an ignored complaint.

## 6. Questions for the lawyer

- **DPDP Rules timing:** the Rules were notified in November 2025, with most duties applying about 18 months later. Confirm the exact dates.
- **Cancellation charges:** the E-Commerce Rules say a seller should not charge for cancellation unless it bears similar charges when it cancels. The refund policy keeps only the cost of work already done after production starts. Confirm that this is acceptable.
- **Faulty items:** confirm the 3-day window for reporting them.
- **Court jurisdiction:** the Terms name the courts of the shop's district. Add the city by name once confirmed.
- **Election material:** confirm the current procedure for sending the publisher's declaration to the District Election Officer.
- **Hindi version:** both language versions are live, and the English version prevails. Confirm the Hindi wording.
