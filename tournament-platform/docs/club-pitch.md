# GSN club pitch and demo script

Status of this document: written from what is built and tested in the product. Anything marked **Not yet** must not be promised to a club.

## 1. The one-page pitch

**Headline:** Your club online in a day: your own website, tickets, memberships and player profiles. Free to start. We only earn when you do.

**The problem (their words, ask first):**
- "How do fans find your fixtures and results today?"
- "How do you sell tickets and take membership money?"
- "How do your players show what they can do to the next team?"

**What a club gets**

| They get | What it is | Status |
|---|---|---|
| Their own website | Drag-and-drop builder with 38 blocks, news, events, fixtures, results, their colours and logo | Built and browser-tested |
| Their own web address | Club domain with automatic HTTPS (Docker/Caddy deploy kit) | Built; needs the VPS set up and DNS pointed |
| Tickets | Drag-and-drop ticket designer, ticket sales page, gate scanning | Built and browser-tested |
| Memberships and shop | A members area for the club and a shop block on the club site | Built as screens; shop and membership **payments** depend on live payments (section 2) |
| Official squad and player profiles | Roster, bench, fan wall; each player gets a public page and printable CV | Built and browser-tested |
| Recruitment | Publish trial and signing opportunities, receive applications, shortlist, invite to trial, free for players | Built and browser-tested |
| Match video analysis | Upload a match, get tracking, ratings and a full-time report | Built; **Not yet** proven on real match footage |

**How we earn (keep it simple):** free to start. We take a small percentage of each ticket, membership and shop payment the club earns. The exact percentage is a business decision: **to be set before the first meeting**. No fee to players, ever.

**Why GSN and not a generic website:** the club's players are discoverable by other teams and scouts; the club's fans, fixtures, results and video are in one place; the same squad data feeds analysis when the club is ready.

**The ask:** one season as a launch partner. We build their site with them, they sell tickets and memberships through it, and we learn together.

## 2. Before the first meeting: what must be true

These are blockers, not nice-to-haves. Do not pitch money-in until the first is closed.

1. **Live payments.**
   - Flutterwave: open a merchant account, enter sandbox keys at `/admin/payments`, make a real sandbox payment end to end, then switch to live. The live switch refuses until the sandbox payment has happened (see `docs/payments.md`).
   - Lenco: its public API has no collection or payout endpoint, so it cannot take payments for us yet. Do not mention it as a payment option.
   - Test mobile money specifically with a real small amount before telling a Zambian club it works.
2. **Payouts.** Confirm how and when the club's share reaches them, and that you can explain it in two sentences. The payout ledger exists; a real payout to a real club has not been run.
3. **Hosting.** Deploy on the VPS, run migrations through `0087`, set `ADMIN_EMAILS`, `CRON_SECRET`, and any provider secrets. Confirm a club custom domain gets a certificate.
4. **Commission.** Decide the percentage and write it in the one-page pitch.
5. **A demo club.** Create "Demo FC" with real-looking, clearly fake data, so you never demo with a real club's information.

## 3. The 15-minute demo (laptop and phone)

Use one demo club logged in on a laptop and the public site open on a phone. Say less than you click.

| Min | Do | Say | Route |
|---|---|---|---|
| 0-2 | Ask the three questions in section 1. Listen. | Nothing about features yet. | |
| 2-5 | Register a new club live: name, city, email. | "This is all it takes. Your site exists now." | `/register` |
| 5-8 | Open the site builder. Change colour, add a hero, a fixtures block and a news post. Open it on the phone. | "Your fans see this on their phone today. You do not need a developer." | `/dashboard/site/builder` |
| 8-10 | Open the ticket designer, drag a design, publish a match ticket. Show the buy page on the phone. | "Fans pay online; you scan at the gate. No more cash at the door." Do not complete a real payment unless section 2 item 1 is done. | `/dashboard/tickets` |
| 10-12 | Show memberships and the shop tile. | "Season passes and kit sales run through the same site." | `/dashboard/members` |
| 12-14 | Show a player's public profile and the printable CV on the phone. | "Every player gets a page they can send to any team. Free for them." | `/p/[code]` |
| 14-15 | Show a recruitment opportunity and an applicant. | "When you need players, the right ones apply to you." | `/dashboard/recruitment` |

Close: "Would you run your next home fixture through this? What would you need to see first?" Then stop talking.

**Leave analysis for the second meeting** unless they ask: the numbers are not yet proven on real footage, so show it as "coming with a pilot", not as a finished product.

## 4. Likely objections

- **"What does it cost?"** Free to start. We take a percentage of what you earn through the site. (State the real number.)
- **"We already have a Facebook page."** Keep it. The site is where tickets, memberships and fixtures live, and Facebook posts point to it.
- **"Our fans pay with mobile money."** That is the main integration risk. Only say yes once the live test in section 2 has passed. Until then say: "That is what we are connecting now; I will show you when it is live."
- **"Who sees our players' data?"** Hidden by default rules: under-18 players are not shown publicly without guardian consent, players control their own visibility, and clubs never see a player's birth date or contact details through recruitment.
- **"We do not have internet people."** The builder is point-and-click; we set it up with you.
- **"What if you disappear?"** Do not promise data export: it has not been built or checked. Say: "Your domain is yours, and we will agree an export of your data in writing before you commit." Then build it.

## 5. Do not say

- That video analysis is proven or accurate: it has not run on real match footage.
- That mobile-money payments work until a live test has passed.
- That Lenco is supported for payments.
- Any ticket, member or user numbers. There are none to quote yet.
- Any testimonials. There are none.

## 6. After the meeting

- Same day: send a short thank-you with the one-page pitch and the single agreed next step.
- Within a week: build their site in their colours and show it before asking for anything.
- Track in one sheet: club, contact, date, what they asked for, what blocked them. The blockers are the product roadmap.
