import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Menu, X, Search, Bell, ChevronDown, LogOut, PanelLeftClose, PanelLeft, LifeBuoy, User, CheckCheck,
  ChevronsUpDown, Plus, CornerDownLeft, ChevronRight, Send, Building2, Users2, Lock,
  Code2, KeyRound, BookOpen, ScrollText, Webhook, Sun, Moon, Palette, Check, Trash2, Eye, ShieldCheck,
  OctagonPause,
} from "lucide-react";
import { Logo, BrandMark } from "../brand/Logo";
import Modal from "../components/ui/Modal";
import Button from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { useToast } from "../components/ui/Toast.jsx";
import { cn } from "../lib/cn";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../lib/theme.jsx";
import { useWallet } from "../lib/wallet.jsx";
import { useSystemConfig } from "../lib/systemConfig.jsx";
import { fmtGhs, relTime } from "../lib/format";
import { ACTIVITY } from "../data/mock";

function PlatformBanners({ isAdmin }) {
  const { config, impersonation, endImpersonation, resumeAllSending } = useSystemConfig();
  const navigate = useNavigate();
  const isPaused = Boolean(config.maintenance?.enabled);

  const exitImpersonation = () => {
    const cid = impersonation?.customerId;
    endImpersonation();
    navigate(cid ? `/admin/customers/${cid}` : "/admin/customers");
  };

  return (
    <>
      {impersonation && !isAdmin && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 bg-gold-400 px-4 py-2 text-[13px] text-night lg:px-8">
          <span className="flex items-center gap-2">
            <Eye size={15} />
            Viewing as <strong className="font-semibold">{impersonation.customerName}</strong> ({impersonation.accountType}). Admin preview actions are logged.
          </span>
          <button onClick={exitImpersonation} className="rounded-lg bg-night px-3 py-1 text-[12.5px] font-semibold text-white transition hover:bg-night-800">
            Return to admin console
          </button>
        </div>
      )}
      {isPaused && isAdmin && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-red-700 px-4 py-2 text-[13px] text-white lg:px-8">
          <span className="flex items-center gap-2">
            <OctagonPause size={15} />
            All sending &amp; non-admin access is paused{config.maintenance?.paused_since ? ` since ${relTime(config.maintenance.paused_since)}` : ""}
            {config.maintenance?.message ? `: ${config.maintenance.message}` : "."}
          </span>
          <button onClick={resumeAllSending} className="rounded-lg bg-white px-3 py-1 text-[12.5px] font-semibold text-red-800 transition hover:bg-red-50">
            Resume sending
          </button>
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

function SidebarNavigation({ navigationGroups, isCollapsed, onNavigate, light = false }) {
  return (
    <nav className={cn(light ? "nb-scroll" : "nb-scroll-night", "flex-1 space-y-6 overflow-y-auto px-3 py-5")} aria-label="Main">
      {navigationGroups.map((section) => (
        <div key={section.group}>
          {!isCollapsed && <p className={cn("mb-1.5 px-2.5 text-[12px] font-medium", light ? "text-navy-400" : "text-white/40")}>{section.group}</p>}
          <div className="space-y-px">
            {section.items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) => cn(
                  "group relative flex items-center gap-3 rounded-lg px-2.5 py-[7px] text-[13.5px] font-medium transition-colors",
                  isCollapsed && "justify-center px-0",
                  light
                    ? isActive ? "bg-brand-50 text-brand-700" : "text-navy-600 hover:bg-surface-muted hover:text-navy-900"
                    : isActive ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white"
                )}>
                {({ isActive }) => (
                  <>
                    {isActive && <span className={cn("absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full", light ? "bg-brand-600" : "bg-gold-400")} aria-hidden="true" />}
                    <item.icon size={17} strokeWidth={1.8}
                      className={cn("shrink-0 transition-colors",
                        light
                          ? isActive ? "text-brand-600" : "text-navy-400 group-hover:text-navy-700"
                          : isActive ? "text-gold-300" : "text-white/45 group-hover:text-white/80")} />
                    {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!isCollapsed && item.badge && (
                      <span className={cn(
                        "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none",
                        item.badge === "Live"
                          ? light ? "bg-emerald-50 text-emerald-700" : "bg-emerald-400/20 text-emerald-300"
                          : light ? "bg-brand-100 text-brand-700" : "bg-gold-400/20 text-gold-300"
                      )}>
                        {item.badge}
                      </span>
                    )}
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

function CreditMeter({ light = false, balanceOverride = null }) {
  const { cash: ownWalletCash } = useWallet();
  const cash = balanceOverride ?? ownWalletCash;
  return (
    <div className={cn("rounded-xl border p-3.5", light ? "border-line bg-surface-muted" : "border-white/10 bg-white/[0.04]")}>
      <div className="flex items-baseline justify-between">
        <span className={cn("text-[12px]", light ? "text-navy-500" : "text-white/50")}>GHS wallet</span>
        <Link to="/app/wallet" className={cn("text-[12px] font-semibold", light ? "text-brand-700 hover:text-brand-800" : "text-gold-300 hover:text-gold-200")}>Top up</Link>
      </div>
      <p className={cn("mt-1 font-display text-xl font-semibold tracking-[-0.02em] tabular", light ? "text-navy-900" : "text-white")}>{fmtGhs(cash)}</p>
      <p className={cn("mt-1.5 text-[11.5px]", light ? "text-navy-400" : "text-white/40")}>SMM, SMS numbers &amp; email codes</p>
    </div>
  );
}

export default function DashboardShell({ nav: navigationGroups, variant = "customer", children }) {
  const {
    isDark, toggleTheme, sidebarStyle, sidebarCollapsed: defaultCollapsed,
    workspaceMode, activeAccountId, customAccounts = [], addAccount, switchAccount, removeAccount,
  } = useTheme();
  const toast = useToast();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(Boolean(defaultCollapsed));
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newAccName, setNewAccName] = useState("");
  const [newAccType, setNewAccType] = useState("organization");
  const [savingAcc, setSavingAcc] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(true);
  const [routeProgress, setRouteProgress] = useState(0);
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = variant === "admin";
  const adaptiveLightSidebar = !isAdmin && sidebarStyle === "adaptive" && !isDark;

  const makeIni = (label) =>
    String(label || "NB").trim().split(/[\s._-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "NB";

  const orgName = (user?.org_name || "").trim();

  // Build full list of user's accounts: default Personal + primary Organization (if set) + any custom added accounts
  const accountsList = useMemo(() => {
    const list = [
      {
        id: "personal",
        name: user?.full_name || user?.name || "Personal",
        type: "personal",
        initials: user?.initials || "NB",
        builtIn: true,
      },
    ];
    if (orgName) {
      list.push({
        id: "org-primary",
        name: orgName,
        type: "organization",
        initials: makeIni(orgName),
        builtIn: true,
      });
    }
    for (const acc of customAccounts) {
      list.push({
        ...acc,
        initials: makeIni(acc.name),
        builtIn: false,
      });
    }
    return list;
  }, [user?.full_name, user?.name, user?.initials, orgName, customAccounts]);

  const activeAccount =
    accountsList.find((a) => a.id === activeAccountId) ||
    (workspaceMode === "organization" && accountsList.find((a) => a.type === "organization")) ||
    accountsList[0];

  const [adminPreviewMode, setAdminPreviewMode] = useState(() => {
    try { return sessionStorage.getItem("nxb.admin.preview_mode") === "organization" ? "organization" : "personal"; } catch { return "personal"; }
  });
  useEffect(() => {
    const onPreview = (e) => setAdminPreviewMode(e?.detail === "organization" ? "organization" : "personal");
    window.addEventListener("nxb:admin-preview-change", onPreview);
    return () => window.removeEventListener("nxb:admin-preview-change", onPreview);
  }, []);

  const { impersonation } = useSystemConfig();
  const viewedCustomer = !isAdmin && user?.role === "admin" ? impersonation : null;
  const canSwitchAccounts = !isAdmin && user?.role === "admin" && !viewedCustomer;
  const isOrgMode = !isAdmin && (
    viewedCustomer
      ? viewedCustomer.accountType === "organization"
      : user?.role === "admin"
        ? adminPreviewMode === "organization"
        : user?.account_type === "organization"
  );
  const displayAccountName = isAdmin
    ? "Nexbridge Operations"
    : viewedCustomer
      ? viewedCustomer.customerName
      : isOrgMode
        ? (orgName || "Organization")
        : (user?.full_name || user?.name || "Personal");
  const displayAccountInitials = isAdmin
    ? "NX"
    : viewedCustomer
      ? makeIni(viewedCustomer.customerName)
      : isOrgMode
        ? makeIni(orgName || "ORG")
        : (user?.initials || "NB");

  const openAddModal = (defaultType = "organization") => {
    setNewAccName("");
    setNewAccType(defaultType);
    setIsWorkspaceOpen(false);
    setAddModalOpen(true);
  };

  const handleAddAccount = async (e) => {
    e?.preventDefault?.();
    const clean = newAccName.trim();
    if (clean.length < 2) return toast.error("Enter an account name (min 2 characters)");
    setSavingAcc(true);
    try {
      // If adding the user's very first Organization account and profiles.org_name is empty, store it there too
      if (newAccType === "organization" && !orgName) {
        const res = await updateProfile({ org_name: clean });
        if (res?.error) {
          toast.error(res.error);
          return;
        }
        switchAccount("org-primary", "organization");
      } else {
        addAccount({ name: clean, type: newAccType });
      }
      setAddModalOpen(false);
      toast.success(`Switched to ${clean} (${newAccType === "organization" ? "Organization" : "Personal"})`);
    } finally {
      setSavingAcc(false);
    }
  };

  const handleSelectAccount = (acc) => {
    setIsWorkspaceOpen(false);
    switchAccount(acc.id, acc.type);
    toast.success(`Switched to ${acc.name} (${acc.type === "organization" ? "Organization" : "Personal"})`);
  };

  const handleDeleteAccount = (e, acc) => {
    e.stopPropagation();
    removeAccount(acc.id);
    toast.info(`Removed "${acc.name}"`);
  };

  useEffect(() => {
    setIsSidebarCollapsed(Boolean(defaultCollapsed));
  }, [defaultCollapsed]);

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

  const sidebar = (
    <div className={cn(
      "flex h-full flex-col transition-[width] duration-200",
      adaptiveLightSidebar
        ? "border-r border-line bg-surface text-navy-900"
        : "on-night bg-night text-white",
      isSidebarCollapsed ? "w-[72px]" : "w-[256px]"
    )}>
      <div className={cn("flex h-16 shrink-0 items-center px-5", isSidebarCollapsed && "justify-center px-0")}>
        <Link to={isAdmin ? "/admin" : "/app"} aria-label="Nexbridge Connect home">
          {isSidebarCollapsed ? <BrandMark className="text-brand-600" size={30} /> : <Logo markClass="text-brand-600" invert={!adaptiveLightSidebar} />}
        </Link>
      </div>

      {!isSidebarCollapsed && (
        <div className="relative px-3">
          {canSwitchAccounts ? (
            <button
              type="button"
              onClick={() => setIsWorkspaceOpen((o) => !o)}
              aria-expanded={isWorkspaceOpen}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                adaptiveLightSidebar ? "border-line bg-surface-muted hover:bg-surface-sunken" : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]"
              )}
            >
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg font-display text-[13px] font-semibold",
                isOrgMode ? "bg-gold-400 text-night" : "bg-brand-600 text-white")}>
                {displayAccountInitials}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[13px] font-semibold", adaptiveLightSidebar ? "text-navy-900" : "text-white")}>
                  {displayAccountName}
                </span>
                <span className={cn("block truncate text-[11.5px]", adaptiveLightSidebar ? "text-navy-500" : "text-white/45")}>
                  {isOrgMode ? "Admin preview · Org" : "Admin preview · Personal"}
                </span>
              </span>
              <ChevronsUpDown size={15} className={cn("shrink-0", adaptiveLightSidebar ? "text-navy-400" : "text-white/35")} />
            </button>
          ) : (
            <div
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left",
                adaptiveLightSidebar ? "border-line bg-surface-muted" : "border-white/10 bg-white/[0.04]"
              )}
            >
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg font-display text-[13px] font-semibold",
                isAdmin ? "bg-gold-400 text-night" : isOrgMode ? "bg-gold-400 text-night" : "bg-brand-600 text-white")}>
                {displayAccountInitials}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[13px] font-semibold", adaptiveLightSidebar ? "text-navy-900" : "text-white")}>
                  {displayAccountName}
                </span>
                <span className={cn("block truncate text-[11.5px]", adaptiveLightSidebar ? "text-navy-500" : "text-white/45")}>
                  {isAdmin ? "Admin console" : viewedCustomer ? `Viewing as customer · ${isOrgMode ? "Org" : "Personal"}` : isOrgMode ? "Organization account" : "Personal account"}
                </span>
              </span>
            </div>
          )}

          {canSwitchAccounts && isWorkspaceOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setIsWorkspaceOpen(false)} />
              <div className="nb-pop-in nb-scroll absolute left-3 right-3 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-surface py-1.5 text-navy-900 shadow-pop">
                <p className="px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-navy-400">
                  Accounts ({accountsList.length})
                </p>
                {accountsList.map((acc) => {
                  const isActive = acc.id === activeAccount?.id;
                  const isOrg = acc.type === "organization";
                  return (
                    <div
                      key={acc.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectAccount(acc)}
                      onKeyDown={(e) => e.key === "Enter" && handleSelectAccount(acc)}
                      className="group flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition hover:bg-surface-muted"
                    >
                      <span className={cn(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-lg font-display text-[11px] font-semibold",
                        isOrg ? "bg-gold-400 text-night" : "bg-brand-600 text-white"
                      )}>
                        {acc.initials}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-navy-900">{acc.name}</span>
                        <span className="block text-[11px] text-navy-500">{isOrg ? "Organization" : "Personal"}</span>
                      </span>
                      {!acc.builtIn && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteAccount(e, acc)}
                          aria-label={`Remove ${acc.name}`}
                          className="rounded p-1 text-navy-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      {isActive && <Check size={14} className="shrink-0 text-brand-600" />}
                    </div>
                  );
                })}

                <div className="mt-1 border-t border-line pt-1">
                  <button
                    type="button"
                    onClick={() => openAddModal("organization")}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    <Plus size={14} />
                    Add another account
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <SidebarNavigation navigationGroups={navigationGroups} isCollapsed={isSidebarCollapsed} light={adaptiveLightSidebar} onNavigate={() => setIsMobileSidebarOpen(false)} />

      <div className={cn("space-y-2 border-t p-3", adaptiveLightSidebar ? "border-line" : "border-white/[0.07]")}>
        {!isAdmin && !isSidebarCollapsed && <CreditMeter light={adaptiveLightSidebar} balanceOverride={viewedCustomer ? viewedCustomer.cash : null} />}
        <button onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          className={cn("hidden w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition lg:flex",
            adaptiveLightSidebar ? "text-navy-500 hover:bg-surface-muted hover:text-navy-900" : "text-white/50 hover:bg-white/[0.04] hover:text-white",
            isSidebarCollapsed && "justify-center")}>
          {isSidebarCollapsed ? <PanelLeft size={17} /> : <><PanelLeftClose size={17} /> Collapse sidebar</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-screen overflow-hidden bg-surface-muted">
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

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className="grid h-9 w-9 place-items-center rounded-lg text-navy-600 transition hover:bg-navy-50 hover:text-navy-900"
            >
              {isDark ? <Sun size={18} strokeWidth={1.8} /> : <Moon size={18} strokeWidth={1.8} />}
            </button>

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
                      {ACTIVITY.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-navy-500">No notifications yet.</p>
                      ) : ACTIVITY.map((activity) => (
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
                <span className="grid h-8 w-8 place-items-center rounded-full bg-night font-display text-[12px] font-semibold text-gold-300">{user?.initials || "NB"}</span>
                <ChevronDown size={14} className="hidden text-navy-400 sm:block" />
              </button>
              {isAccountMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsAccountMenuOpen(false)} />
                  <div className="nb-pop-in nb-scroll absolute right-0 z-40 mt-2 max-h-[82vh] w-64 overflow-y-auto rounded-xl border border-line bg-white py-1.5 shadow-pop">
                    <div className="border-b border-line px-3.5 pb-2.5 pt-1.5">
                      <p className="truncate text-sm font-semibold text-navy-900">{user?.name}</p>
                      <p className="truncate text-xs text-navy-500">{user?.email}</p>
                      <p className="mt-1.5 inline-flex rounded-md bg-navy-50 px-1.5 py-0.5 text-[11px] font-medium text-navy-600">
                        {isAdmin ? "Administrator" : `${viewedCustomer ? displayAccountName : activeAccount?.name} · ${isOrgMode ? "Organization" : "Personal"}`}
                      </p>
                    </div>

                    {!isAdmin && (
                      <>
                        {/* Account section */}
                        <div className="border-b border-line py-1">
                          <p className="px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-navy-400">Account</p>
                          {[
                            { to: "/app/profile", label: "Profile", icon: User },
                            ...(isOrgMode ? [
                              { to: "/app/organization", label: "Organization", icon: Building2 },
                              { to: "/app/team", label: "Team", icon: Users2 },
                            ] : []),
                            { to: "/app/notifications", label: "Notifications", icon: Bell },
                            { to: "/app/security", label: "Security", icon: Lock },
                            { to: "/app/appearance", label: "Appearance & Theme", icon: Palette },
                          ].map((item) => (
                            <button key={item.to} onClick={() => { navigate(item.to); setIsAccountMenuOpen(false); }}
                              className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] text-navy-700 hover:bg-surface-muted">
                              <item.icon size={15} className="text-navy-400" /> {item.label}
                            </button>
                          ))}
                        </div>

                        {/* Developers & API Keys section */}
                        <div className="border-b border-line py-1">
                          <p className="px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-navy-400">Developers</p>
                          <div className="px-2.5 py-1">
                            <button onClick={() => { navigate("/app/api-keys"); setIsAccountMenuOpen(false); }}
                              className="flex w-full items-center justify-between rounded-lg bg-brand-50 px-2.5 py-2 text-[13px] font-semibold text-brand-800 transition hover:bg-brand-100">
                              <span className="flex items-center gap-2"><KeyRound size={15} className="text-brand-600" /> Generate API key</span>
                              <span className="rounded-full bg-brand-600 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">v2</span>
                            </button>
                          </div>
                          {[
                            { to: "/app/developers", label: "API Overview", icon: Code2 },
                            { to: "/app/api-docs", label: "Documentation", icon: BookOpen },
                            { to: "/app/api-logs", label: "API Logs", icon: ScrollText },
                            { to: "/app/webhooks", label: "Webhooks", icon: Webhook },
                          ].map((item) => (
                            <button key={item.to} onClick={() => { navigate(item.to); setIsAccountMenuOpen(false); }}
                              className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] text-navy-700 hover:bg-surface-muted">
                              <item.icon size={15} className="text-navy-400" /> {item.label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    <div className="py-1">
                      {isAdmin && (
                        <button
                          onClick={() => {
                            try { sessionStorage.setItem("nxb.admin.customer_view", "1"); } catch { /* ignore */ }
                            setIsAccountMenuOpen(false);
                            navigate("/app");
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50"
                        >
                          <Eye size={15} className="text-brand-600" /> Switch to Customer View
                        </button>
                      )}
                      {!isAdmin && user?.role === "admin" && (
                        <button
                          onClick={() => {
                            try { sessionStorage.removeItem("nxb.admin.customer_view"); } catch { /* ignore */ }
                            setIsAccountMenuOpen(false);
                            navigate("/admin");
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50"
                        >
                          <ShieldCheck size={15} className="text-brand-600" /> Return to Admin Console
                        </button>
                      )}
                      {!isAdmin && <button onClick={() => { navigate("/app/quick-sms"); setIsAccountMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] text-navy-700 hover:bg-surface-muted md:hidden"><Send size={15} className="text-navy-400" /> New message</button>}
                      <a href="mailto:support@nexbridge.tech" className="flex w-full items-center gap-2.5 px-3.5 py-1.5 text-[13px] text-navy-700 hover:bg-surface-muted"><LifeBuoy size={15} className="text-navy-400" /> Help &amp; support</a>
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

        <main className="nb-scroll relative flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">{children}</div>
        </main>
      </div>

      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} flatNavigation={flatNavigation} />

      <Modal
        open={addModalOpen}
        onClose={() => !savingAcc && setAddModalOpen(false)}
        title="Add another account"
        subtitle="Create a new Personal or Organization workspace and switch between them anytime."
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModalOpen(false)} disabled={savingAcc}>Cancel</Button>
            <Button onClick={handleAddAccount} loading={savingAcc}>Create &amp; switch</Button>
          </>
        }
      >
        <form onSubmit={handleAddAccount} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Account type</p>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: "organization", label: "Organization", desc: "Bulk SMS, Sender IDs & team dashboard", icon: Building2 },
                { id: "personal", label: "Personal", desc: "Quick-buy SMS numbers, email & SMM", icon: User },
              ].map((t) => {
                const on = newAccType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNewAccType(t.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      on ? "border-brand-600 bg-brand-50 text-brand-800 ring-2 ring-brand-600/20" : "border-line bg-surface text-navy-700 hover:bg-surface-muted"
                    )}
                  >
                    <t.icon size={16} className={on ? "text-brand-600" : "text-navy-400"} />
                    <p className="mt-2 text-sm font-semibold">{t.label}</p>
                    <p className="mt-0.5 text-[11px] opacity-75">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
          <Field label={newAccType === "organization" ? "Organization name" : "Personal account label"} required>
            <Input
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder={newAccType === "organization" ? "e.g. Accra Branch or NexPay Ltd" : "e.g. Side Project"}
              autoFocus
              required
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
