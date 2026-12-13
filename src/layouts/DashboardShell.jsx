import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Menu, X, Search, Bell, ChevronDown, LogOut, PanelLeftClose, PanelLeft, LifeBuoy, User, CheckCheck,
  ChevronsUpDown, Plus, CornerDownLeft, ChevronRight, Send, Eye, OctagonPause, Megaphone,
} from "lucide-react";
import { Logo, BrandMark } from "../brand/Logo";
import { cn } from "../lib/cn";
import { useAuth } from "../lib/auth.jsx";
import { usePlatformControls } from "../lib/platformControls.jsx";
import { fmtInt, relTime } from "../lib/format";
import { ORG, ACTIVITY } from "../data/mock";

const MONTHLY_CREDIT_ALLOWANCE = 66000;

const ANNOUNCEMENT_TONE_CLASSES = {
  info: "border-brand-200 bg-brand-50 text-brand-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

// Platform-wide states set from the admin console: viewing as a customer,
// an emergency pause on sending, and announcements for customers.
function PlatformBanners({ isAdmin }) {
  const { impersonation, sendingPause, announcement, endImpersonation, resumeAllSending } = usePlatformControls();
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState(null);
  const navigate = useNavigate();

  const exitImpersonation = () => {
    const customerId = impersonation.customerId;
    endImpersonation();
    navigate(`/admin/customers/${customerId}`);
  };

  return (
    <>
      {impersonation && !isAdmin && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 bg-gold-400 px-4 py-2 text-[13px] text-night lg:px-8">
          <span className="flex items-center gap-2"><Eye size={15} /> Viewing as <strong className="font-semibold">{impersonation.customerName}</strong>. Everything you do here is recorded in the audit log.</span>
          <button onClick={exitImpersonation} className="rounded-lg bg-night px-3 py-1 text-[12.5px] font-semibold text-white transition hover:bg-night-800">Return to admin console</button>
        </div>
      )}
      {sendingPause && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-red-700 px-4 py-2 text-[13px] text-white lg:px-8">
          <span className="flex items-center gap-2">
            <OctagonPause size={15} />
            {isAdmin
              ? <>All sending is paused, since {relTime(sendingPause.since)}{sendingPause.reason ? `: ${sendingPause.reason}` : ""}. Messages are queued, not lost.</>
              : <>Sending is paused by Nexbridge. Messages you send are queued and go out when it resumes.</>}
          </span>
          {isAdmin && <button onClick={resumeAllSending} className="rounded-lg bg-white px-3 py-1 text-[12.5px] font-semibold text-red-800 transition hover:bg-red-50">Resume sending</button>}
        </div>
      )}
      {announcement && !isAdmin && dismissedAnnouncementId !== announcement.id && (
        <div className={cn("flex items-start justify-between gap-3 border-b px-4 py-2.5 text-[13px] lg:px-8", ANNOUNCEMENT_TONE_CLASSES[announcement.severity])}>
          <span className="flex items-start gap-2"><Megaphone size={15} className="mt-0.5 shrink-0" /><span><strong className="font-semibold">{announcement.title}.</strong> {announcement.message}</span></span>
          <button aria-label="Dismiss announcement" onClick={() => setDismissedAnnouncementId(announcement.id)} className="rounded p-0.5 opacity-70 transition hover:opacity-100"><X size={15} /></button>
        </div>
      )}
    </>
  );
}

// Flatten grouped nav into searchable entries, used by breadcrumbs and the palette.
const flattenNavigation = (navigationGroups) =>
  navigationGroups.flatMap((section) => section.items.map((item) => ({ ...item, group: section.group })));

// Most specific nav entry that matches the current path (so /admin/customers/c1 → Customers).
const findActiveNavItem = (flatNavigation, pathname) =>
  [...flatNavigation]
    .sort((first, second) => second.to.length - first.to.length)
    .find((item) => (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)));

function SidebarNavigation({ navigationGroups, isCollapsed, onNavigate }) {
  return (
    <nav className="nb-scroll-night flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main">
      {navigationGroups.map((section) => (
        <div key={section.group}>
          {!isCollapsed && <p className="mb-1.5 px-2.5 text-[12px] font-medium text-white/40">{section.group}</p>}
          <div className="space-y-px">
            {section.items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) => cn(
                  "group relative flex items-center gap-3 rounded-lg px-2.5 py-[7px] text-[13.5px] font-medium transition-colors",
                  isCollapsed && "justify-center px-0",
                  isActive ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white"
                )}>
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-gold-400" aria-hidden="true" />}
                    <item.icon size={17} strokeWidth={1.8}
                      className={cn("shrink-0 transition-colors", isActive ? "text-gold-300" : "text-white/45 group-hover:text-white/80")} />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function CommandPalette({ isOpen, onClose, flatNavigation }) {
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const matchingItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return flatNavigation;
    return flatNavigation.filter((item) =>
      `${item.label} ${item.group}`.toLowerCase().includes(normalizedQuery));
  }, [query, flatNavigation]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setHighlightedIndex(0);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  if (!isOpen) return null;

  const openItem = (item) => { navigate(item.to); onClose(); };
  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); setHighlightedIndex((index) => Math.min(index + 1, matchingItems.length - 1)); }
    if (event.key === "ArrowUp") { event.preventDefault(); setHighlightedIndex((index) => Math.max(index - 1, 0)); }
    if (event.key === "Enter" && matchingItems[highlightedIndex]) openItem(matchingItems[highlightedIndex]);
    if (event.key === "Escape") onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-night/40 px-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="nb-pop-in w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-pop" role="dialog" aria-modal="true" aria-label="Go to page">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={17} className="shrink-0 text-navy-400" />
          <input ref={inputRef} value={query} onKeyDown={handleKeyDown}
            onChange={(event) => { setQuery(event.target.value); setHighlightedIndex(0); }}
            placeholder="Jump to a page…" aria-label="Search pages"
            className="h-14 flex-1 bg-transparent text-[15px] text-navy-900 placeholder:text-navy-400 focus:outline-none" />
          <kbd className="rounded-md border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] text-navy-500">Esc</kbd>
        </div>
        <ul className="nb-scroll max-h-[22rem] overflow-y-auto p-2" role="listbox">
          {matchingItems.length === 0 && <li className="px-3 py-8 text-center text-sm text-navy-500">No pages match “{query}”.</li>}
          {matchingItems.map((item, index) => (
            <li key={item.to} role="option" aria-selected={index === highlightedIndex}>
              <button onMouseEnter={() => setHighlightedIndex(index)} onClick={() => openItem(item)}
                className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",
                  index === highlightedIndex ? "bg-brand-50 text-brand-800" : "text-navy-700")}>
                <item.icon size={16} strokeWidth={1.8} className={index === highlightedIndex ? "text-brand-600" : "text-navy-400"} />
                <span className="font-medium">{item.label}</span>
                <span className="text-navy-400">{item.group}</span>
                {index === highlightedIndex && <CornerDownLeft size={14} className="ml-auto text-brand-600" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function CreditMeter({ creditBalance }) {
  const remainingPercent = Math.min(100, Math.round((creditBalance / MONTHLY_CREDIT_ALLOWANCE) * 100));
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] text-white/50">Credits left</span>
        <Link to="/app/buy-credits" className="text-[12px] font-semibold text-gold-300 hover:text-gold-200">Top up</Link>
      </div>
      <p className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-white tabular">{fmtInt(creditBalance)}</p>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gold-400" style={{ width: `${remainingPercent}%` }} />
      </div>
      <p className="mt-1.5 text-[11.5px] text-white/40">{remainingPercent}% of this month&apos;s allowance left</p>
    </div>
  );
}

export default function DashboardShell({ nav: navigationGroups, variant = "customer", children }) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(true);
  const [routeProgress, setRouteProgress] = useState(0);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = variant === "admin";

  const flatNavigation = useMemo(() => flattenNavigation(navigationGroups), [navigationGroups]);
  const activeNavItem = findActiveNavItem(flatNavigation, location.pathname);
  const breadcrumbGroup = activeNavItem?.group ?? (isAdmin ? "Administration" : "Overview");
  const breadcrumbPage = activeNavItem?.label ?? "Details";

  useEffect(() => {
    setRouteProgress(18);
    const progressTimers = [
      setTimeout(() => setRouteProgress(72), 90),
      setTimeout(() => setRouteProgress(100), 380),
      setTimeout(() => setRouteProgress(0), 720),
    ];
    return () => progressTimers.forEach(clearTimeout);
  }, [location.pathname]);

  useEffect(() => {
    const openPaletteOnShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", openPaletteOnShortcut);
    return () => window.removeEventListener("keydown", openPaletteOnShortcut);
  }, []);

  const { impersonation } = usePlatformControls();
  const workspaceName = impersonation?.customerName ?? ORG.name;
  const activeWorkspace = {
    name: workspaceName,
    plan: impersonation?.customerPlan ?? ORG.plan,
    credits: impersonation?.customerCredits ?? ORG.credits,
    initials: workspaceName.split(" ").filter((word) => /^[A-Za-z]/.test(word)).slice(0, 2).map((word) => word[0].toUpperCase()).join(""),
  };

  const sidebar = (
    <div className={cn("on-night flex h-full flex-col bg-night text-white transition-[width] duration-200",
      isSidebarCollapsed ? "w-[72px]" : "w-[256px]")}>
      <div className={cn("flex h-16 shrink-0 items-center px-5", isSidebarCollapsed && "justify-center px-0")}>
        <Link to={isAdmin ? "/admin" : "/app"} aria-label="Nexbridge Connect home">
          {isSidebarCollapsed ? <BrandMark className="text-brand-600" size={30} /> : <Logo markClass="text-brand-600" invert />}
        </Link>
      </div>

      {!isSidebarCollapsed && (
        <div className="px-3">
          <button type="button" className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left transition hover:bg-white/[0.07]">
            <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg font-display text-[13px] font-semibold",
              isAdmin ? "bg-gold-400 text-night" : "bg-brand-600 text-white")}>
              {isAdmin ? "NX" : activeWorkspace.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-white">{isAdmin ? "Nexbridge Operations" : activeWorkspace.name}</span>
              <span className="block truncate text-[11.5px] text-white/45">{isAdmin ? "Admin console" : `${activeWorkspace.plan} plan`}</span>
            </span>
            <ChevronsUpDown size={15} className="shrink-0 text-white/35" />
          </button>
        </div>
      )}

      <SidebarNavigation navigationGroups={navigationGroups} isCollapsed={isSidebarCollapsed} onNavigate={() => setIsMobileSidebarOpen(false)} />

      <div className="space-y-2 border-t border-white/[0.07] p-3">
        {!isAdmin && !isSidebarCollapsed && <CreditMeter creditBalance={activeWorkspace.credits} />}
        <button onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          className={cn("hidden w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium text-white/50 transition hover:bg-white/[0.04] hover:text-white lg:flex",
            isSidebarCollapsed && "justify-center")}>
          {isSidebarCollapsed ? <PanelLeft size={17} /> : <><PanelLeftClose size={17} /> Collapse sidebar</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-surface-muted">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5" aria-hidden="true">
        <div className="nb-bar-fill h-full bg-gold-400 transition-[width,opacity] duration-300 ease-out"
          style={{ width: `${routeProgress}%`, opacity: routeProgress === 0 ? 0 : 1 }} />
      </div>

      <aside className="hidden shrink-0 lg:block">{sidebar}</aside>

      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-night/50 backdrop-blur-[2px]" onClick={() => setIsMobileSidebarOpen(false)} />
          <div className="absolute left-0 top-0 h-full shadow-pop">{sidebar}</div>
          <button onClick={() => setIsMobileSidebarOpen(false)} aria-label="Close menu"
            className="absolute right-4 top-4 rounded-lg bg-white p-2 text-navy-800 shadow-lift"><X size={18} /></button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-md lg:px-8">
          <button onClick={() => setIsMobileSidebarOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-navy-700 hover:bg-navy-50 lg:hidden"><Menu size={20} /></button>
          <Link to={isAdmin ? "/admin" : "/app"} aria-label="Nexbridge Connect home" className="md:hidden"><BrandMark className="text-brand-600" size={28} /></Link>

          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13.5px] md:flex">
            {breadcrumbGroup !== breadcrumbPage && (<>
              <span className="truncate text-navy-500">{breadcrumbGroup}</span>
              <ChevronRight size={14} className="shrink-0 text-navy-300" />
            </>)}
            <span className="truncate font-semibold text-navy-900">{breadcrumbPage}</span>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button onClick={() => setIsCommandPaletteOpen(true)} aria-label="Search pages"
              className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface-muted px-2.5 text-[13px] text-navy-500 transition hover:border-line-strong hover:text-navy-700 sm:w-64">
              <Search size={15} />
              <span className="hidden flex-1 text-left sm:inline">{isAdmin ? "Search the console…" : "Search or jump to…"}</span>
              <kbd className="hidden rounded border border-line bg-white px-1.5 font-mono text-[10.5px] text-navy-500 sm:inline">⌘K</kbd>
            </button>

            {!isAdmin && (
              <Link to="/app/quick-sms" className="hidden h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.14)] transition hover:bg-brand-700 md:inline-flex">
                <Plus size={15} /> New message
              </Link>
            )}

            <div className="relative">
              <button aria-label="Notifications" aria-expanded={isNotificationsOpen} onClick={() => setIsNotificationsOpen((open) => !open)}
                className="relative grid h-9 w-9 place-items-center rounded-lg text-navy-600 transition hover:bg-navy-50 hover:text-navy-900">
                <Bell size={18} strokeWidth={1.8} />
                {hasUnreadNotifications && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-white" />}
              </button>
              {isNotificationsOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsNotificationsOpen(false)} />
                  <div className="nb-pop-in absolute right-0 z-40 mt-2 w-[22rem] overflow-hidden rounded-xl border border-line bg-white shadow-pop">
                    <div className="flex items-center justify-between px-4 py-3">
                      <p className="text-sm font-semibold text-navy-900">Notifications</p>
                      <button onClick={() => setHasUnreadNotifications(false)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"><CheckCheck size={13} /> Mark all read</button>
                    </div>
                    <div className="nb-scroll max-h-80 divide-y divide-line-soft overflow-y-auto border-t border-line">
                      {ACTIVITY.map((activity) => (
                        <div key={activity.id} className="flex gap-3 px-4 py-3 hover:bg-surface-muted/60">
                          <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", hasUnreadNotifications ? "bg-gold-400" : "bg-navy-200")} />
                          <div className="min-w-0">
                            <p className="text-[13px] leading-snug text-navy-700">{activity.text}</p>
                            <p className="mt-1 text-[11.5px] text-navy-400">{relTime(activity.time)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button onClick={() => setIsAccountMenuOpen((open) => !open)} aria-label="Account menu" aria-expanded={isAccountMenuOpen}
                className="flex shrink-0 items-center gap-2 rounded-lg p-1 transition hover:bg-navy-50 sm:pr-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-night font-display text-[12px] font-semibold text-gold-300">{user?.initials || "KM"}</span>
                <ChevronDown size={14} className="hidden text-navy-400 sm:block" />
              </button>
              {isAccountMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsAccountMenuOpen(false)} />
                  <div className="nb-pop-in absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-pop">
                    <div className="border-b border-line px-3.5 pb-2.5 pt-1.5">
                      <p className="truncate text-sm font-semibold text-navy-900">{user?.name}</p>
                      <p className="truncate text-xs text-navy-500">{user?.email}</p>
                      <p className="mt-1.5 inline-flex rounded-md bg-navy-50 px-1.5 py-0.5 text-[11px] font-medium text-navy-600">{isAdmin ? "Administrator" : ORG.user.role}</p>
                    </div>
                    <div className="py-1">
                      {!isAdmin && <button onClick={() => { navigate("/app/profile"); setIsAccountMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm text-navy-700 hover:bg-surface-muted"><User size={15} className="text-navy-400" /> Profile</button>}
                      {!isAdmin && <button onClick={() => { navigate("/app/quick-sms"); setIsAccountMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm text-navy-700 hover:bg-surface-muted md:hidden"><Send size={15} className="text-navy-400" /> New message</button>}
                      <a href="mailto:support@nexbridge.tech" className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm text-navy-700 hover:bg-surface-muted"><LifeBuoy size={15} className="text-navy-400" /> Help &amp; support</a>
                    </div>
                    <div className="border-t border-line pt-1">
                      <button onClick={() => { logout(); navigate("/login"); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm text-red-700 hover:bg-red-50"><LogOut size={15} /> Sign out</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <PlatformBanners isAdmin={isAdmin} />
        <main className="nb-scroll flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">{children}</div>
        </main>
      </div>

      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} flatNavigation={flatNavigation} />
    </div>
  );
}
