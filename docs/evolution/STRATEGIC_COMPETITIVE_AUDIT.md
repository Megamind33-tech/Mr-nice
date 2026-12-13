# GSN: competitive intelligence, differentiation and market position

**Date:** 13 December 2026
**Scope:** a research exercise. No production code was changed.
**Method:**
- The product audit comes from the code on branch `ccr-dcb7d11e-wwu8au`: 128 page routes, the payment engine, 22 browser test suites and the phase documents in `docs/evolution/`.
- The competitor research comes from public web sources searched on this date. Every material claim links its source.

**How to read the labels**
- **[Verified]:** the company's own pricing or help page, or a primary record such as a press release from an acquirer.
- **[Claim]:** company marketing.
- **[Third-party]:** an aggregator, review site or competitor's comparison page. Treat it as unconfirmed.
- **[Assessment]:** our own judgement.

---

## 1. Executive summary

**The plain finding.** GSN already holds most of the pieces that its competitors sell separately: club administration, sponsorship deals, supplier quotes and purchase orders, a kit studio, a marketplace, ticketing, a shop, donations, paid video, lounges, player experiences and federation competitions. These pieces are mostly real. They run through one payment engine, and browser tests cover them.

What GSN lacks is not features:
1. **Live money.** Mobile money and card providers are coded (Flutterwave, Lenco), but none has been proven against a live account. There is no automated payout to clubs: money is "held by the provider" until an admin marks it settled.
2. **Supply on both sides of the marketplace.** No real sponsors, suppliers or fans are on it yet.
3. **A first two weeks that pulls clubs into deals.** The dashboards show tools, not opportunities.

**The competitive field is fragmented.** Each competitor owns one slice:

| Slice | Who owns it |
|---|---|
| Team admin | TeamSnap, Spond, PlayHQ |
| Recruitment | TransferRoom, Wyscout |
| Athlete deals | Opendorse, OpenSponsorship |
| Sponsorship marketplace | Sponsoo |
| Sponsor CRM | SponsorCX, KORE |
| Fan funding | CrowdSports |
| Ticketing | Quicket |
| Kit | Owayo, Spized |
| Used gear | SidelineSwap |
| Fundraising | GoFundMe |

None of them connects:

> a club's sponsor deal → the kit that carries the sponsor's logo → the shop selling that kit to fans → the match tickets and video where the sponsor is seen → a report back to the sponsor.

None is built around mobile money and small budgets in African markets.

**Recommended position: "the commercial operating network for clubs that have no commercial department".**
- Free club tools are the way in, not the product.
- GSN earns when money moves between clubs, sponsors, suppliers, players and fans, at a published rate.

**The three advantages to build first** (section 23):
1. **Money that works in Zambia from day one:** live mobile money collection and automatic payouts.
2. **An opportunity inbox that fills itself:** demand aggregation to suppliers, sponsor matching and a 14-day activation pipeline.
3. **Proof that sponsors get value:** deliverable tracking and a sponsor report built from GSN's own measured data.

---

## 2. Audit of the existing GSN product

### 2.1 Method and limits
- Each module was classified from three things: its routes, its server actions, and whether a browser test proves it end to end against the test payment provider.
- "Fully functional" means it works in this code base with the **test** payment provider. No module has been proven with real money, so nothing that takes payment counts as production-proven.

### 2.2 Module classification

| Module | Status | Evidence and gaps |
|---|---|---|
| Club registration and dashboard | **1 Fully functional** | `/register` and `/dashboard`. Covered by `journeys.mjs`. |
| Club administration (squad, staff, results, site, news) | **1 Fully functional** | `/dashboard/squad`, `/staff`, `/site`. Clubs cannot enter their own scores; officials do. |
| Federation / association / organiser | **2 Functional but incomplete** | `/org/[slug]` covers seasons, competitions, clubs, players, officials, approvals and production; `journeys.mjs` covers it. There is no link to FIFA Connect IDs ([FIFA](https://inside.fifa.com/advancing-football/fifa-connect/programme-details)), no suspension tracking from cards, and no official for friendlies. |
| Player profiles and management | **1 Fully functional** | Claim flow, player studio, channel, clips, growth. |
| Sponsor discovery and sponsorship workflow | **1 Fully functional** | Offers, packages, agreements with terms hash, commitments, payment by instalment (`sponsor-pay.mjs`). |
| Sponsor advertising and campaigns | **2 Functional but incomplete** | Phase 5: campaigns, placements, proof, measured clicks via `/go/[id]`. Reach is estimated, not measured. No impression tracking, and no on-site ad slots that GSN sells. |
| Sportswear and jersey maker | **2 Functional but incomplete** | Kit studio, designs, orders, print-shop portal (`/printer/[token]`). Real print partners are not onboarded, and pricing depends on the partner. |
| Equipment marketplace | **1 Fully functional** | Listings, enquiries, and buying through GSN (`market-buy.mjs`). No shipping integration: delivery is agreed between the parties. |
| Supplier network (needs, quotes, purchase orders, demand board) | **1 Fully functional** | Phases 3 and 6. `procurement.mjs`, `demand.mjs`. |
| Accommodation, catering, transport | **4 Partially integrated** | These exist as kinds of need and supplier listing categories, handled through quotes and purchase orders. There is no availability calendar or booking product. |
| Player recruitment and transfers | **2 Functional but incomplete** | Club-to-club transfer offers, scouting shortlist, agencies. No video-based search filters comparable to Wyscout, and no international clearance. |
| Fan memberships and subscriptions | **1 Fully functional** | Plan tiers, paid lounges, season passes (`tiers.mjs`, `ppv.mjs`). |
| Club and player lounges | **2 Functional but incomplete** | Text only. Rooms refresh on a 5–15 s timer, with no live push. No blocking or muting between fans. |
| Player-to-fan interactions and one-to-one calls | **4 Partially integrated** | Paid "experiences" exist (meet and greet, coaching, signed item: `experiences.mjs`). **There is no in-app video call.** Meetings are arranged outside GSN. |
| Broadcasting, uploads, highlights | **2 Functional but incomplete** | Uploads, clips, live pages, pay-per-view and season passes. Live streams are embedded from YouTube or Facebook. There is no GSN ingest or transcoding pipeline, and casting is browser-only. |
| Exclusive content | **1 Fully functional** | Pay-per-view, season passes, members-only content (`media.mjs`). |
| Donations and fundraising | **1 Fully functional** | Club giving with no GSN commission on donations; Player Access Fund (`access-fund.mjs`). |
| Stadium and ground campaigns | **2 Functional but incomplete** | `/dashboard/development`, campaign milestones and verification (`campaigns.mjs`, `campaign-verify.mjs`). No match-funding or pledge-on-milestone escrow. |
| Ticketing | **1 Fully functional** | Club and organiser tickets, QR codes, gate scanner (`tickets.mjs`, `org-tickets.mjs`). |
| Merchandise and shop | **1 Fully functional** | Shop, promo codes, referral commissions, refunds (`shop-checkout.mjs`). |
| Payments (collection) | **2 Functional but incomplete** | One engine for every purpose, with a ledger, refunds, webhook checks and fee rules (`payments.mjs`). The Flutterwave and Lenco adapters are coded but **not proven live**. PayPal is not built. |
| Payouts and withdrawals | **5 Missing** | `payoutStatus` stays `held_by_provider` until an admin marks it `settled` by hand. No automated payout, and no withdrawal request screen. |
| Notifications and messaging | **2 Functional but incomplete** | In-app and email notifications with unsubscribe. No SMS or WhatsApp, which matters on low-data phones. No direct messages between club and sponsor outside an offer thread. |
| Admin and platform controls | **1 Fully functional** | Reports, disputes, finance with CSV export, billing, payments, promotions, industries, agencies, printers. |
| Business pages and demand board | **1 Fully functional** | Phase 6, `/business` and `/demand`. |

### 2.3 Duplication, disconnection and inconsistency [Assessment]
- **Three "offer" vocabularies.**
  - Sponsorship offers (`/offers`).
  - Ad campaigns (`/dashboard/ads`). The campaign page itself says payment for a placement "goes through a sponsorship offer".
  - Supplier quotes (`/dashboard/needs`).
  - A club sees three inboxes for what is, to them, one thing: "a business wants to deal with us". **Consolidate them into one Opportunities inbox** with filters.
- **Two club money pages.** `/dashboard/earnings` and the new `/dashboard/commercial` overlap. Keep the commercial report and make "Earnings" a tab of it.
- **The club navigation is long:** 14 links under Money and 5 under Partners. A volunteer administrator on a phone cannot see what matters first.
- **Realtime by polling.** It is acceptable on Wi-Fi, but it costs data on mobile bundles.
- **Permissions:** club roles are owner/admin. There is no "treasurer" or "commercial lead" role with access limited to money.

### 2.4 Feature dependency map

```
Identity & verification (users, clubs, players, orgs, brands, suppliers)
   │
   ├── Club operations (squad, fixtures, results, officials) ── produces → audience & match data
   │                                                                       │
   │   Fans (follow, subscribe, lounges, tickets, shop, donations) ◄───────┤
   │                                                                       │
   ├── Media (video, live, PPV, clips) ── produces → measured views ───────┤
   │                                                                       ▼
   ├── Sponsorship (packages → offers → agreements → deliverables → proof → report)
   │        │                       │
   │        └── Ads (campaigns → placements → tracked clicks)
   │
   ├── Supply (needs → demand board → quotes → purchase orders → delivery → rating)
   │        └── Kit studio → print partners → shop (sponsor logo on kit)
   │
   ├── Players (profile → clips → recruitment/transfers → experiences → earnings)
   │
   └── PAYMENT ENGINE (collect → split → ledger → refund → dispute → PAYOUT [missing])
              └── Reports (finance, club commercial, brand results)
```

Every revenue line depends on the payment engine. **Payout is the missing edge that turns "GSN records money" into "GSN pays clubs".**

---

## 3. Competitor landscape

### 3.1 Named competitors

**Sportech and Tiparra.** We could not verify either as relevant competitors.
- Searches for "Sportech" found no sports-club or sports-commerce platform of that name ([search results, club management listings](https://www.capterra.com/club-management-software/)).
- "Tiparra" appears only as the seller, Tiparra Group Pty Ltd, of one club competition app in Australia ([App Store](https://apps.apple.com/us/app/id6449221632)).
- Before spending effort on either, **the product owner should confirm which companies are meant, with a URL.** We have not invented a profile for them.

| # | Company | Problem / who pays | Revenue model | Markets | Strengths | Weaknesses / gaps | Learn / avoid |
|---|---|---|---|---|---|---|---|
| 1 | **Sportech** | Unverified | Unverified | Unverified | n/a | n/a | Product owner to confirm identity |
| 2 | **TeamSnap** | Team and club admin. Parents and clubs pay. | Free single-team plan; club and league plans quoted by sales [Third-party: [Capterra](https://www.capterra.com/p/123208/TeamSnap/pricing/), [TeamSnap pricing](https://teamsnap.com/pricing)] | Mainly North America | Mature scheduling and registration | No sponsorship marketplace, no supplier network | Learn: a free entry point. Avoid: quote-only pricing for small clubs. |
| 3 | **KORE / Two Circles** | Sponsorship and fan data for rights holders | Enterprise software and services. Two Circles completed its acquisition of KORE on 31 Oct 2024 [Verified: [Business Wire](https://www.businesswire.com/news/home/20241031256653/en/Serent-Capital-Announces-Acquisition-of-KORE-by-Two-Circles)] | Pro clubs and leagues, global | Sponsorship valuation, measurement | Enterprise price and complexity; not for grassroots | Learn: sponsors pay for proof. Avoid: enterprise sales motion. |
| 4 | **CrowdSports** (formerly CrowdTransfer) | Fans fund clubs | Club financing plus fan engagement, "no upfront costs" [Claim, via reposted company posts]. SPORT1 took a stake. | German-speaking Europe | Media distribution through SPORT1 | Small club base | Learn: fans will fund specific goals. Avoid: equity-like products that need financial licensing. |
| 5 | **Tiparra** | Club competition app (one app found) | Free app [Verified: App Store listing] | Australia | n/a | n/a | Not a strategic competitor on current evidence |
| 6 | **TransferRoom** | Club-to-club transfer market | Annual club licence, roughly €15k–30k [Third-party: a competitor's comparison, [footballanalytics.ai](https://footballanalytics.ai/european-football-technology/compare/transferroom)] | Professional leagues | Direct decision-maker network | Price excludes amateur and African clubs | Learn: a verified decision-maker network is the moat. Avoid: pricing out the lower leagues. |
| 7 | **Hudl Wyscout** | Video scouting database | Tiers Copper/Mercury/Gold/Diamond, per login, quote for upper tiers, no free plan [Verified: [Hudl pricing](https://hudl.com/products/wyscout/pricing)] | Global pro | Huge video and data library | Expensive; per-login | Learn: structured clips and stats make players findable. Avoid: competing on data depth. |
| 8 | **Opendorse** | Athlete endorsements (US college NIL) | School software, Starter reported at $499/month [Third-party: [Greenfly](https://www.greenfly.com/other-resources/opendorse-pricing-what-you-should-know/)]. A "30% transaction fee" appears only in a competitor's blog [Third-party, unverified]. | United States | Rate card from deal data; fan-to-athlete marketplace [Claim: [On3](https://on3.com/nil/news/opendorse-launches-new-public-nil-marketplace-blake-lawrence-student-athletes-name-image-likeness)] | US-college specific | Learn: price guidance for athletes. Avoid: opaque fees. |
| 9 | **Sponsoo** | Sponsorship marketplace for athletes, clubs, events | Commission; the company's glossary gives 20% as its example and 20–40% as the industry norm [Claim: [Sponsoo glossary](https://www.sponsoo.com/glossary/provision)] | Germany and Europe | End-to-end: matching, contract, invoicing, proof [Claim] | High take rate; a critical review questions the model ([behindmlm](https://behindmlm.com/mlm-reviews/sponsoo-review-niche-athlete-sponsorship-opp)) | **Closest model to GSN sponsorship.** Learn: run the whole deal. Avoid: 20%+ take rates. |
| 10 | **SponsorCX** | Sponsorship CRM and fulfilment for properties | Custom quote after a demo [Third-party: [rfp.wiki](https://www.rfp.wiki/marketing/sponsorship-management-platforms/sponsorcx/engagerm)] | North America | Inventory, fulfilment, proof of performance | A CRM, not a marketplace; heavy for small programmes | Learn: deliverable tracking and partner portals. Avoid: a separate paid CRM tier for clubs. |

### 3.2 Additional competitors discovered (17)

| # | Company | Category | Model (evidence) | GSN relevance |
|---|---|---|---|---|
| 11 | **Spond** | Team admin, free | App free; money only from payments processed, "3% fee" per App Store listing [Verified: [Spond help](https://help.spond.com/en/articles/25998-spond-is-free-to-download-and-use), [App Store](https://apps.apple.com/gb/app/spond/id755596884)]; Stripe | **Proves GSN's model**: free admin, take a fee on money moved |
| 12 | **PlayHQ** | Community sport registrations (Australia) | Free to clubs; 1.8% platform fee on payments per one AFL page [Third-party: [AFL](https://www.play.afl:443/clubhelp/playhq)] | Federation-level registration with payments |
| 13 | **Pitchero** | Club websites | Packages; clubs keep 100% of their sponsorship revenue [Claim: [Pitchero](https://blog.pitchero.com/webmaster/6-things-your-club-website-can-do-now-to-boost-your-sports-clubs-revenue)] | Sponsor logo placement as a selling point |
| 14 | **OpenSponsorship** | Athlete–brand marketplace | Brand subscriptions (free starter; ~$499/month self-serve) [Third-party: [Capterra](https://www.capterra.co.uk/software/1013491/opensponsorship)]; athlete commission 10–20% [Third-party, unverified] | Brand-pays-subscription alternative |
| 15 | **SponsorUnited** | Sponsorship intelligence | Sales-led, no public price or free plan [Verified: [SponsorUnited llms.txt](https://www.sponsorunited.com/llms.txt)] | Brands pay for deal-price data: a future GSN data product |
| 16 | **SidelineSwap** | Used gear | Free listing; 12% seller fee (10% after 6 sales), $1.99 minimum, $100 cap, plus 2.9%+$0.30 processing [Verified: [help centre](https://help.sidelineswap.com/hc/en-us/articles/360010360999-What-are-the-Fees)] | Benchmark for GSN's marketplace fee |
| 17 | **Owayo** | Custom kit | No minimum order; unit price falls with volume [Claim: [Owayo FAQ](https://www.owayo.com/soccer/faq.htm)] | Potential print partner or competitor for kit |
| 18 | **Spized** | Custom kit | No minimum; reorder at same price [Claim: [Spized](https://www.spized.com/en/ordering-process)] | Same |
| 19 | **Veo** | AI match camera | Camera plus subscription per camera; grassroots plan was £359/year in 2023 [Claim, dated: [Kent FA](https://www.kentfa.com/news/2023/mar/01/new-veo-starter-subscription---designed-for-grassroots-clubs)] | Video source GSN should import from, not compete with |
| 20 | **Quicket** (Ticketmaster) | Ticketing, South Africa | 4.9% ex VAT organiser fee and R7.50 per ticket to the buyer [Claim: [Quicket fees](https://quicket.co.za/fees.aspx)]; acquired by Ticketmaster [Verified: [Live Nation](https://www.livenationentertainment.com/2024/07/ticketmaster-expands-presence-in-africa-with-acquisition-of-quicket)] | **African ticketing benchmark** |
| 21 | **Tix Africa** | Ticketing, Nigeria and Ghana | Used by Sporting Lagos [Third-party: [Inquest](https://inquest.substack.com/p/sporting-lagos-startup-nigerian-football)] | African ticketing |
| 22 | **GoFundMe** | Fundraising | 0% platform fee in the US; 2.9%+$0.30 processing; optional donor tip [Verified: [GoFundMe pricing](https://gofundme.com/pricing)] | Donations must stay near-free; GSN already takes no commission |
| 23 | **Patreon** | Creator memberships | 10% standard fee for new creators from 4 Aug 2025, plus processing [Verified: [Patreon help](https://support.patreon.com/hc/en-us/articles/36426991446797)] | Benchmark for player memberships |
| 24 | **Cameo** | Paid personal videos | Talent gets 75% on web bookings; Apple's 30% applies first on iPhone [Verified: [Cameo help](https://help.cameo.com/support/solutions/articles/43000661477-what-percentage-do-i-earn-from-each-completed-cameo-video-)] | Benchmark for paid player interactions |
| 25 | **FIFA Connect** | Federation registration | Platform and competition system free to member associations; Ghana FA was the lead African pilot [Verified: [FIFA](https://inside.fifa.com/advancing-football/fifa-connect/programme-details), [GFA](https://www.ghanafa.org/gfa-becomes-first-african-association-to-be-connected-to-fifa-connect-programme)] | **Do not compete on federation registration; integrate** |
| 26 | **SportyCam** (Nigeria) | Grassroots player records and footage | Launched June 2025 [Third-party: [TechCabal](https://techcabal.com/2025/11/07/7-african-startups-powering-sales-sports-support-and-settlements/)] | African player visibility |
| 27 | **League Companion** | League management, fan engagement | Venture profile [Claim: [VC4A](https://vc4a.com/ventures/league-companion/)] | African league admin |

Two further African entrants appeared in coverage but could not be verified, so they are not profiled: ProTouch Africa (white-label fan apps) and My Fan Park ([ThisDay](https://www.thisdaylive.com/2026/05/21/how-gamification-is-opening-new-revenue-paths-for-african-sports/), [TechRound](https://techround.co.uk/startups/top-10-sports-tech-startups-in-south-africa/)).

**Not researched to the brief's depth.** User complaints, payment providers and retention tactics for every competitor would each need review-site and app-store analysis. That is listed as follow-up work in section 22, not filled with guesses.

---

## 4–6. Detailed comparison and feature matrix

Each row compares GSN with the strongest competitor for that capability, from GSN's point of view.

| Capability | GSN (verified in code) | Strongest competitor | Verdict |
|---|---|---|---|
| Free club management | Free entry tier | Spond (free), TeamSnap (free team) | **Comparable** |
| Team administration | Squad, staff, fixtures, results | TeamSnap, Spond | **Competitors stronger** (maturity, apps, availability polls) |
| Federation management | Seasons, competitions, officials | FIFA Connect (free to member associations) | **Competitors stronger** on registration; GSN stronger on commerce |
| Sponsor discovery | Brands search clubs and players by measured audience | Sponsoo, OpenSponsorship | **Comparable** |
| Sponsor marketplace | Packages, offers, applications | Sponsoo | **Comparable**; GSN's fee is lower if kept at its current rule |
| Sponsorship contracts | Agreements with terms hash and acceptance | Sponsoo [Claim] | **Comparable** |
| Sponsor campaign fulfilment | Milestones, proof, verification | SponsorCX, KORE | **Competitors stronger** (inventory, portals, valuation) |
| Team advertising | Campaigns, placements, tracked clicks | Pitchero (site sponsors) | **GSN stronger** for small clubs |
| Player endorsements | Player offers via sponsorship | Opendorse (US only) | **Comparable** outside the US |
| Player recruitment | Transfers, scouting, agencies | TransferRoom | **Competitors stronger** at pro level |
| Scouting visibility | Profiles, clips | Wyscout | **Competitors far stronger** |
| Sportswear marketplace | Shop, kit orders | Owayo, Spized | **Comparable**; theirs is manufacturing |
| Jersey manufacturing | Studio plus print partners (none onboarded) | Owayo, Spized | **Competitors stronger** |
| Used equipment | Buy through GSN | SidelineSwap | **Comparable** (no shipping integration) |
| Fan subscriptions | Tiers, season passes | Patreon | **Comparable** |
| Club lounges | Text, timed refresh | none found | **No competitor offers it** |
| Player lounges | As above | none found | **No competitor offers it** |
| Paid player interactions | Experiences, no in-app call | Cameo | **Competitors stronger** |
| Video and broadcasting | Uploads, embeds, PPV | Veo, Hudl | **Competitors stronger** on capture |
| Ticketing | QR, gate scanner | Quicket | **Comparable** |
| Donations | No commission | GoFundMe | **Comparable** |
| Stadium fundraising | Milestones and verification | GoFundMe, CrowdSports | **GSN stronger** (verified milestones) |
| Merchandise | Shop, promo codes, referrals | Pitchero shop add-ons | **Comparable** |
| Accommodation marketplace | Needs, quotes, POs | none found for clubs | **No competitor offers it** (GSN partial) |
| Food and catering | As above | none found | **No competitor offers it** |
| Transport | As above, plus demand aggregation | none found | **No competitor offers it** |
| Payment and revenue distribution | Engine, splits, ledger; **no payout** | Spond (Stripe payouts) | **Competitors stronger** until payout is built |
| Advertising monetisation | Club-run campaigns; no GSN ad slots | none at grassroots level | **No competitor offers it** at grassroots level |

**Where competitors are substantially ahead:**
- automated payouts;
- video capture and scouting data;
- sponsorship valuation and measurement;
- native mobile apps;
- federation registration (FIFA Connect is free).

### 7. Competitor pricing and revenue analysis

| Model | Examples | Typical rate |
|---|---|---|
| Free app + fee on money moved | Spond, PlayHQ | ~1.8–3% |
| Marketplace commission | Sponsoo, SidelineSwap, Cameo | 10–25% |
| Organiser fee + buyer booking fee | Quicket | 4.9% + flat fee per ticket |
| Creator membership fee | Patreon | 10% |
| Zero platform fee + processing + tip | GoFundMe | 0% + 2.9% + $0.30 |
| Annual licence | TransferRoom, Wyscout, Veo | €/£ hundreds to tens of thousands |
| Enterprise / quote | KORE, SponsorCX, SponsorUnited | Undisclosed |

Rates are as sourced in section 3. Mobile money collection in Zambia costs 1–4% per transaction under MTN's partner terms, negotiable [Verified: [MTN MoMo developer](https://momodeveloper.mtn.com/Zambia_Widget_productDetails)].

---

## 8. GSN strengths and weaknesses

**Strengths [Assessment, based on the code]**
1. One payment engine covers 14 purposes, with a ledger, refunds, disputes, and fees per purpose.
2. Sponsorship, supply, kit, shop, tickets, media and donations share identity and money, so cross-selling is possible.
3. Honest measurement: every figure is labelled estimated or measured, which sponsors trust.
4. Safeguarding: players under 18 are hidden from sponsors, and donations carry no commission.
5. Global defaults: regions, currencies, promotions by nation.
6. Demand aggregation to suppliers, which no competitor found offers clubs.

**Weaknesses**
1. No live payment proof and no payouts.
2. Web only, with no native app. Polling costs data.
3. No SMS or WhatsApp channel.
4. No real print, transport or hotel partners onboarded.
5. Too many separate inboxes and navigation entries.
6. Scouting depth is far behind Wyscout.

## 9. Unoccupied opportunities [Assessment]
- **Logistics for clubs** (transport, accommodation, catering) bought through aggregated demand. No competitor found does this for amateur clubs.
- **Small-ticket sponsorship** (from about $100 a season) with automated fulfilment proof. Enterprise tools ignore this market, and Sponsoo's 20% take rate makes small deals uneconomic.
- **Sponsor-on-kit-in-shop loop:** sponsor money funds kit, the kit is sold to fans, the sponsor gets a measured report.
- **Diaspora fans** paying clubs at home in hard currency (card or PayPal), while the club receives local money.
- **Verified grassroots match records** that become scouting evidence: officials enter results, which TransferRoom and Wyscout do not cover below pro level.

---

## 10. Differentiation strategy

Do not out-feature anyone. **Connect what exists into three loops, and measure each loop:**

1. **Sponsor loop:** package → offer → agreement → deliverables → proof → measured report → renewal.
2. **Supply loop:** need → demand board → aggregated price → purchase order → delivery → rating → repeat order.
3. **Fan loop:** follow → watch → ticket, shop, membership or donation → lounge → return.

The player economy sits inside all three: player offers, player clips, experiences and memberships.

## 11. Fourteen-day club activation blueprint

This tracks **access to opportunities**, never promised deals. Each step creates a visible item in the club's pipeline.

| Day | Club action | What GSN does | Pipeline item created |
|---|---|---|---|
| 0 | Register (free) | Suggests region, currency, sport | Profile 30% complete |
| 1 | Add squad and fixtures | Opens public club page and fixtures | Fan-ready page |
| 2 | Connect a payout account (mobile money) | Verifies with a test collection of the smallest amount | **Can receive money** |
| 3 | Publish a sponsorship package (prices suggested from deal data) | Lists the club on the sponsor search; emails matching brands | Package live |
| 4 | Post 2–3 needs (kit, transport, equipment) | Adds them to the demand board; notifies matching suppliers | Needs open |
| 5 | Open the shop and tickets for the next match | Gives a QR gate list | Sellable items |
| 6 | Invite 20 supporters by WhatsApp link | Sends referral and membership offer | Fan count |
| 7 | **Week-one report:** offers received, quotes received, fans | | |
| 8–10 | Respond to quotes; accept or counter | Purchase orders through GSN | Deals in progress |
| 11 | Upload highlights from the last match | Clips go to the fan home and the scouting view | Media |
| 12 | Launch a fundraising target (optional) | Milestones, verification | Campaign live |
| 13 | Review sponsor applications and offers | | Offers in progress |
| 14 | **Activation review:** what is live, what is pending, what is paid | Suggests next three actions | Score |

**Success measure:** the share of clubs reaching "can receive money" plus at least one of {quote received, sponsor offer received, first fan payment} by day 14.

## 12. Sponsor acquisition engine blueprint
- **Public opportunity pages**, one per package and per tournament, indexable by search engines. Use the existing `/business/[key]` pattern for industries.
- **Search** by sport, region, budget, audience (followers and measured video views exist), and age band, with under-18s excluded.
- **Automated proposal:** a one-click PDF and web page from the club's package and measured audience.
- **Agreements:** already built (terms hash, acceptance).
- **Deliverables:** extend campaign milestones to every sponsorship. Each deliverable needs proof and sponsor acceptance.
- **Reporting:** extend `/brand/[slug]/report` with verified deliverables, measured views of the club's videos, clicks, and shop sales of kit carrying the logo.
- **Supply side:** GSN business development onboards 20–50 regional brands (telecoms, banks, breweries where allowed, agro-dealers) per market. The product does not create sponsors by itself.

## 13. Supplier marketplace blueprint
- **Verified suppliers:** add business registration and, for licensed industries, licence fields; show a "Verified" badge.
- **Group buying:** the demand board already lets a supplier price many clubs at once. Add "join this group price": clubs opt into a supplier's bulk offer before an expiry date, and the order is placed when the minimum is met.
- **Supplier-sponsored offers:** a supplier funds a discount for clubs in return for logo placement. This is a sponsorship with goods as payment, using the existing agreements.
- **Kit:** onboard 2–3 print partners per region through the existing printer portal. Benchmark against Owayo and Spized's no-minimum offer.
- **Logistics (transport, hotels, catering):** keep to quotes and purchase orders. Do not build a booking engine yet.

## 14. Player and fan economic models

**Players:**
- Free profile and clips.
- Endorsements through sponsorship offers.
- Paid experiences. Keep 75–80% to the player, which matches or beats Cameo's 75%.
- Player memberships at a 10% fee, matching Patreon.
- Merch through the club shop.
- Guardrails:
  - under-18s go through guardians and are not shown to sponsors (already built);
  - no paid one-to-one calls for minors;
  - no exclusivity without written terms.

**Fans:**
- Free follow, plus a paid membership tier.
- Paid lounges, tickets, shop and season passes.
- Donations stay free of commission.
- Reasons to return: live match pages, lounge during matches, verified fundraising progress, member-only clips.

## 15. Revenue and commission architecture

Fees already live in `feeRate(kind)` and can be changed by an admin, so these are settings, not code changes. They are proposals for the product owner to set.

| Stream | Who pays | When | Proposed GSN take | Processing | Refund/dispute exposure | Adoption risk |
|---|---|---|---|---|---|---|
| Sponsorship | Brand | Per instalment | 5–8% (well under Sponsoo's 20%) | Card / mobile money | Medium (deliverables) | Low if under 10% |
| Marketplace / supply POs | Club | On payment | 3–5% | Mobile money 1–4% | High (delivery) → disputes queue exists | Medium |
| Used gear | Buyer → seller | On sale | 8–10% (SidelineSwap 10–12%) | | Medium | Low |
| Tickets | Fan | On sale | 3–5% or a small per-ticket fee to the buyer (Quicket 4.9%) | | Low | Low |
| Shop and merch | Fan | On sale | 5% | | Medium | Low |
| Memberships and lounges (digital) | Fan | Monthly | 10% | **Google Play / Apple rules apply in native apps** | Low | Low |
| PPV and season passes (digital) | Fan | On purchase | 10–15% | As above | Low | Low |
| Player experiences | Fan | On booking | 20–25% | | Medium | Low |
| Donations | Fan | On gift | **0%** (optional tip to GSN) | Processing only | Low | Must stay free |
| Ads by brands to clubs | Brand | Via sponsorship | As sponsorship | | | |
| GSN-sold ad slots | Brand | Campaign | Revenue share 50/50 with the club whose page shows the ad | | | Medium |
| Kit manufacturing | Club | On order | 5–10% margin on the partner price | | High (quality) | Medium |
| Premium business tools | Brand or supplier | Monthly | Subscription (e.g. verified badge, deal data) | | Low | Low |
| Club plan subscription | Club | Monthly | **Optional only**; the free tier must cover activation | | | High if forced |

**Platform policy.**
- Google Play requires Play Billing for digital content and subscriptions inside the app. Physical goods and physical services are outside it ([Google Play Payments policy](https://support.google.com/googleplay/android-developer/answer/10281818)).
- So if native apps ship, memberships, PPV and lounges in the app need Play or Apple billing, or must be sold on the web.
- Tickets, kit, gear, purchase orders and sponsorship can use GSN's own providers.

**Payment providers.**
- Keep Lenco and Flutterwave for Zambian mobile money. Flutterwave holds a Bank of Zambia payment-system licence ([The Paypers](https://thepaypers.com/payments/news/flutterwave-gains-payment-system-licence-from-the-bank-of-zambia)).
- Add PayPal or card for diaspora fans.
- Negotiate MTN collection rates in the 1–4% band.

## 16. African market entry and expansion
- **Start in Zambia:**
  - prove live mobile money and payouts;
  - onboard one league or association as an anchor (officials, results, tickets);
  - recruit 10 local suppliers (transport, kit, equipment) and 10 brands.
- **Then neighbouring markets** that share mobile money rails (Malawi, Tanzania, Zimbabwe), using the existing region and currency support.
- **Low data:** compress video, add SMS and WhatsApp notifications, and replace polling with push only where it saves data.
- **Not second-class:** the same product, prices in the local currency, and international sponsors reached through the same search.
- **Diaspora:** "support your home club" membership in USD, GBP or EUR, paid out locally.

## 17. Network effects and defensibility
- **Verified records:** official match results, verified fundraising milestones, completed purchase orders with ratings, accepted sponsor deliverables. These are earned, not imported.
- **Cross-side effects:**
  - every club need makes the demand board more valuable to suppliers;
  - every supplier makes the board more valuable to clubs;
  - every measured audience makes clubs more valuable to sponsors.
- **Portability:** let clubs export their data (fixtures, squad, finance CSV already exists). The lock-in should come from relationships and history, not trapped data.

## 18. UX and dashboard recommendations
1. **Replace the club dashboard home with an "Opportunities" home:**
   - offers received;
   - quotes received;
   - deals awaiting your answer;
   - money in this month (from the commercial report);
   - next match;
   - fundraising progress;
   - outstanding commitments.
2. **Merge the three inboxes** (sponsorship offers, ad campaigns, supplier quotes) into one Opportunities list with type filters.
3. **Collapse the Money navigation** to Sell (shop, tickets, codes), Buy (needs, purchase orders), Report (commercial report, earnings), and Giving.
4. **Separate home screens** for each kind of user:
   - club, federation and player already have their own homes;
   - sponsor home: opportunities that match its brief;
   - supplier home: open demand in its categories;
   - hospitality provider: open accommodation, catering and transport needs.
5. Show an **activation checklist** for the first 14 days on every new club account.

## 19. Recommended market positioning

| Position | Market potential | Competitive pressure | Monetisation | Acquisition cost | Complexity | Network effects | Defensibility |
|---|---|---|---|---|---|---|---|
| A. Sports management OS | Large but crowded | Very high (TeamSnap, Spond, PlayHQ, FIFA Connect free) | Low (fees on dues) | High | Medium | Weak | Weak |
| B. Sports commercial marketplace | Medium | Medium (Sponsoo, SidelineSwap) | High | Medium | Medium | Strong two-sided | Medium |
| C. Integrated economic network | Largest | Low (no one connects it all) | Highest | Medium if led by B | High | Strongest | Strongest |

**Recommendation: C as the destination, entered through B.** Lead with the commercial marketplace, which brings in money, and keep the management tools as the free entry point that feeds it.

- **Positioning statement:** GSN is where clubs without a commercial department find sponsors, buy what they need at group prices, and get paid by fans, with every payment, delivery and deliverable recorded.
- **Value proposition:** free club tools; money in from sponsors, fans and tickets; better prices on what you buy; a record that proves it.
- **Club:** "Join free. In two weeks have a sponsor package live, your needs in front of suppliers, and fans able to pay you by mobile money."
- **Sponsor:** "Find clubs by real, measured audience in your region. Pay through one contract. Get proof of every deliverable."
- **Player:** "A verified record of your matches and clips, offers from sponsors and clubs, and paid fan experiences where you keep most of the money."
- **Fan:** "Watch, chat and support your club, and see exactly where your donation went."
- **Supplier:** "See what clubs need now, priced as one order to many clubs, paid through GSN."

## 20. Phased technical roadmap

**Priority 1: fix and connect**

| Item | New or existing | Problem | User | Benefit | Dependencies | Complexity | Success indicator |
|---|---|---|---|---|---|---|---|
| Live Lenco and Flutterwave proof in Zambia | Existing | No real money yet | All | Any revenue | Merchant accounts, keys in the admin store | M | First 100 live payments reconciled |
| Automated payouts and a payout account per club or player | New | Money held, settled by hand | Clubs, players, suppliers | Trust, retention | Provider payout APIs | M–L | Median time from payment to payout < 3 days |
| One Opportunities inbox | Existing (merge) | Three inboxes | Clubs | Response rate | Offers, campaigns, quotes | M | Reply within 72 h > 60% |
| Opportunities dashboard home + 14-day checklist | Existing (redesign) | Empty dashboards | Clubs | Activation | Reports data | M | 14-day activation rate |
| SMS / WhatsApp notifications | New | Low-data users miss alerts | All | Response rate | Provider (e.g. Africa's Talking or Twilio, cost to be compared) | S–M | Notification open rate |
| Treasurer / commercial role | Existing (extend) | Only owner or admin | Clubs | Safer money handling | Club staff roles | S | Clubs with 2+ money users |

**Priority 2: competitive differentiation**

| Item | Type | Benefit | Complexity | Indicator |
|---|---|---|---|---|
| Sponsorship deliverables + sponsor report for every deal | Extend campaigns | Renewals | M | Renewal rate |
| Group-buy on the demand board | Extend Phase 6 | Lower prices for clubs | M | Average discount versus single quote |
| Verified supplier badge | New | Trust | S | Disputes per 100 POs |
| Suggested package prices from GSN deal data | New | Faster packages | M | Packages published per new club |
| Diaspora membership in hard currency | Extend tiers | Fan revenue | S | Foreign-currency members |
| In-app paid video call for experiences (adults only) | New | Player income | L (consider a third-party video provider) | Bookings |

**Priority 3: network expansion**
- FIFA Connect ID link for registered players (integrate, do not compete).
- Cross-border sponsor search.
- Regional tournaments with shared sponsor packages.
- International kit and equipment suppliers.
- Federation partnerships per country.

**The smallest set that changes the outcome:** live money with payouts, the Opportunities home with the 14-day checklist, and sponsor deliverable reports. Everything else waits.

## 21. KPIs
- **Activation:** % of clubs that can receive money by day 14; % with at least one opportunity by day 14.
- **Liquidity:** quotes per need; sponsor offers per published package; time to first quote.
- **Money:** gross confirmed payments per club per month; GSN take rate; refund rate; dispute rate; time to payout.
- **Retention:** clubs active at 90 days; sponsor renewals; fans paying at 90 days.
- **Trust:** % of purchase orders completed without dispute; % of deliverables verified.

## 22. Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Live payment integration fails or fees are higher than modelled | Medium | High | Prove with small live amounts first; keep two providers |
| Payout licensing or regulation (holding client funds) | Medium | High | Use the providers' split or payout products; take legal advice per country |
| Too few sponsors or suppliers (empty marketplace) | High | High | Business development before launch per market; seed demand board |
| Take rates discourage use | Medium | Medium | Publish rates; keep donations at 0% |
| App store billing rules on digital goods | High if native apps ship | Medium | Sell digital items on the web, or price in store fees |
| Safeguarding failure (minors, paid calls) | Low | Very high | Keep under-18s hidden; no paid calls for minors |
| Data cost limits engagement | High | Medium | SMS and WhatsApp; compress media |
| Competitor research gaps (Sportech, Tiparra unidentified; user complaints not mined) | Certain | Low | Product owner to confirm the companies; run a review-mining pass |
| Gambling-adjacent features (Zambian gaming rules still outstanding) | Unknown | High | No prediction or betting features until the rules are reviewed |

---

## WHAT COMPETITORS DO THAT GSN MUST MATCH, WHAT THEY DO THAT WE SHOULD IMPROVE, AND WHAT THEY DO NOT DO THAT GSN CAN OWN

| Must match | Should improve | Can own |
|---|---|---|
| Automatic payouts to clubs (Spond via Stripe) | Sponsorship take rate: Sponsoo 20% → GSN single digits | Aggregated club demand priced by suppliers in one step |
| Free core club admin (Spond, PlayHQ, TeamSnap free tier) | Sponsor fulfilment proof (SponsorCX) made affordable for grassroots deals | Sponsor → kit → shop → report loop |
| Mobile-first apps and low-data notifications | Ticketing fees (Quicket 4.9% + R7.50) with mobile money | Transport, accommodation and catering for amateur clubs |
| Published, simple fees (SidelineSwap, Patreon, GoFundMe) | Fan-funding (CrowdSports) with verified milestones instead of equity | Verified grassroots match records as scouting evidence |
| Player rate guidance (Opendorse rate card) | Player interactions (Cameo) with safeguarding for minors | Diaspora support paid in hard currency, received locally |
| Integration with federation registration (FIFA Connect) | Video capture: import from Veo and others rather than compete | One record of every payment, delivery and deliverable for a club |

---

## 23. Final strategic answer

**Why join GSN if you already use other platforms?** None of them puts money in your hands from the businesses and fans around you.
- **Club:** Spond and TeamSnap run your team, but no sponsor or supplier is on them.
- **Sponsor:** Sponsoo and SponsorCX either take a fifth of the deal or charge enterprise prices, and neither reaches a Zambian district club.
- **Player:** Wyscout and TransferRoom never see a player below the professional level.
- **Fan:** GoFundMe takes your donation but cannot show you the new goalposts.

GSN is the only place where those parties already meet, with the money recorded.

**What GSN must become.** The place where a club's commercial life actually happens. If sponsorship money, supply orders, ticket and shop takings and fan support all flow through one account, with payouts the club can trust, the club has no reason to leave. Leaving would mean giving up its pipeline, its suppliers, its sponsors' reports and its verified history.

**Decisive position:** the commercial network for clubs without a commercial department, starting in Zambia and built for the world.

**The three advantages to build first:**
1. **Money that works:** live mobile money collection and automatic payouts, proven in Zambia.
2. **The Opportunities engine:** one inbox, a 14-day activation pipeline, and group buying on the demand board.
3. **Proof for sponsors:** deliverables and measured reports on every deal, so small sponsors renew.

**What waits:**
- native apps;
- in-app video calls;
- GSN-sold ad slots;
- federation registration (integrate with FIFA Connect instead);
- anything touching betting or prediction until the Zambian gaming rules are reviewed.
