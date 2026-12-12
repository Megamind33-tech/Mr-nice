# Paid lounges (master prompt section 9)

## What changed

- **Three members-only rooms** in the Fan Lounge, next to the free rooms, which stay free:

  | Room | Who can read and post |
  |---|---|
  | Supporters Lounge | Fan Plus, Premium and VIP |
  | Premium Lounge | Fan Premium and VIP |
  | VIP Lounge | Fan VIP only |

- **Access comes from plan features** (`fan.lounge_plus`, `fan.lounge_premium`, `fan.lounge_vip`).
  - Migration 0037 adds them to the fan plans as admin-editable rows. It also updates the plan descriptions, but only where they still say the original text.
  - The checkout page lists the rooms under "What you get".
- **Checked on the server every time.**
  - Without the feature, the room page shows a locked screen with "Join with Fan Plus" (or Premium, or VIP) and no messages.
  - The post action refuses to save a message.
  - When a plan ends, access ends with it.
- **The room list** shows the paid rooms with a crown, and "Members" with a lock when the fan is not a member.
- **Migration 0037** (additive) widens the lounge room check to allow `tier:plus`, `tier:premium` and `tier:vip`.
- **Moderation and reporting** work as in the free rooms.
- **Tests:**
  - unit tests for the room keys and access in `tests/lounge-rules.test.ts`;
  - `tests/e2e/tiers.mjs`: a Fan Plus member posts in the Supporters Lounge, the Premium Lounge stays locked for them, and a free fan sees the join screen and none of the members' messages.

## Not done yet

- **Club-run paid rooms**, for example a club's own members' room with the money going to the club. This needs a decision on the revenue split, and online payment through GSN.
- **One-off passes** for a single match lounge. These also wait on a live payment provider.
