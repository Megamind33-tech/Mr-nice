# Target architecture

**Principle: one app, one database, one identity, one notification path, one storage path, one money path.**
The target is reached by connecting existing domains and adding tables beside them, not by replacing the stack.

## Keep as is

| Layer | Decision | Why |
|---|---|---|
| Next.js 16 app (pages + server actions + route handlers) | Keep | Every role and workflow already lives here with server-side permission checks |
| PostgreSQL + drizzle migrations | Keep | 89 tables, constraints carry business rules (one open offer, one active representation, exclusive registrations) |
| Auth (scrypt, hashed sessions) | Keep | No demonstrated need to change |
| `storage.ts` (disk/S3), `/media/[key]` | Keep | Single media path |
| `notify.ts` | Keep, extend | Single notification path; add push later as another channel |
| Billing module (`PaymentProvider`, ledger, webhooks, verify-before-grant) | Keep, extend to fan commerce and marketplace commission | Already auditable and safe against frontend payment claims |
| Python venue box | Keep | Proven offline-safe recording; broadcast builds on it |

## Not adding now (and when we would)

- **NestJS / microservices**: no. Server actions and route handlers already separate domains by module; a second
  backend would duplicate auth and permissions.
- **Redis + BullMQ**: not yet. Background work today is small (emails after response, daily cron). Add a queue when a
  workload needs retries at volume (bulk email, graphics rendering, transcoding). Until then use a `jobs` table polled
  by the existing cron endpoint, which needs no new infrastructure.
- **WebSockets**: not yet. Live pages auto-refresh. Add Server-Sent Events from a route handler for live scores when
  latency matters; no separate socket server.
- **Flutter**: out of scope for this repository; the web app is responsive and installable.

## Shared domain spine (to build by connecting)

```
             organizations ─ seasons ─ competitions ─ competition_seasons
                                              │
   clubs ─ teams ─ players ──────────── fixtures  ◄── single source for a scheduled match
     │                │                     │  (new nullable fixture_id on matches, live_matches,
     │                │                     │   production_sessions, ticket_events, sponsorship assets)
     │                │                     ▼
     │                │                 matches (result + video) ─► stats, Elo, clips, media graphics
     │                └─ career_entries (new) ◄─ squad add, transfer completion
     ├─ sponsorship_assets (new) ◄─ reservations (exclusive) ◄─ sponsorship_offers (existing)
     ├─ resource_requests (new) ─► quotes (new) ─► bookings (new) ◄─ providers = market listings + kit printers
     └─ orders (existing) ─► billing_payments (existing, once a real provider exists) ─► ledger
```

### Event rules (what happens automatically)

| Event | Effects (each through existing modules) |
|---|---|
| Fixture created | Appears on club page, events calendar, live schedule, ticketing option, sponsorship inventory (match assets), followers notified |
| Fixture result recorded | Standings (exists) + linked `matches` row → player stats, Elo, result graphic, sponsor report entry |
| Player added / transfer completed | Squad (exists) + career entry + registrations ended (exists) + recruitment visibility re-applied |
| Sponsorship offer accepted | Asset reservation (exclusivity check), club sponsor logo, deliverables scheduled |
| Supplier listing / quote | Discoverable in exchange; request → quotes → booking → completion recorded |

Each rule runs inside the action that causes it (one transaction where possible), so there is no hidden event bus to
operate. Rules that do slow work (graphics, email) are queued in the `jobs` table.

## Rules every new module must follow

- Server-side permission checks in every action; no trust in client state.
- Money: integer minor units (`bigint`/`integer`), currency code beside it; never floats.
- Paid access only after `verify` with the provider (billing module); never from a redirect or client message.
- Minors: reuse the age/guardian filters; never charge a minor; never show minors to advertisers.
- Safety and account security are never paid features.
- Additive migrations only; no drops or renames without the rollback plan in IMPLEMENTATION_ROADMAP.md.
- Mock or test data is labelled as such in the UI (as the test payment page already is).
