import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Menu, X, Search, Bell, ChevronDown, ChevronRight, LogOut, PanelLeftClose, PanelLeft, Wallet, LifeBuoy, User, CheckCheck, Plus,
} from "lucide-react";
import { Logo, BrandMark } from "../brand/Logo";
import { cn } from "../lib/cn";
import { useAuth } from "../lib/auth.jsx";
import { useWallet } from "../lib/wallet.jsx";
import { fmtGhs, relTime } from "../lib/format";
import { ACTIVITY } from "../data/mock";

function SidebarNav({ nav, collapsed, onNavigate, dark }) {
  const location = useLocation();
  const [filter, setFilter] = useState("");
  const [openGroups, setOpenGroups] = useState(() => {
    const init = {};
    nav.forEach((s) => {
      const hasActive = s.items.some((it) =>
        it.end ? location.pathname === it.to : location.pathname.startsWith(it.to)
      );
      init[s.group] = s.defaultOpen !== false || hasActive;
    });
    return init;
  });

  // Auto-open the group containing the active route when navigating
  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      nav.forEach((s) => {
        const hasActive = s.items.some((it) =>
          it.end ? location.pathname === it.to : location.pathname.startsWith(it.to)
        );
        if (hasActive && !next[s.group]) {
          next[s.group] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [location.pathname, nav]);

  const q = filter.trim().toLowerCase();
  const visibleSections = useMemo(() => {
    if (!q) return nav;
    return nav
      .map((s) => ({
        ...s,
        items: s.items.filter(
          (it) =>
            it.label.toLowerCase().includes(q) || s.group.toLowerCase().includes(q)
        ),
      }))
      .filter((s) => s.items.length > 0);
  }, [nav, q]);

  const toggleGroup = (g) => setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!collapsed && (
        <div className="px-3 pt-3 pb-1">
          <div className="relative">
            <Search
              size={14}
              className={cn(
                "pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2",
                dark ? "text-white/40" : "text-navy-400"
              )}
            />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter menu…"
              aria-label="Filter navigation"
              className={cn(
                "w-full rounded-[10px] py-1.5 pl-8 pr-7 text-xs outline-none transition",
                dark
                  ? "border border-white/10 bg-white/5 text-white placeholder:text-white/40 focus:border-brand-400/60 focus:bg-white/10"
                  : "border border-[#efe7dd] bg-surface-muted/70 text-navy-900 placeholder:text-navy-400 focus:border-brand-300 focus:bg-white"
              )}
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter("")}
                aria-label="Clear filter"
                className={cn(
                  "absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5",
                  dark ? "text-white/50 hover:text-white" : "text-navy-400 hover:text-navy-700"
                )}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      <nav className="nb-scroll flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {visibleSections.length === 0 ? (
          <p className={cn("px-2 py-6 text-center text-xs", dark ? "text-white/50" : "text-navy-400")}>
            No menu items match &ldquo;{filter}&rdquo;
          </p>
        ) : (
          visibleSections.map((section) => {
            const isOpen = collapsed || !!q || section.items.length === 1 || openGroups[section.group];
            return (
              <div key={section.group}>
                {!collapsed && section.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(section.group)}
                    className={cn(
                      "mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] font-semibold uppercase tracking-wider transition",
                      dark
                        ? "text-white/50 hover:bg-white/5 hover:text-white/80"
                        : "text-navy-500 hover:bg-surface-muted hover:text-navy-800"
                    )}
                  >
                    <span>{section.group}</span>
                    <span className="flex items-center gap-1">
                      {!isOpen && (
                        <span className={cn("rounded-full px-1.5 py-0.2 font-mono text-[10px]", dark ? "bg-white/10 text-white/60" : "bg-surface-sunken text-navy-500")}>
                          {section.items.length}
                        </span>
                      )}
                      <ChevronRight
                        size={12}
                        className={cn("transition-transform duration-200", isOpen && "rotate-90")}
                      />
                    </span>
                  </button>
                )}
                {!collapsed && section.items.length === 1 && (
                  <p className={cn("mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider", dark ? "text-white/45" : "text-navy-400")}>
                    {section.group}
                  </p>
                )}
                {isOpen && (
                  <div className="space-y-0.5">
                    {section.items.map((it) => (
                      <NavLink
                        key={it.to}
                        to={it.to}
                        end={it.end}
                        onClick={onNavigate}
                        title={collapsed ? it.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            "group relative flex items-center gap-2.5 rounded-[11px] px-2.5 py-2 text-[13.5px] font-medium transition-all",
                            collapsed && "justify-center px-0",
                            isActive
                              ? dark
                                ? "bg-gradient-to-r from-brand-500/25 to-brand-500/10 text-white ring-1 ring-brand-400/25"
                                : "bg-gradient-to-r from-brand-50 to-brand-50/40 text-brand-800 ring-1 ring-brand-200/70 shadow-[0_1px_2px_rgba(207,78,42,0.06)]"
                              : dark
                              ? "text-white/70 hover:bg-white/5 hover:text-white"
                              : "text-navy-600 hover:bg-surface-muted hover:text-navy-900"
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && !collapsed && (
                              <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600" />
                            )}
                            <span
                              className={cn(
                                "grid h-7 w-7 shrink-0 place-items-center rounded-lg transition",
                                isActive
                                  ? dark
                                    ? "bg-brand-500/25 text-brand-300"
                                    : "bg-brand-600 text-white shadow-sm"
                                  : dark
                                  ? "text-white/60 group-hover:bg-white/10 group-hover:text-white"
                                  : "text-navy-400 group-hover:bg-white group-hover:text-navy-700"
                              )}
                            >
                              <it.icon size={15} strokeWidth={1.9} />
                            </span>
                            {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                            {!collapsed && it.badge && (
                              <span
                                className={cn(
                                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none",
                                  it.badge === "Live"
                                    ? dark
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                                    : dark
                                    ? "bg-brand-500/25 text-brand-200"
                                    : "bg-brand-100/80 text-brand-700"
                                )}
                              >
                                {it.badge}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );
}

export default function DashboardShell({ nav, variant = "customer", children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const { user, logout } = useAuth();
  const { cash } = useWallet();
  const navigate = useNavigate();
  const location = useLocation();
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    setProgress(18);
    const t1 = setTimeout(() => setProgress(72), 90);
    const t2 = setTimeout(() => setProgress(100), 380);
    const t3 = setTimeout(() => setProgress(0), 720);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [location.pathname]);
  const isAdmin = variant === "admin";
  const dark = isAdmin; // admin console gets the warm "evening" sidebar

  const Sidebar = (
    <div className={cn("flex h-full flex-col", collapsed ? "w-[72px]" : "w-[248px]",
      dark ? "bg-navy-900 text-white" : "bg-white border-r border-[#efe7dd]")}>
      <div className={cn("flex h-16 items-center px-4", dark ? "border-b border-white/10" : "border-b border-[#efe7dd]", collapsed && "justify-center px-0")}>
        {collapsed ? <BrandMark className={dark ? "text-white" : "text-brand-500"} size={30} />
          : <Logo markClass="text-brand-500" invert={dark} />}
      </div>
      {isAdmin && !collapsed && (
        <div className="mx-3 mt-3 rounded-[10px] bg-brand-500/15 px-3 py-2 text-xs font-semibold text-brand-200 ring-1 ring-brand-400/30">
          Admin console
        </div>
      )}
      <SidebarNav nav={nav} collapsed={collapsed} dark={dark} onNavigate={() => setMobileOpen(false)} />
      {!collapsed && !isAdmin && (
        <div className="mx-3 mb-2 rounded-2xl border border-[#f1dfd0] bg-gradient-to-br from-[#fff5ee] to-[#ffece1] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8a4228]">GHS Wallet</span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          <p className="mt-1 font-mono text-lg font-bold tracking-tight text-[#3a2318]">{fmtGhs(cash)}</p>
          <button
            type="button"
            onClick={() => { navigate("/app/wallet"); setMobileOpen(false); }}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
          >
            <Plus size={13} /> Top up wallet
          </button>
        </div>
      )}
      <div className={cn("p-3", dark ? "border-t border-white/10" : "border-t border-[#efe7dd]")}>
        <button onClick={() => setCollapsed((c) => !c)}
          className={cn("hidden w-full items-center gap-3 rounded-[10px] border border-transparent px-2.5 py-2 text-sm font-medium transition lg:flex",
            collapsed && "justify-center px-0",
            dark ? "text-white/70 hover:bg-white/5 hover:text-white" : "text-navy-600 hover:bg-surface-muted hover:text-navy-900")}>
          {collapsed ? <PanelLeft size={18} /> : <><PanelLeftClose size={18} /> Collapse menu</>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-surface-muted">
      {/* route progress bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5" aria-hidden="true">
        <div className="nb-bar-fill h-full bg-brand-500 transition-[width,opacity] duration-300 ease-out"
          style={{ width: `${progress}%`, opacity: progress === 0 ? 0 : 1 }} />
      </div>
      <aside className="hidden lg:block">{Sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full shadow-pop">{Sidebar}</div>
          <button onClick={() => setMobileOpen(false)} className="absolute right-4 top-4 rounded-lg bg-white/90 p-2 text-navy-800 shadow-card"><X size={18} /></button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-16 shrink-0 items-center gap-3 border-b border-[#efe7dd] bg-white/85 px-4 backdrop-blur lg:px-6">
          <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-navy-700 hover:bg-surface-muted lg:hidden"><Menu size={20} /></button>
          {/* search fills the space left of the cluster and centres within it */}
          <div className="hidden min-w-0 flex-1 md:block">
            <form onSubmit={(e) => { e.preventDefault(); navigate(isAdmin ? "/admin/customers" : "/app/history"); }} className="relative mx-auto w-full max-w-md">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
              <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} aria-label="Search" placeholder={isAdmin ? "Search customers, transactions…" : "Search messages, contacts…"} className="nb-input pl-9" />
            </form>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {!isAdmin && (
              <button onClick={() => navigate("/app/wallet")} className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-100 sm:flex">
                <Wallet size={15} /> <span className="font-mono">{fmtGhs(cash)}</span>
              </button>
            )}
            <div className="relative">
              <button aria-label="Notifications" onClick={() => setNotifOpen((o) => !o)} className="relative rounded-lg border border-transparent p-2 text-navy-600 hover:bg-surface-muted">
                <Bell size={19} />{unread && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-[#efe7dd] bg-white shadow-pop">
                    <div className="flex items-center justify-between border-b border-[#efe7dd] px-4 py-2.5">
                      <p className="text-sm font-semibold text-navy-900">Notifications</p>
                      <button onClick={() => setUnread(false)} className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"><CheckCheck size={13} /> Mark all read</button>
                    </div>
                    <div className="nb-scroll max-h-80 divide-y divide-[#f3ece3] overflow-y-auto">
                      {ACTIVITY.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-navy-500">No notifications yet.</p>
                      ) : ACTIVITY.map((a) => (
                        <div key={a.id} className="flex gap-3 px-4 py-3">
                          <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", unread ? "bg-brand-500" : "bg-navy-200")} />
                          <div className="min-w-0"><p className="text-[13px] leading-snug text-navy-700">{a.text}</p><p className="mt-0.5 font-mono text-[11px] text-navy-400">{relTime(a.time)}</p></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} aria-label="Account menu" className="flex shrink-0 items-center gap-2 rounded-lg border border-transparent p-1 pr-2 hover:bg-surface-muted">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white font-display">{user?.initials || "NB"}</span>
                <span className="hidden whitespace-nowrap text-left sm:block">
                  <span className="block text-xs font-semibold leading-tight text-navy-900">{user?.name || "Account"}</span>
                  <span className="block text-[11px] leading-tight text-navy-500">{isAdmin ? "Administrator" : (user?.org_name || "Customer")}</span>
                </span>
                <ChevronDown size={15} className="text-navy-400" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-[#efe7dd] bg-white py-1.5 shadow-pop">
                    <div className="border-b border-[#efe7dd] px-3 py-2">
                      <p className="truncate text-sm font-semibold text-navy-900">{user?.name}</p>
                      <p className="truncate text-xs text-navy-400">{user?.email}</p>
                    </div>
                    {!isAdmin && <button onClick={() => { navigate("/app/profile"); setMenuOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-navy-700 hover:bg-surface-muted"><User size={15} /> Profile</button>}
                    <a href="mailto:support@nexbridge.tech" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-navy-700 hover:bg-surface-muted"><LifeBuoy size={15} /> Help &amp; support</a>
                    <button onClick={() => { logout(); navigate("/login"); }} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-brand-700 hover:bg-brand-50"><LogOut size={15} /> Sign out</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="nb-scroll flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
