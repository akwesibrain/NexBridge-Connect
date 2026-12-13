// Shared helpers for normalizing, grouping, and starring the live smmlockedin.com catalog (2,400+ services).

export function decodeHtml(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function isSlowCategory(category = "") {
  return /slow\s*\/\s*or\s*not\s*working|not\s*working/i.test(String(category));
}

export function isDigitalStoreItem(svc) {
  if (!svc) return false;
  if (isSlowCategory(svc.category)) return false;
  const cat = String(svc.category || "");
  if (svc.type === "Package") return true;
  return /premium apps|canva pro|rdp|adsense|monetiz|thumbnail|business logos|gifts\s*\[|subscription\s*\[\s*premium/i.test(cat);
}

export function digitalStoreGroup(svc) {
  const cat = decodeHtml(svc?.category || "");
  if (/premium apps/i.test(cat)) return "Premium Apps & AI";
  if (/canva/i.test(cat)) return "Canva Pro";
  if (/rdp|remote desktop/i.test(cat)) return "RDP & Cloud";
  if (/tiktok/i.test(cat)) return "TikTok Monetization";
  if (/youtube|adsense/i.test(cat)) return "YouTube & AdSense";
  if (/telegram/i.test(cat)) return "Telegram Gifts";
  if (/twitter|x\s*-/i.test(cat)) return "X Premium";
  if (/whatsapp/i.test(cat)) return "WhatsApp";
  if (/thumbnail|logo/i.test(cat)) return "Design & Logos";
  return "Other Digital";
}

/**
 * Parses noisy upstream SMM package titles into a clean storefront product:
 * - title: crisp readable headline
 * - specs: up to 3 concise badges extracted from [...] or | segments
 * - deliveryType: "whatsapp" | "email" | "link"
 * - brandKey: known brand key for ServiceLogo when matched
 */
export function parseStoreProduct(svc) {
  const rawName = decodeHtml(svc?.name || "");
  const rawCategory = decodeHtml(svc?.category || "");
  const group = digitalStoreGroup(svc);

  // Extract bracketed tags like [30 Days Guarantee], [100% Secured]
  const bracketMatches = [...rawName.matchAll(/\[([^\]]{2,36})\]/g)].map((m) => m[1].trim());
  // Extract parenthetical instructions like (Enter your whatsapp number...)
  const parenMatches = [...rawName.matchAll(/\(([^)]{4,120})\)/g)].map((m) => m[1].trim());

  // Clean headline: strip bracketed tags, parenthetical notes, leading decorative symbols
  let clean = rawName
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*enter[^)]*\)/gi, " ")
    .replace(/\s*\|\s*/g, " · ")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/\s+/g, " ")
    .trim();

  // Split very long pipe/dot descriptions into headline + extra specs
  const parts = clean.split(" · ").map((p) => p.trim()).filter(Boolean);
  const title = (parts[0] || rawName).replace(/[^\p{L}\p{N}\s\-+&/.,!?'":]+$/gu, "").trim();

  const candidateSpecs = [
    ...bracketMatches,
    ...parts.slice(1, 3),
  ]
    .map((s) => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%+]+$/gu, "").trim())
    .filter((s) => s.length >= 3 && s.length <= 30 && !/read description/i.test(s));

  const specs = [...new Set(candidateSpecs)].slice(0, 3);

  // Detect required delivery input from title + instructions
  const fullText = `${rawName} ${rawCategory}`;
  let deliveryType = "link";
  let deliveryLabel = "Account / Profile Link or Delivery Contact";
  let deliveryPlaceholder = "https://... or +23324XXXXXXX";
  if (/whatsapp|wa number/i.test(fullText)) {
    deliveryType = "whatsapp";
    deliveryLabel = "Your WhatsApp Number (for delivery)";
    deliveryPlaceholder = "+233 24 000 0000";
  } else if (/canva|email|gmail|invite|mail/i.test(fullText)) {
    deliveryType = "email";
    deliveryLabel = "Your Email Address (for invite / credentials)";
    deliveryPlaceholder = "you@gmail.com";
  } else if (/tiktok|youtube|telegram|twitter|x\s*-|instagram/i.test(fullText)) {
    deliveryType = "link";
    deliveryLabel = "Target Account / Channel URL or Username";
    deliveryPlaceholder = "https://tiktok.com/@username or @handle";
  }

  // Match known brand for ServiceLogo & card background watermark
  let brandKey = null;
  if (/prime video/i.test(fullText)) brandKey = "pv";
  else if (/amazon/i.test(fullText)) brandKey = "am";
  else if (/canva/i.test(fullText)) brandKey = "cv";
  else if (/rdp|remote desktop/i.test(fullText)) brandKey = "rdp";
  else if (/netflix/i.test(fullText)) brandKey = "nf";
  else if (/spotify/i.test(fullText)) brandKey = "sp";
  else if (/chatgpt|openai|gpt|muse ai|claude|gemini|\bai\b/i.test(fullText)) brandKey = "oi";
  else if (/tiktok/i.test(fullText)) brandKey = "tt";
  else if (/youtube|adsense/i.test(fullText)) brandKey = "yt";
  else if (/telegram/i.test(fullText)) brandKey = "tg";
  else if (/whatsapp/i.test(fullText)) brandKey = "wa";
  else if (/twitter|x\s*-|x premium/i.test(fullText)) brandKey = "tw";
  else if (/instagram/i.test(fullText)) brandKey = "ig";
  else if (/discord/i.test(fullText)) brandKey = "ds";
  else if (/google/i.test(fullText)) brandKey = "go";

  return {
    title: title || rawName,
    rawName,
    cleanCategory: rawCategory,
    storeGroup: group,
    specs,
    instructions: parenMatches.join(" · "),
    deliveryType,
    deliveryLabel,
    deliveryPlaceholder,
    brandKey,
  };
}

export const PLATFORM_FILTERS = [
  { id: "all", label: "All", code: null },
  { id: "tiktok", label: "TikTok", code: "tt", match: /tiktok/i },
  { id: "instagram", label: "Instagram", code: "ig", match: /instagram/i },
  { id: "youtube", label: "YouTube", code: "yt", match: /youtube|adsense/i },
  { id: "facebook", label: "Facebook", code: "fb", match: /facebook/i },
  { id: "telegram", label: "Telegram", code: "tg", match: /telegram/i },
  { id: "twitter", label: "X / Twitter", code: "tw", match: /twitter|\bx\s*-/i },
  { id: "whatsapp", label: "WhatsApp", code: "wa", match: /whatsapp/i },
  { id: "spotify", label: "Spotify", code: "sp", match: /spotify/i },
  { id: "website", label: "Website & Traffic", code: null, match: /website|traffic|seo/i },
  { id: "linkedin", label: "LinkedIn", code: "ln", match: /linkedin/i },
  { id: "streaming", label: "Twitch & Kick", code: null, match: /twitch|kick\.com|snapchat|threads/i },
];

export function matchesPlatform(svc, platformId) {
  if (!platformId || platformId === "all") return true;
  const pf = PLATFORM_FILTERS.find((p) => p.id === platformId);
  if (!pf?.match) return true;
  return pf.match.test(`${svc.category || ""} ${svc.name || ""}`);
}

export const EXTRA_FIELD_META = {
  comments: { label: "Comments (one per line)", kind: "textarea", placeholder: "Great post!\nLove this 🔥", countsQty: true },
  usernames: { label: "Usernames (one per line)", kind: "textarea", placeholder: "@user1\n@user2", countsQty: false },
  username: { label: "Target username", kind: "input", placeholder: "@username" },
  hashtag: { label: "Hashtag", kind: "input", placeholder: "#ghana" },
  hashtags: { label: "Hashtags (one per line)", kind: "textarea", placeholder: "#ghana\n#accra" },
  answer_number: { label: "Poll answer number", kind: "input", placeholder: "1" },
  groups: { label: "Group links (one per line)", kind: "textarea", placeholder: "https://t.me/group1" },
  media: { label: "Media URL", kind: "input", placeholder: "https://instagram.com/p/..." },
};

// User-scoped Favorites in localStorage
const favKey = (uid, kind) => `nxb.${uid || "anon"}.fav.${kind}.v1`;

export function loadFavorites(uid, kind) {
  try {
    const raw = JSON.parse(localStorage.getItem(favKey(uid, kind)) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveFavorites(uid, kind, list) {
  try {
    localStorage.setItem(favKey(uid, kind), JSON.stringify(list));
  } catch {
    /* ignore */
  }
}
