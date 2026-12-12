// SMS relay — a looping story for the auth panel. A business types a message
// on the left phone, it travels through the Nexbridge hub to a network, and
// lands on the customer's phone on the right. Each loop uses a new message.
// With prefers-reduced-motion the delivered state is shown, without motion.
import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck } from "lucide-react";
import { BrandMark } from "../brand/Logo";

const RELAY_MESSAGES = [
  { sender: "HORIZON", network: "MTN", recipient: "+233 24 ••• 5678", text: "Your verification code is 482913. It expires in 5 minutes.", deliverySeconds: "1.4" },
  { sender: "GOMART", network: "Telecel", recipient: "+233 20 ••• 1190", text: "Order #8841 is on its way. Track it at gomart.gh/t/8841", deliverySeconds: "1.9" },
  { sender: "UNIBANK", network: "AirtelTigo", recipient: "+233 27 ••• 4402", text: "GHS 250.00 received from Ama Owusu. Ref TXN-90218.", deliverySeconds: "2.1" },
];

// Phase timings in milliseconds.
const TYPING_CHARACTER_DELAY = 34;
const TRAVEL_DURATION = 1300;
const DELIVERED_HOLD_DURATION = 2600;

// Coordinates share the 540 × 360 viewBox, so the HTML phones and the SVG route line up.
const SENDER_ROUTE = "M150,214 C204,214 214,180 270,180";
const RECIPIENT_ROUTE = "M270,180 C326,180 336,146 390,146";

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event) => setPrefersReducedMotion(event.matches);
    motionQuery.addEventListener("change", handleChange);
    return () => motionQuery.removeEventListener("change", handleChange);
  }, []);
  return prefersReducedMotion;
}

function TravellingPacket({ routePath, startDelay }) {
  const motionRef = useRef(null);
  const [isLaunched, setIsLaunched] = useState(false);
  // animateMotion on a freshly mounted element would follow document time, so start it explicitly.
  useEffect(() => {
    const startTimer = setTimeout(() => {
      setIsLaunched(true);
      motionRef.current?.beginElement();
    }, startDelay);
    return () => clearTimeout(startTimer);
  }, [startDelay]);
  return (
    <g opacity={isLaunched ? 1 : 0}>
      <circle r="9" fill="#e9a52c" opacity="0.22" />
      <circle r="4.5" fill="#f3c46b" />
      <animateMotion ref={motionRef} dur={`${TRAVEL_DURATION / 2}ms`} begin="indefinite" fill="freeze" path={routePath} />
    </g>
  );
}

function PhoneFrame({ className, children }) {
  return (
    <div className={`absolute flex flex-col overflow-hidden rounded-[22px] border-[3px] border-white/15 bg-[#0b2a25] shadow-[0_24px_60px_-20px_rgba(0,0,0,.6)] ${className}`}>
      <div className="mx-auto mt-1.5 h-1 w-8 shrink-0 rounded-full bg-white/15" />
      {children}
    </div>
  );
}

export default function SmsRelay({ className = "" }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [messageIndex, setMessageIndex] = useState(0);
  const [relayPhase, setRelayPhase] = useState(prefersReducedMotion ? "delivered" : "typing");
  const [typedCharacterCount, setTypedCharacterCount] = useState(0);
  const activeMessage = RELAY_MESSAGES[messageIndex];

  useEffect(() => {
    if (prefersReducedMotion) {
      setRelayPhase("delivered");
      setTypedCharacterCount(activeMessage.text.length);
      return undefined;
    }
    if (relayPhase === "typing") {
      if (typedCharacterCount < activeMessage.text.length) {
        const typingTimer = setTimeout(() => setTypedCharacterCount((count) => count + 1), TYPING_CHARACTER_DELAY);
        return () => clearTimeout(typingTimer);
      }
      const sendTimer = setTimeout(() => setRelayPhase("travelling"), 380);
      return () => clearTimeout(sendTimer);
    }
    if (relayPhase === "travelling") {
      const arrivalTimer = setTimeout(() => setRelayPhase("delivered"), TRAVEL_DURATION);
      return () => clearTimeout(arrivalTimer);
    }
    const nextMessageTimer = setTimeout(() => {
      setMessageIndex((index) => (index + 1) % RELAY_MESSAGES.length);
      setTypedCharacterCount(0);
      setRelayPhase("typing");
    }, DELIVERED_HOLD_DURATION);
    return () => clearTimeout(nextMessageTimer);
  }, [prefersReducedMotion, relayPhase, typedCharacterCount, activeMessage.text.length]);

  const isTyping = relayPhase === "typing";
  const isDelivered = relayPhase === "delivered";
  const hasLeftSender = !isTyping;
  const relaySteps = [
    { label: "Sent", isDone: hasLeftSender },
    { label: `Routed via ${activeMessage.network}`, isDone: hasLeftSender },
    { label: `Delivered in ${activeMessage.deliverySeconds}s`, isDone: isDelivered },
  ];

  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div className="relative aspect-[540/360] w-full">
        <svg viewBox="0 0 540 360" className="absolute inset-0 h-full w-full" fill="none" aria-hidden="true">
          <path d={SENDER_ROUTE} stroke="rgba(255,255,255,.14)" strokeWidth="1.5" strokeDasharray="3 5" />
          <path d={RECIPIENT_ROUTE} stroke="rgba(255,255,255,.14)" strokeWidth="1.5" strokeDasharray="3 5" />
          <path d={SENDER_ROUTE} stroke="#e9a52c" strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="1"
            strokeDashoffset={hasLeftSender ? 0 : 1} style={{ transition: prefersReducedMotion ? "none" : `stroke-dashoffset ${TRAVEL_DURATION / 2}ms ease-in` }} />
          <path d={RECIPIENT_ROUTE} stroke="#e9a52c" strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="1"
            strokeDashoffset={hasLeftSender ? 0 : 1} style={{ transition: prefersReducedMotion ? "none" : `stroke-dashoffset ${TRAVEL_DURATION / 2}ms ease-out ${TRAVEL_DURATION / 2}ms` }} />
          {relayPhase === "travelling" && (
            <g key={`packet-${messageIndex}`}>
              <TravellingPacket routePath={SENDER_ROUTE} startDelay={0} />
              <TravellingPacket routePath={RECIPIENT_ROUTE} startDelay={TRAVEL_DURATION / 2} />
            </g>
          )}
        </svg>

        {/* Nexbridge hub */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <span className="relative mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-gold-400/40 bg-night shadow-[0_0_40px_-6px_rgba(233,165,44,.55)]">
            {!prefersReducedMotion && relayPhase === "travelling" && <span className="nb-ping absolute inset-0 rounded-2xl border border-gold-400/60" />}
            <BrandMark size={28} className="text-brand-600" />
          </span>
          <span className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/60">
            {activeMessage.network}
          </span>
        </div>

        {/* Sending phone: the business composing */}
        <PhoneFrame className="left-0 top-[6%] h-[88%] w-[27.8%]">
          <div className="border-b border-white/10 px-2.5 pb-1.5 pt-2">
            <p className="text-[9px] text-white/45">To</p>
            <p className="truncate font-mono text-[10px] text-white/80">{activeMessage.recipient}</p>
          </div>
          <div className="flex flex-1 flex-col justify-end gap-1.5 p-2">
            <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-md bg-brand-600 px-2.5 py-1.5 text-[10px] leading-snug text-white">
              {activeMessage.text.slice(0, typedCharacterCount)}
              {isTyping && !prefersReducedMotion && <span className="ml-px inline-block h-2.5 w-px animate-pulse bg-white align-middle" />}
            </div>
            <p className="flex items-center justify-end gap-1 text-[9px] text-white/50">
              {isTyping ? "Typing…" : isDelivered
                ? <><CheckCheck size={11} className="text-gold-300" /> Delivered</>
                : <><Check size={11} /> Sent</>}
            </p>
          </div>
          <div className="mx-2 mb-2 flex items-center justify-between rounded-full border border-white/10 bg-white/5 py-1 pl-2.5 pr-1">
            <span className="font-mono text-[9px] text-white/50">{activeMessage.sender}</span>
            <span className={`h-4 w-4 rounded-full transition-colors ${isTyping ? "bg-white/15" : "bg-gold-400"}`} />
          </div>
        </PhoneFrame>

        {/* Receiving phone: the customer's lock screen */}
        <PhoneFrame className="right-0 top-[6%] h-[88%] w-[27.8%]">
          <div className="px-2.5 pt-3 text-center text-white">
            <p className="font-display text-[22px] font-semibold leading-none tracking-display">9:41</p>
            <p className="mt-1 text-[9px] text-white/45">Saturday 12 December</p>
          </div>
          <div className="flex-1 p-2">
            {isDelivered && (
              <div key={`notice-${messageIndex}`} className="nb-pop-in rounded-xl bg-white/95 p-2 text-navy-900 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-semibold">{activeMessage.sender}</span>
                  <span className="text-[8.5px] text-navy-400">now</span>
                </div>
                <p className="mt-1 text-[9.5px] leading-snug text-navy-700">{activeMessage.text}</p>
              </div>
            )}
          </div>
        </PhoneFrame>
      </div>

      <ol aria-label="Message status" className="mt-6 grid grid-cols-3 gap-3">
        {relaySteps.map((relayStep) => (
          <li key={relayStep.label} className="min-w-0">
            <div className="h-0.5 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full bg-gold-400 transition-[width] duration-500 ${relayStep.isDone ? "w-full" : "w-0"}`} />
            </div>
            <p className={`mt-2 truncate text-[12.5px] transition-colors ${relayStep.isDone ? "text-white" : "text-white/40"}`}>{relayStep.label}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
