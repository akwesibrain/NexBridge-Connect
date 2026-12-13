// Brand logos for popular SMS verification, Email, and SMM services.
// Renders crisp inline SVGs in each brand's official palette, with a clean
// monogram fallback for unlisted services.
import { cn } from "../lib/cn";

const BRANDS = {
  whatsapp: {
    bg: "#25D366",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-8.66 15l-1.34 4.9 5.02-1.32A10 10 0 1 0 12 2Zm5.46 14.12c-.23.65-1.35 1.24-1.88 1.31-.48.07-1.1.1-1.78-.12-.41-.13-.94-.31-1.62-.6-2.85-1.23-4.71-4.1-4.85-4.29-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37.26-.28.57-.35.76-.35h.55c.18 0 .42-.07.65.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.43.5-.14.14-.29.3-.12.58.17.28.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.28.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.28.38-.24.64-.14.26.1 1.66.78 1.95.92.28.14.47.21.54.33.07.12.07.69-.16 1.34Z"
      />
    ),
  },
  telegram: {
    bg: "#229ED9",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M20.66 4.61 3.4 11.27c-1.18.47-1.17 1.13-.21 1.42l4.43 1.38 10.25-6.47c.48-.3.93-.14.56.19l-8.3 7.49-.32 4.62c.46 0 .67-.21.92-.46l2.22-2.16 4.62 3.41c.85.47 1.46.23 1.67-.79l3.02-14.23c.31-1.25-.48-1.82-1.6-1.06Z"
      />
    ),
  },
  facebook: {
    bg: "#1877F2",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M14.5 21v-8.2h2.76l.41-3.2H14.5V7.56c0-.93.26-1.56 1.59-1.56h1.7V3.14A22.8 22.8 0 0 0 15.32 3c-2.44 0-4.12 1.49-4.12 4.23V9.6H8.43v3.2h2.77V21h3.3Z"
      />
    ),
  },
  tiktok: {
    bg: "#111111",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.59 2.59 0 0 1-2.6-2.59 2.59 2.59 0 0 1 3.4-2.46V9.71a5.68 5.68 0 0 0-.8-.06 5.68 5.68 0 0 0-5.68 5.68A5.68 5.68 0 0 0 9.86 21a5.68 5.68 0 0 0 5.68-5.68V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.28 4.28 0 0 1-3.24-1.48Z"
      />
    ),
  },
  instagram: {
    bg: "linear-gradient(135deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)",
    fg: "#ffffff",
    svg: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4.5" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="12" cy="12" r="3.6" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="16.8" cy="7.2" r="1.1" fill="currentColor" />
      </>
    ),
  },
  discord: {
    bg: "#5865F2",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M19.27 5.33A16.3 16.3 0 0 0 15.2 4c-.18.32-.38.75-.52 1.09a15.1 15.1 0 0 0-5.36 0C9.18 4.75 8.98 4.32 8.8 4a16.3 16.3 0 0 0-4.07 1.33C2.16 9.19 1.46 12.96 1.8 16.67a16.4 16.4 0 0 0 4.99 2.54c.4-.55.76-1.14 1.07-1.76-.59-.22-1.15-.5-1.69-.82.14-.1.28-.21.41-.32 3.25 1.52 6.78 1.52 9.99 0 .14.11.27.22.41.32-.54.32-1.1.6-1.69.82.31.62.67 1.21 1.07 1.76a16.4 16.4 0 0 0 4.99-2.54c.41-4.3-.7-8.04-2.08-11.34ZM8.68 14.4c-.98 0-1.78-.9-1.78-2.01 0-1.11.79-2.02 1.78-2.02s1.8.91 1.78 2.02c0 1.11-.79 2.01-1.78 2.01Zm6.64 0c-.98 0-1.78-.9-1.78-2.01 0-1.11.79-2.02 1.78-2.02s1.8.91 1.78 2.02c0 1.11-.79 2.01-1.78 2.01Z"
      />
    ),
  },
  x: {
    bg: "#111418",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M17.53 3h2.9l-6.33 7.24L21.55 21h-5.83l-4.57-5.97L5.92 21H3.01l6.77-7.74L2.64 3h5.98l4.13 5.46L17.53 3Zm-1.02 16.18h1.6L7.75 4.72H6.03l10.48 14.46Z"
      />
    ),
  },
  google: {
    bg: "#ffffff",
    fg: "#4285F4",
    ring: true,
    svg: (
      <>
        <path fill="#4285F4" d="M21.8 12.2c0-.7-.06-1.4-.18-2.06H12v3.9h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.48Z" />
        <path fill="#34A853" d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.28 13.74A6 6 0 0 1 5.96 12c0-.61.11-1.2.32-1.74V7.62H2.87a10 10 0 0 0 0 8.76l3.41-2.64Z" />
        <path fill="#EA4335" d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.62l3.41 2.64C7.09 7.85 9.34 6.05 12 6.05Z" />
      </>
    ),
  },
  openai: {
    bg: "#10A37F",
    fg: "#ffffff",
    svg: (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 4.5a3.7 3.7 0 0 1 3.55 2.67 3.7 3.7 0 0 1 2.4 5.56 3.7 3.7 0 0 1-1.77 5.44 3.7 3.7 0 0 1-4.18 1.33 3.7 3.7 0 0 1-4.18-1.33 3.7 3.7 0 0 1-1.77-5.44 3.7 3.7 0 0 1 2.4-5.56A3.7 3.7 0 0 1 12 4.5Zm0 4.2v6.6m-2.86-4.95 5.72 3.3m0-3.3-5.72 3.3"
      />
    ),
  },
  youtube: {
    bg: "#FF0000",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.28 5 12 5 12 5s-6.28 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.72 19 12 19 12 19s6.28 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15V9l5.2 3-5.2 3Z"
      />
    ),
  },
  snapchat: {
    bg: "#FFFC00",
    fg: "#111111",
    svg: (
      <path
        fill="currentColor"
        d="M12 3.5c-2.6 0-4.4 1.9-4.4 4.7 0 .6.07 1.3.12 1.8-.3.1-.6.1-.9 0-.4-.1-.8.1-.9.5-.1.4.2.9.8 1.1.4.1.7.3.8.5-.3.8-1.2 1.9-2.8 2.3-.4.1-.6.4-.5.8.1.5.8.7 1.9.9.1.2.2.7.3.9.1.3.4.4.8.3.5-.1 1-.2 1.6-.2.9 0 1.5.9 3.1.9s2.2-.9 3.1-.9c.6 0 1.1.1 1.6.2.4.1.7 0 .8-.3.1-.2.2-.7.3-.9 1.1-.2 1.8-.4 1.9-.9.1-.4-.1-.7-.5-.8-1.6-.4-2.5-1.5-2.8-2.3.1-.2.4-.4.8-.5.6-.2.9-.7.8-1.1-.1-.4-.5-.6-.9-.5-.3.1-.6.1-.9 0 .05-.5.12-1.2.12-1.8 0-2.8-1.8-4.7-4.4-4.7Z"
      />
    ),
  },
  spotify: {
    bg: "#1DB954",
    fg: "#ffffff",
    svg: (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        d="M6.5 9.5c3.5-1 7.8-.8 11 .8M7.5 13c2.9-.8 6.4-.6 9 .7M8.5 16.3c2.3-.6 5-.4 7 .6"
      />
    ),
  },
  uber: {
    bg: "#000000",
    fg: "#ffffff",
    svg: (
      <text x="12" y="15.5" textAnchor="middle" fill="currentColor" fontSize="9.5" fontWeight="700" fontFamily="Instrument Sans, sans-serif">
        Uber
      </text>
    ),
  },
  paypal: {
    bg: "#003087",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M8.7 19.5H6.2l2.1-13h5.1c2.5 0 4.1 1.2 3.7 3.6-.4 2.6-2.2 4-4.9 4h-2l-.9 5.4Zm2.2-7.8h1.5c1.3 0 2.1-.6 2.3-1.7.2-1-.4-1.5-1.6-1.5h-1.6l-.6 3.2Z"
      />
    ),
  },
  amazon: {
    bg: "#232F3E",
    fg: "#FF9900",
    svg: (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 14.5c4.2 3 9.8 3 14 0m-2.5-1.2 2.9.8-.8 2.8"
      />
    ),
  },
  microsoft: {
    bg: "#F3F4F6",
    fg: "#111111",
    ring: true,
    svg: (
      <>
        <rect x="4" y="4" width="7.2" height="7.2" fill="#F25022" />
        <rect x="12.8" y="4" width="7.2" height="7.2" fill="#7FBA00" />
        <rect x="4" y="12.8" width="7.2" height="7.2" fill="#00A4EF" />
        <rect x="12.8" y="12.8" width="7.2" height="7.2" fill="#FFB900" />
      </>
    ),
  },
  tinder: {
    bg: "#FE3C72",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M12.7 3.5c.3 2.5-1.4 4.1-2.5 4.8-.2-.7-.3-1.5-.1-2.3-2 1.3-3.6 3.7-3.6 6.4a5.5 5.5 0 0 0 11 0c0-3.5-2.1-6.9-4.8-8.9Z"
      />
    ),
  },
  netflix: {
    bg: "#E50914",
    fg: "#ffffff",
    svg: (
      <path
        fill="currentColor"
        d="M6.5 3h3.2l4.6 12.6V3h3.2v18h-3.1L9.7 8.4V21H6.5V3Z"
      />
    ),
  },
  canva: {
    bg: "linear-gradient(135deg, #00C4CC 0%, #5A32FA 100%)",
    accent: "#00C4CC",
    fg: "#ffffff",
    svg: (
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        d="M16.8 8.3A6.2 6.2 0 1 0 17 15.6"
      />
    ),
  },
  prime: {
    bg: "#00A8E1",
    fg: "#ffffff",
    svg: (
      <>
        <polygon fill="currentColor" points="9.5,6.5 17.5,11 9.5,15.5" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M5 17.2c4.2 2.4 9.8 2.4 14 0"
        />
      </>
    ),
  },
  rdp: {
    bg: "#0284C7",
    fg: "#ffffff",
    svg: (
      <>
        <rect x="3" y="4.5" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M8 20h8M12 16.5V20" />
      </>
    ),
  },
};

function resolveBrand(codeOrName = "") {
  const s = String(codeOrName).toLowerCase().trim();
  if (!s) return null;
  if (s === "wa" || s.includes("whatsapp")) return BRANDS.whatsapp;
  if (s === "tg" || s.includes("telegram")) return BRANDS.telegram;
  if (s === "fb" || s.includes("facebook") || s.includes("meta")) return BRANDS.facebook;
  if (s === "tt" || s.includes("tiktok")) return BRANDS.tiktok;
  if (s === "ig" || s.includes("instagram")) return BRANDS.instagram;
  if (s === "ds" || s.includes("discord")) return BRANDS.discord;
  if (s === "tw" || s === "x" || s.includes("twitter") || s.startsWith("x.com") || s.includes("x (") || s.includes("x premium")) return BRANDS.x;
  if (s === "go" || s.includes("google") || s.includes("gmail")) return BRANDS.google;
  if (s === "oa" || s === "oi" || s.includes("openai") || s.includes("chatgpt") || s.includes("muse ai")) return BRANDS.openai;
  if (s === "yt" || s.includes("youtube") || s.includes("adsense")) return BRANDS.youtube;
  if (s === "sc" || s.includes("snapchat")) return BRANDS.snapchat;
  if (s === "sp" || s.includes("spotify")) return BRANDS.spotify;
  if (s === "ub" || s.includes("uber")) return BRANDS.uber;
  if (s === "pp" || s.includes("paypal")) return BRANDS.paypal;
  if (s === "pv" || s.includes("prime video")) return BRANDS.prime;
  if (s === "am" || s.includes("amazon")) return BRANDS.amazon;
  if (s === "nf" || s.includes("netflix")) return BRANDS.netflix;
  if (s === "cv" || s.includes("canva")) return BRANDS.canva;
  if (s === "rdp" || s.includes("remote desktop")) return BRANDS.rdp;
  if (s === "ms" || s.includes("microsoft") || s.includes("outlook")) return BRANDS.microsoft;
  if (s === "tn" || s.includes("tinder")) return BRANDS.tinder;
  return null;
}

export function getBrandAccent(service, name) {
  const brand = resolveBrand(service) || resolveBrand(name);
  if (!brand) return null;
  if (brand.accent) return brand.accent;
  if (brand.bg && brand.bg.startsWith("#")) return brand.bg === "#ffffff" || brand.bg === "#F3F4F6" ? brand.fg : brand.bg;
  return "#dc2743";
}

/**
 * Full-bleed subtle brand logo watermark & tinted radial glow for card backgrounds.
 * Renders behind foreground card content (`pointer-events-none select-none`).
 */
export function ServiceLogoBackdrop({ service, name, fallbackIcon: FallbackIcon, accentColor = "#0d6b5b" }) {
  const brand = resolveBrand(service) || resolveBrand(name);
  const tint = getBrandAccent(service, name) || accentColor;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Subtle ambient brand glow */}
      <div
        className="absolute inset-0 opacity-[0.11] transition-opacity duration-300 group-hover:opacity-[0.18]"
        style={{
          background: `radial-gradient(circle at 88% 22%, ${tint} 0%, transparent 62%)`,
        }}
      />
      {/* Oversized angled brand logo watermark */}
      <div
        className="absolute -right-7 -top-4 -rotate-12 opacity-[0.085] transition-all duration-300 group-hover:scale-105 group-hover:opacity-[0.15]"
        style={{ color: tint }}
      >
        {brand ? (
          <svg width="176" height="176" viewBox="0 0 24 24">
            {brand.svg}
          </svg>
        ) : FallbackIcon ? (
          <FallbackIcon size={160} strokeWidth={1.35} />
        ) : null}
      </div>
    </div>
  );
}

export default function ServiceLogo({ service, name, size = "md", className }) {
  const brand = resolveBrand(service) || resolveBrand(name);
  const dims =
    size === "sm" ? "h-7 w-7 rounded-lg" : size === "lg" ? "h-11 w-11 rounded-xl" : "h-10 w-10 rounded-xl";
  const svgSize = size === "sm" ? 15 : size === "lg" ? 22 : 20;

  if (brand) {
    return (
      <span
        className={cn(
          "grid shrink-0 place-items-center shadow-sm",
          dims,
          brand.ring && "ring-1 ring-line",
          className
        )}
        style={{ background: brand.bg, color: brand.fg }}
        aria-hidden="true"
      >
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24">
          {brand.svg}
        </svg>
      </span>
    );
  }

  const label = String(name || service || "?").trim();
  const initials = label.slice(0, 2).toUpperCase();
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center bg-surface-sunken font-mono text-xs font-bold uppercase text-navy-700",
        dims,
        className
      )}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
