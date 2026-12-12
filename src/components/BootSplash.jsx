import { useEffect, useState } from "react";

// Whether to show the entry splash for a page reached by client-side navigation
// (e.g. landing/login opened from inside the app). On the first hard load the
// static splash in index.html already covers things (window.__BOOT_DONE is not
// yet set), so this returns false then and avoids a double splash.
export function useEntrySplash(holdMilliseconds = 700) {
  const [isSplashing, setIsSplashing] = useState(
    () => typeof window !== "undefined" && !!window.__BOOT_DONE
  );
  useEffect(() => {
    if (!isSplashing) return;
    const hideTimer = setTimeout(() => setIsSplashing(false), holdMilliseconds);
    return () => clearTimeout(hideTimer);
  }, [isSplashing, holdMilliseconds]);
  return isSplashing;
}

// Full-screen brand splash. Rendered on its own (the page is gated behind it),
// so no page content sits focusable underneath while it shows.
export default function BootSplash() {
  return (
    <div className="nb-splash" role="status" aria-label="Loading Nexbridge Connect">
      <svg width="64" height="64" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="12" fill="#0d6b5b" />
        <path className="arc" d="M14 24 C24 24 26 13 36 13" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.6" strokeLinecap="round" />
        <path className="arc arc2" d="M14 24 H36" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.6" strokeLinecap="round" />
        <path className="arc arc3" d="M14 24 C24 24 26 35 36 35" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="36" cy="13" r="2.4" fill="#fff" />
        <circle cx="36" cy="24" r="2.4" fill="#fff" />
        <circle cx="36" cy="35" r="2.4" fill="#fff" />
        <circle className="src" cx="14" cy="24" r="4.2" fill="#e9a52c" />
      </svg>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
        <div className="word">Nexbridge <span>Connect</span></div>
        <div className="bar"><i /></div>
      </div>
    </div>
  );
}
