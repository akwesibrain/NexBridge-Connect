// ─────────────────────────────────────────────────────────────
// Nexbridge Connect — reseller mock catalog (smmlockedin.com API v2, GHS).
// Upstream (provider) prices only — markup is applied in src/services/provider.js.
// Frontend demo data. No network.
// ─────────────────────────────────────────────────────────────

let seed = 20261120;
const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const int = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

export const CURRENCY = "GHS";

// Extra fields required by each SMM service `type` (besides `service`).
// Used by the New order form and by provider.smm.add validation.
export const TYPE_FIELDS = {
  "Default": ["link", "quantity"],
  "Package": ["link"],
  "Custom Comments": ["link", "comments"],
  "Custom Comments Package": ["link", "comments"],
  "Mentions": ["link", "quantity", "usernames"],
  "Mentions with Hashtags": ["link", "quantity", "usernames", "hashtags"],
  "Mentions Custom List": ["link", "usernames"],
  "Mentions Hashtag": ["link", "quantity", "hashtag"],
  "Mentions User Followers": ["link", "quantity", "username"],
  "Mentions Media Likers": ["link", "quantity", "media"],
  "Comment Likes": ["link", "quantity", "username"],
  "Poll": ["link", "quantity", "answer_number"],
  "Invites from Groups": ["link", "quantity", "groups"],
  "Subscriptions": ["username", "min", "max", "posts", "delay", "expiry"],
};

// sms_services-like upstream catalog: `rate` is GHS per 1000 (string, as upstream returns).
const S = (service, category, name, type, rate, min, max, refill, cancel, dripfeed = false) => ({
  service, name, type, category, rate: rate.toFixed(2), min: String(min), max: String(max), refill, cancel, dripfeed,
});

export const SMM_SERVICES = [
  S(101, "Instagram", "Instagram Followers — Real Mixed [30d refill]", "Default", 18.5, 50, 50000, true, true, true),
  S(102, "Instagram", "Instagram Followers — HQ Ghana/Africa", "Default", 42.0, 100, 10000, true, false),
  S(103, "Instagram", "Instagram Likes — Instant", "Default", 4.2, 20, 100000, false, true, true),
  S(104, "Instagram", "Instagram Reel Views", "Default", 0.9, 100, 5000000, false, false, true),
  S(105, "Instagram", "Instagram Custom Comments", "Custom Comments", 95.0, 5, 1000, false, false),
  S(106, "Instagram", "Instagram Mentions — Custom List", "Mentions Custom List", 60.0, 10, 5000, false, false),
  S(107, "Instagram", "Instagram Comment Likes", "Comment Likes", 35.0, 20, 10000, false, true),
  S(108, "Instagram", "Instagram Story Poll Votes", "Poll", 28.0, 50, 20000, false, false),
  S(109, "Instagram", "Instagram Mentions — Hashtag", "Mentions Hashtag", 55.0, 100, 10000, false, false),
  S(201, "TikTok", "TikTok Followers — Real [refill 30d]", "Default", 38.0, 100, 50000, true, true),
  S(202, "TikTok", "TikTok Likes — Fast", "Default", 6.5, 50, 100000, false, true, true),
  S(203, "TikTok", "TikTok Views — Instant", "Default", 0.45, 500, 10000000, false, false, true),
  S(204, "TikTok", "TikTok Custom Comments", "Custom Comments", 120.0, 5, 500, false, false),
  S(205, "TikTok", "TikTok Shares", "Default", 9.0, 100, 1000000, false, true),
  S(301, "YouTube", "YouTube Views — Retention 60%+", "Default", 22.0, 500, 1000000, true, true, true),
  S(302, "YouTube", "YouTube Subscribers [lifetime refill]", "Default", 260.0, 50, 20000, true, false),
  S(303, "YouTube", "YouTube Likes", "Default", 30.0, 50, 50000, true, true),
  S(304, "YouTube", "YouTube Custom Comments", "Custom Comments", 180.0, 5, 1000, false, false),
  S(401, "Facebook", "Facebook Page Likes + Followers", "Default", 48.0, 100, 50000, true, true),
  S(402, "Facebook", "Facebook Post Reactions", "Default", 14.0, 50, 20000, false, true),
  S(403, "Facebook", "Facebook Group Members — Invites from Groups", "Invites from Groups", 70.0, 100, 10000, false, false),
  S(404, "Facebook", "Facebook Video Views", "Default", 3.5, 500, 1000000, false, false, true),
  S(501, "X (Twitter)", "X Followers — Mixed", "Default", 85.0, 100, 20000, true, true),
  S(502, "X (Twitter)", "X Likes", "Default", 24.0, 50, 20000, false, true),
  S(503, "X (Twitter)", "X Poll Votes", "Poll", 40.0, 100, 50000, false, false),
  S(504, "X (Twitter)", "X Mentions — User Followers", "Mentions User Followers", 65.0, 100, 10000, false, false),
  S(601, "Telegram", "Telegram Channel Members", "Default", 26.0, 100, 100000, true, true),
  S(602, "Telegram", "Telegram Post Views — Last 5 posts", "Package", 12.0, 1, 1, false, false),
  S(603, "Telegram", "Telegram Post Reactions", "Default", 8.0, 50, 50000, false, true),
  S(701, "Spotify", "Spotify Plays — Premium", "Default", 16.0, 1000, 1000000, true, true, true),
  S(702, "Spotify", "Spotify Followers", "Default", 20.0, 100, 100000, true, false),
  S(703, "Spotify", "Spotify Monthly Listeners", "Default", 55.0, 500, 200000, false, false),
];

export const SMM_CATEGORIES = [...new Set(SMM_SERVICES.map((s) => s.category))];

// ── SMS (one-time foreign numbers) ─────────────────────────────
export const SMS_SERVICES = [
  { service: "tg", name: "Telegram" },
  { service: "wa", name: "WhatsApp" },
  { service: "go", name: "Google / Gmail / YouTube" },
  { service: "fb", name: "Facebook" },
  { service: "ig", name: "Instagram" },
  { service: "tt", name: "TikTok" },
  { service: "tw", name: "X (Twitter)" },
  { service: "ds", name: "Discord" },
  { service: "oa", name: "OpenAI / ChatGPT" },
  { service: "mm", name: "Microsoft / Outlook" },
  { service: "am", name: "Amazon" },
  { service: "ub", name: "Uber" },
  { service: "sn", name: "Snapchat" },
  { service: "pp", name: "PayPal" },
  { service: "tn", name: "Tinder" },
  { service: "ot", name: "Any other service" },
];

export const SMS_COUNTRIES = [
  { country: "us", name: "United States", dial: "+1", len: 10, base: 9.5 },
  { country: "gb", name: "United Kingdom", dial: "+44", len: 10, base: 11.0 },
  { country: "ca", name: "Canada", dial: "+1", len: 10, base: 8.0 },
  { country: "de", name: "Germany", dial: "+49", len: 11, base: 12.5 },
  { country: "fr", name: "France", dial: "+33", len: 9, base: 10.5 },
  { country: "nl", name: "Netherlands", dial: "+31", len: 9, base: 9.0 },
  { country: "ng", name: "Nigeria", dial: "+234", len: 10, base: 4.5 },
  { country: "gh", name: "Ghana", dial: "+233", len: 9, base: 5.5 },
  { country: "ke", name: "Kenya", dial: "+254", len: 9, base: 4.0 },
  { country: "za", name: "South Africa", dial: "+27", len: 9, base: 6.0 },
  { country: "in", name: "India", dial: "+91", len: 10, base: 2.8 },
  { country: "id", name: "Indonesia", dial: "+62", len: 10, base: 2.2 },
  { country: "ph", name: "Philippines", dial: "+63", len: 10, base: 3.0 },
  { country: "br", name: "Brazil", dial: "+55", len: 11, base: 5.0 },
  { country: "pl", name: "Poland", dial: "+48", len: 9, base: 7.0 },
];

const SVC_FACTOR = { tg: 1.3, wa: 1.6, go: 1.1, fb: 0.8, ig: 0.9, tt: 0.85, tw: 1.0, ds: 0.7, oa: 1.8, mm: 0.75, am: 0.9, ub: 0.8, sn: 0.7, pp: 1.4, tn: 1.2, ot: 0.6 };

// Per service → country offers (deterministic). Shape matches sms_countries.
export const SMS_OFFERS = Object.fromEntries(SMS_SERVICES.map((s) => {
  const rows = SMS_COUNTRIES.map((c) => {
    const price = c.base * (SVC_FACTOR[s.service] || 1) * (0.85 + rnd() * 0.3);
    const success_rate = int(62, 98);
    const avg_seconds = int(12, 140);
    const count = rnd() < 0.08 ? 0 : int(15, 4800);
    const score = Math.round((success_rate * 0.7 + Math.max(0, 100 - avg_seconds / 1.5) * 0.3) * (count ? 1 : 0.5)) / 10;
    return { country: c.country, name: c.name, price: price.toFixed(2), count, score, success_rate, avg_seconds, best: false };
  }).sort((a, b) => b.score - a.score);
  rows.slice(0, 2).forEach((r) => { if (r.count) r.best = true; });
  return [s.service, rows];
}));

// ── Email (disposable inboxes) ─────────────────────────────────
export const EMAIL_SITE_SUGGESTIONS = [
  "discord.com", "instagram.com", "twitter.com", "facebook.com", "tiktok.com",
  "openai.com", "amazon.com", "netflix.com", "spotify.com", "steam.com",
];

const EMAIL_DOMAIN_POOL = [
  { domain: "gmx.com", base: 1.8 }, { domain: "mail.com", base: 1.5 }, { domain: "outlook.com", base: 3.2 },
  { domain: "hotmail.com", base: 3.0 }, { domain: "yahoo.com", base: 3.6 }, { domain: "rambler.ru", base: 0.9 },
  { domain: "proton.me", base: 4.2 }, { domain: "zoho.com", base: 2.4 }, { domain: "icloud.com", base: 4.8 },
];

/** email_domains shape for a given site: [{ domain, price, count }] */
export function emailDomainsFor(site = "") {
  const key = String(site).toLowerCase().trim();
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return EMAIL_DOMAIN_POOL.map((d, i) => {
    const v = ((h + i * 37) % 100) / 100;
    return { domain: d.domain, price: (d.base * (0.9 + v * 0.3)).toFixed(2), count: v < 0.07 ? 0 : Math.round(40 + v * 2600) };
  });
}

// ── Seeded order history (final states; cost = upstream, sell = customer charge) ──
const MK = 1.25;
const LINKS = {
  Instagram: "https://instagram.com/horizonretail.gh", TikTok: "https://tiktok.com/@horizonretail",
  YouTube: "https://youtube.com/watch?v=hR7xQ2", Facebook: "https://facebook.com/horizonretailgh",
  "X (Twitter)": "https://x.com/horizon_gh", Telegram: "https://t.me/horizondeals", Spotify: "https://open.spotify.com/artist/3hRz",
};

export const SEED_SMM_ORDERS = Array.from({ length: 14 }, (_, i) => {
  const svc = pick(SMM_SERVICES.filter((s) => s.type === "Default"));
  const quantity = Math.max(Number(svc.min), Math.round(int(1, 20) * 250 / 50) * 50);
  const status = pick(["Completed", "Completed", "Completed", "Completed", "Partial", "Canceled", "In progress"]);
  const cost = (Number(svc.rate) * quantity) / 1000;
  const remains = status === "Completed" ? 0 : status === "Partial" ? int(10, Math.floor(quantity / 3)) : status === "Canceled" ? quantity : int(1, quantity);
  return {
    order: 23400 + i * 7, service: svc.service, name: svc.name, category: svc.category, type: svc.type,
    link: LINKS[svc.category], quantity, cost: +cost.toFixed(5), sell: +(cost * MK).toFixed(2),
    status, start_count: int(120, 48000), remains, created_at: minsAgo(int(60, 60 * 24 * 20)), seeded: true,
  };
}).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

export const SEED_REFILLS = SEED_SMM_ORDERS
  .filter((o) => o.status === "Completed" && SMM_SERVICES.find((s) => s.service === o.service)?.refill)
  .slice(0, 4)
  .map((o, i) => ({ refill: 900 + i, order: o.order, status: pick(["Completed", "Completed", "Rejected", "In progress"]), created_at: minsAgo(int(30, 60 * 24 * 5)), seeded: true }));

const fakeNumber = (c) => c.dial + Array.from({ length: c.len }, (_, k) => (k === 0 ? int(2, 9) : int(0, 9))).join("");

export const SEED_SMS_ORDERS = Array.from({ length: 9 }, (_, i) => {
  const s = pick(SMS_SERVICES.slice(0, 10));
  const offer = pick(SMS_OFFERS[s.service].filter((o) => o.count));
  const c = SMS_COUNTRIES.find((x) => x.country === offer.country);
  const status = pick(["received", "received", "received", "refunded", "cancelled"]);
  const created = minsAgo(int(30, 60 * 24 * 12));
  return {
    id: 71000 + i * 3, service: s.service, service_name: s.name, country: c.country, country_name: c.name,
    number: fakeNumber(c), cost: +offer.price, sell: +(offer.price * MK).toFixed(2), status,
    code: status === "received" ? String(int(100000, 999999)) : null,
    sms: status === "received" ? `Your ${s.name} code is ${int(100000, 999999)}` : null,
    retry_id: null, created_at: created, expires_at: new Date(new Date(created).getTime() + 20 * 60000).toISOString(), seeded: true,
  };
}).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

export const SEED_EMAIL_ORDERS = Array.from({ length: 6 }, (_, i) => {
  const site = pick(EMAIL_SITE_SUGGESTIONS);
  const d = pick(emailDomainsFor(site).filter((x) => x.count));
  const status = pick(["received", "received", "received", "refunded", "cancelled"]);
  const created = minsAgo(int(30, 60 * 24 * 12));
  const user = `${pick(["kofi", "ama", "nb", "hz", "user"])}${int(1000, 99999)}`;
  return {
    id: 52000 + i * 5, site, domain: d.domain, email: `${user}@${d.domain}`, cost: +d.price, sell: +(d.price * MK).toFixed(2), status,
    code: status === "received" ? String(int(100000, 999999)) : null,
    message: status === "received" ? `Your ${site} verification code` : null,
    created_at: created, expires_at: new Date(new Date(created).getTime() + 15 * 60000).toISOString(), seeded: true,
  };
}).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

export const UPSTREAM_BALANCE = 4820.55;
