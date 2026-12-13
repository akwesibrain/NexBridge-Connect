import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./auth.jsx";

// Platform-wide switches an administrator controls. They are kept in
// localStorage so the customer app (in another tab, or after impersonating)
// sees the same state. This is a demo: there is no server behind it.
const STORAGE_KEY = "nexbridge_platform_controls";
const MAXIMUM_SESSION_AUDIT_EVENTS = 50;

const DEFAULT_CONTROLS = {
  sendingPause: null, // { since, reason, by }
  impersonation: null, // { customerId, customerName, since }
  announcement: null, // { id, title, message, severity, audience, publishedAt }
  sessionAuditEvents: [],
};

const PlatformControlsContext = createContext(null);
export const usePlatformControls = () => useContext(PlatformControlsContext);

function readStoredControls() {
  try {
    return { ...DEFAULT_CONTROLS, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return DEFAULT_CONTROLS;
  }
}

export function PlatformControlsProvider({ children }) {
  const { user } = useAuth();
  const [controls, setControls] = useState(readStoredControls);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(controls)); } catch { /* storage unavailable */ }
  }, [controls]);

  // Keep other open tabs in step, so a pause or announcement shows everywhere at once.
  useEffect(() => {
    const syncFromOtherTab = (event) => { if (event.key === STORAGE_KEY) setControls(readStoredControls()); };
    window.addEventListener("storage", syncFromOtherTab);
    return () => window.removeEventListener("storage", syncFromOtherTab);
  }, []);

  const recordAuditEvent = useCallback((action, target) => {
    const auditEvent = {
      id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      actor: user?.email ?? "admin@nexbridge.tech",
      action, target, ip: "41.215.160.12", time: new Date().toISOString(), isFromThisSession: true,
    };
    setControls((current) => ({
      ...current,
      sessionAuditEvents: [auditEvent, ...current.sessionAuditEvents].slice(0, MAXIMUM_SESSION_AUDIT_EVENTS),
    }));
  }, [user?.email]);

  const pauseAllSending = (reason) => {
    setControls((current) => ({ ...current, sendingPause: { since: new Date().toISOString(), reason, by: user?.email } }));
    recordAuditEvent("Paused all sending", reason || "Platform");
  };
  const resumeAllSending = () => {
    setControls((current) => ({ ...current, sendingPause: null }));
    recordAuditEvent("Resumed all sending", "Platform");
  };

  const startImpersonation = (customer) => {
    setControls((current) => ({ ...current, impersonation: {
      customerId: customer.id, customerName: customer.org, customerPlan: customer.plan, customerContact: customer.contact,
      customerCredits: customer.credits, since: new Date().toISOString(),
    } }));
    recordAuditEvent("Started viewing as customer", customer.id);
  };
  const endImpersonation = () => {
    setControls((current) => ({ ...current, impersonation: null }));
    recordAuditEvent("Stopped viewing as customer", controls.impersonation?.customerId ?? "customer");
  };

  const publishAnnouncement = (announcement) => {
    setControls((current) => ({ ...current, announcement: { ...announcement, id: `an-${Date.now()}`, publishedAt: new Date().toISOString() } }));
    recordAuditEvent("Published announcement", announcement.title);
  };
  const withdrawAnnouncement = () => {
    setControls((current) => ({ ...current, announcement: null }));
    recordAuditEvent("Withdrew announcement", controls.announcement?.title ?? "Announcement");
  };

  return (
    <PlatformControlsContext.Provider value={{
      ...controls,
      recordAuditEvent, pauseAllSending, resumeAllSending,
      startImpersonation, endImpersonation, publishAnnouncement, withdrawAnnouncement,
    }}>
      {children}
    </PlatformControlsContext.Provider>
  );
}
