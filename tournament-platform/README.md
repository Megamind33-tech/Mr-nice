# Rondo (working name)

Free club websites, a video-backed player market and tournaments for any football club.
Built with Next.js 16 (Cache Components), Tailwind, shadcn/ui, Drizzle ORM and Postgres.

## What works today
- Landing page (`/`)
- Club registration and sign-in (`/register`, `/login`): email and password, scrypt hashing, hashed server-side sessions
- Automatic free club website for every club (`/clubs/[slug]`) with a "Powered by" badge
- Club dashboard (`/dashboard`): edit the website, add and remove players
- Club directory (`/clubs`)
- Post match results with scorers, upload video evidence (MP4, MOV, WebM up to 300 MB, content-checked, seekable playback), opponent confirmation or dispute (`/matches/[id]`)
- Under-18 footage is visible only to the posting club unless guardian consent is confirmed
- Safeguarding rule enforced in code: players under 18 are hidden from every public page until a guardian has consented

## Not built yet
The public player market and rankings, tournaments, uploads (club logo and photos), payments, custom domains, subdomain routing (`club.yourdomain.com`), email verification and password reset.

## Run it
```bash
npm install
# Option A: embedded database, nothing to set up
npm run dev
# Option B: real Postgres (recommended, matches production)
cp .env.example .env.local   # set DATABASE_URL
npm run dev
```
Migrations in `./drizzle` are applied automatically on first database use. After changing `src/db/schema.ts`, run `npx drizzle-kit generate`.

The brand name lives in `src/lib/brand.ts`.

## Player market and club website designs

- `/players` ranks registered players from posted results with video evidence (3 points per goal, 2 per assist; opponent-confirmed results count in full, unconfirmed at half, disputed not at all). Under-18s appear only with guardian consent. Clubs can mark a player "open to offers"; other signed-in clubs can send one enquiry per player per week, which lands in the owner's dashboard inbox.
- Each club gets a full website engine with three skins (Stadium, Broadcast, Editorial): home, news, team (men, women, academy), tickets, shop, donations, contact and sponsors. Clubs manage everything in `/dashboard/site` and upload crest, hero and product photos.
- Shop, tickets and donations take **requests**: the buyer gets an order reference and the club's payment instructions (for example a mobile money number); the club marks it paid. Ticket capacity is enforced. **Online card or mobile-money payment is not connected yet** and needs a payment provider account.
- Not built: email notifications for orders, refunds, newsletter, custom domains, moderation.
