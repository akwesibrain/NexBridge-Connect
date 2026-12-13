// Personal Account engagement engine: Loyalty Tiers, Live Milestones & Referral helpers.
import { loadFavorites } from "./catalogHelpers";

export const LOYALTY_TIERS = [
  {
    id: "starter",
    name: "Starter",
    minSpend: 0,
    tone: "navy",
    perks: ["Instant GHS wallet checkout", "Auto-refund on failed OTPs", "Access to 2,400+ live services"],
  },
  {
    id: "bronze",
    name: "Bronze",
    minSpend: 50,
    tone: "amber",
    perks: ["Priority auto-retry on SMS numbers", "1-click Buy Again shortcuts", "Saved favorites sync"],
  },
  {
    id: "silver",
    name: "Silver",
    minSpend: 250,
    tone: "blue",
    perks: ["Early access to Digital Store drops", "Higher v2 API rate limits", "Priority order status refresh"],
  },
  {
    id: "gold",
    name: "Gold",
    minSpend: 1000,
    tone: "amber",
    perks: ["VIP WhatsApp support lane", "Bulk SMM refill priority", "Dedicated account review"],
  },
  {
    id: "vip",
    name: "VIP Volta",
    minSpend: 3000,
    tone: "green",
    perks: ["Custom reseller pricing review", "Highest API concurrency", "White-glove onboarding"],
  },
];

export function computeLifetimeSpend({ smmOrders = [], smsOrders = [], emailOrders = [], outboundSms = [] }) {
  const voidSet = new Set(["refunded", "cancelled", "failed", "Canceled"]);
  const sumReseller = (rows) =>
    rows.reduce((acc, o) => {
      if (voidSet.has(o.status)) return acc;
      return acc + Math.max(0, Number(o.sell ?? o.cost ?? 0) - Number(o.refunded_amount ?? 0));
    }, 0);
  const sumSms = outboundSms.reduce((acc, m) => acc + Number(m.cost ?? 0), 0);
  return Math.round((sumReseller(smmOrders) + sumReseller(smsOrders) + sumReseller(emailOrders) + sumSms) * 100) / 100;
}

export function computeLoyaltyTier(totalSpendGhs = 0) {
  const spend = Math.max(0, Number(totalSpendGhs) || 0);
  let idx = 0;
  for (let i = 0; i < LOYALTY_TIERS.length; i++) {
    if (spend >= LOYALTY_TIERS[i].minSpend) idx = i;
  }
  const current = LOYALTY_TIERS[idx];
  const next = LOYALTY_TIERS[idx + 1] || null;
  const remaining = next ? Math.max(0, Math.round((next.minSpend - spend) * 100) / 100) : 0;
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((spend - current.minSpend) / (next.minSpend - current.minSpend)) * 100)))
    : 100;

  return { current, next, spend, remaining, progressPct, tierIndex: idx };
}

export function computeMilestones({
  userId,
  cash = 0,
  ledger = [],
  smmOrders = [],
  smsOrders = [],
  emailOrders = [],
  outboundSms = [],
  apiKeyCount = 0,
}) {
  const hasTopUp = Number(cash) > 0 || ledger.some((e) => e.type === "credit" || e.type === "topup");
  const hasVerification = smsOrders.length > 0 || emailOrders.length > 0;
  const hasGrowthOrStore = smmOrders.length > 0;
  const hasOutboundSms = outboundSms.length > 0;
  const hasFavOrKey =
    apiKeyCount > 0 ||
    loadFavorites(userId, "sms").length > 0 ||
    loadFavorites(userId, "smm").length > 0 ||
    loadFavorites(userId, "store").length > 0;

  const items = [
    {
      id: "fund-wallet",
      title: "Fund your GHS wallet",
      desc: "Add GHS balance to unlock instant SMS numbers, digital apps, and social growth.",
      done: hasTopUp,
      cta: "Top up wallet",
      to: "/app/wallet",
    },
    {
      id: "first-verify",
      title: "Grab your first SMS number or email code",
      desc: "Verify WhatsApp, Telegram, Discord, or 180+ apps with instant auto-refund protection.",
      done: hasVerification,
      cta: "Get SMS number",
      to: "/app/verify/sms",
    },
    {
      id: "first-store-or-smm",
      title: "Place a Digital Store or SMM order",
      desc: "Order Canva Pro, Prime Video, AI tools, or TikTok/Instagram growth.",
      done: hasGrowthOrStore,
      cta: "Open Digital Store",
      to: "/app/store",
    },
    {
      id: "first-sms",
      title: "Send your first live TxtConnect SMS",
      desc: "Send a fast branded SMS directly to any Ghana or international number.",
      done: hasOutboundSms,
      cta: "Send Quick SMS",
      to: "/app/quick-sms",
    },
    {
      id: "save-favorite",
      title: "Star a favorite or create an API key",
      desc: "Pin your most-used apps for 1-click reorders or automate via the v2 API.",
      done: hasFavOrKey,
      cta: "Explore store",
      to: "/app/store",
    },
  ];

  const completed = items.filter((m) => m.done).length;
  return {
    items,
    completed,
    total: items.length,
    pct: Math.round((completed / items.length) * 100),
  };
}

export function referralCodeForUser(userId = "") {
  const clean = String(userId || "NEXBRIDGE").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = (clean.slice(0, 6) || "VOLTA1").padEnd(6, "X");
  return `NXB-${suffix}`;
}

export function buildReferralUrl(code) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://nexbridge.tech";
  return `${origin}/register?ref=${encodeURIComponent(code)}`;
}

export function buildWhatsAppShareUrl(referralUrl, code) {
  const text = `Join me on NexBridge Connect for instant foreign SMS numbers, disposable email codes, Canva Pro & Prime Video subscriptions, social growth, and fast Ghana SMS — all in GHS! Sign up with my invite code ${code}: ${referralUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
