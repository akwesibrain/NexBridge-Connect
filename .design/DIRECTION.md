# Nexbridge Connect — DIRECTION

## Brief
- **What / who:** Enterprise SMS platform (web app, ~45 screens) for Ghanaian
  businesses, banks, schools, hospitals, retail, government and developers,
  plus an internal admin console.
- **The daily job:** send messages and see whether they are being delivered.
- **Feel (this pass):** the confidence and precision of a top-tier
  infrastructure company. It replaces the earlier warm cream and coral
  "Daybreak delta" direction, which read as friendly but not enterprise-grade.

## Concept: Volta & Gold
Nexbridge is **signal infrastructure**. Deep Volta teal (Lake Volta) is the
ground the network runs on; Gold Coast gold is the signal moving across it.
No flag kitsch, no telecom blue.

## Tokens (tailwind.config.js)
| token | value | job |
|---|---|---|
| `night` | `#071d1a` | sidebar, heroes, footer, toasts, tooltips |
| `brand-600` | `#0d6b5b` | primary action on light surfaces |
| `gold-400` | `#e9a52c` | the one accent: live pulses, active nav marker, primary action on night |
| `surface-muted` | `#f5f6f4` | app canvas |
| `line` / `line-strong` | `#e5e8e6` / `#d7dcd9` | hairlines, input borders |
| `navy-900` | `#121c1b` | ink (the `navy` name is kept; the ramp is teal-tinted ink) |

Status stays semantic: emerald delivered, amber pending, red failed, each with
a dot so colour is never the only signal.

## Type
- **Bricolage Grotesque** for display: tight tracking (−0.03 to −0.045em),
  used large for headlines and key figures.
- **Instrument Sans** for UI and body text.
- **Geist Mono** only for code, IDs and sender names.

## Shape and depth
Radii are 8–10px on controls, 16px on cards and 22px on heroes. Depth comes
from hairlines and a single soft `card` shadow. `pop` is reserved for floating
layers.

## Signature
The **signal delta** (`DeltaFlow.jsx`): one gold source routing to each
network. Channel thickness is that network's real traffic share, and gold
pulses (more on busier routes) travel downstream. It appears in the dashboard
hero, the landing hero, the auth panel and the CTA. It is static under reduced
motion.

## Shell
The dark night sidebar has a workspace switcher, sentence-case groups, a gold
active marker and a credit meter. The top bar has breadcrumbs, a ⌘K command
palette, a "New message" button, notifications and the account menu.

## Voice
Plain and specific. "1,214,880 messages reached people today." Never
"supercharge / seamless / unlock".
