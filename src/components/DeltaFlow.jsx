// Signal delta — the signature visual, drawn for night surfaces.
// One gold source routes to each mobile network. Channel thickness is that
// network's share of traffic, and gold pulses travel downstream and fade as
// they "arrive". Visible without JS; pulses hidden under prefers-reduced-motion.
import { NETWORK_SPLIT } from "../data/mock";

const SOURCE_X = 64;
const SOURCE_Y = 170;
const MOUTH_X = 372;
const MOUTH_Y_POSITIONS = [52, 132, 212, 292];

const channelPath = (mouthY) =>
  `M${SOURCE_X},${SOURCE_Y} C${SOURCE_X + 150},${SOURCE_Y} ${MOUTH_X - 150},${mouthY} ${MOUTH_X},${mouthY}`;

// Busier routes carry more pulses so the motion itself reflects volume.
const pulseCountForShare = (share) => (share >= 40 ? 3 : share >= 15 ? 2 : 1);

const DEFAULT_ROUTES = [
  { id: "smm", name: "SMM Growth", share: 42, subtitle: "Active route" },
  { id: "sms", name: "SMS Numbers", share: 28, subtitle: "Auto-retry" },
  { id: "email", name: "Email Codes", share: 18, subtitle: "Live inboxes" },
  { id: "gateway", name: "SMS Gateway", share: 12, subtitle: "Direct route" },
];

export default function DeltaFlow({ className, labels = true, idPrefix = "df" }) {
  const source = NETWORK_SPLIT.length ? NETWORK_SPLIT : DEFAULT_ROUTES;
  const channels = source.map((network, index) => ({
    ...network,
    mouthY: MOUTH_Y_POSITIONS[index],
    path: channelPath(MOUTH_Y_POSITIONS[index]),
    strokeWidth: 1.4 + network.share / 11,
    pathId: `${idPrefix}-${network.id}`,
  }));

  return (
    <svg className={className} viewBox={`0 0 ${labels ? 540 : 400} 340`} fill="none" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        {channels.map((channel) => <path key={channel.id} id={channel.pathId} d={channel.path} />)}
        <linearGradient id={`${idPrefix}-stream`} x1={SOURCE_X} x2={MOUTH_X} y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--nb-hero-signal, #e9a52c)" stopOpacity=".9" />
          <stop offset="1" stopColor="var(--nb-hero-signal, #e9a52c)" stopOpacity=".14" />
        </linearGradient>
        <radialGradient id={`${idPrefix}-halo`}>
          <stop offset="0" stopColor="var(--nb-hero-signal, #e9a52c)" stopOpacity=".45" />
          <stop offset="1" stopColor="var(--nb-hero-signal, #e9a52c)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* faint carrier rails */}
      {channels.map((channel) => (
        <use key={`rail-${channel.id}`} href={`#${channel.pathId}`} stroke="#ffffff" strokeOpacity="0.08"
          strokeWidth={channel.strokeWidth + 6} strokeLinecap="round" />
      ))}
      {/* traffic streams, drawn in once on load */}
      {channels.map((channel, index) => (
        <use key={`stream-${channel.id}`} href={`#${channel.pathId}`} stroke={`url(#${idPrefix}-stream)`}
          strokeWidth={channel.strokeWidth} strokeLinecap="round" className="nb-draw"
          style={{ strokeDasharray: 420, strokeDashoffset: 420, animation: `nb-draw 1.4s ${0.15 + index * 0.12}s cubic-bezier(.4,0,.2,1) forwards` }} />
      ))}

      {/* source */}
      <circle cx={SOURCE_X} cy={SOURCE_Y} r="34" fill={`url(#${idPrefix}-halo)`} />
      <circle cx={SOURCE_X} cy={SOURCE_Y} r="15" fill="none" stroke="var(--nb-hero-signal, #e9a52c)" strokeOpacity=".35" />
      <circle cx={SOURCE_X} cy={SOURCE_Y} r="7" fill="var(--nb-hero-signal, #e9a52c)" />

      {/* network mouths */}
      {channels.map((channel) => (
        <g key={`mouth-${channel.id}`}>
          <circle cx={MOUTH_X} cy={channel.mouthY} r="9" fill="#071d1a" stroke="#ffffff" strokeOpacity=".22" />
          <circle cx={MOUTH_X} cy={channel.mouthY} r="3.6" fill="#ffffff" />
          {labels && (
            <>
              <text x={MOUTH_X + 22} y={channel.mouthY - 2} fontFamily="Instrument Sans, sans-serif" fontSize="14" fontWeight="600" fill="#ffffff">
                {channel.name}
              </text>
              <text x={MOUTH_X + 22} y={channel.mouthY + 16} fontFamily="Geist Mono, monospace" fontSize="11.5" fill="#ffffff" fillOpacity=".55">
                {channel.subtitle || `${channel.share}% of traffic`}
              </text>
            </>
          )}
        </g>
      ))}

      {/* flowing pulses */}
      {channels.map((channel, channelIndex) =>
        Array.from({ length: pulseCountForShare(channel.share) }).map((_, pulseIndex) => {
          const durationSeconds = 2.4 + channelIndex * 0.3;
          const beginSeconds = channelIndex * 0.35 + (pulseIndex * durationSeconds) / pulseCountForShare(channel.share);
          return (
            <circle key={`pulse-${channel.id}-${pulseIndex}`} className="nb-pulse" r="3.2" fill="var(--nb-hero-pulse, #f5d488)" opacity="0">
              <animateMotion dur={`${durationSeconds}s`} begin={`${beginSeconds}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;1" keyTimes="0;1">
                <mpath href={`#${channel.pathId}`} />
              </animateMotion>
              <animate attributeName="opacity" dur={`${durationSeconds}s`} begin={`${beginSeconds}s`} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.12;0.82;1" />
            </circle>
          );
        })
      )}
    </svg>
  );
}
