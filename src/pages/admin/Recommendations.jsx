// Smart Admin Recommendations page + compact Overview widget.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles, AlertTriangle, TrendingUp, ShieldCheck, Wallet, Activity, Users2,
  RefreshCw, CheckCircle2, ArrowRight, EyeOff, RotateCcw, Zap,
} from "lucide-react";
import { cn } from "../../lib/cn";
import PageHeader from "../../components/ui/PageHeader";
import StatCard from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import Progress from "../../components/ui/Progress";
import { useToast } from "../../components/ui/Toast.jsx";
import { saveProviderSettings } from "../../services/provider";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import {
  fetchAdminTelemetry,
  invalidateAdminTelemetry,
  buildAdminRecommendations,
  loadDismissedRecs,
  saveDismissedRecs,
} from "../../lib/adminRecommendations";
import { relTime } from "../../lib/format";

const SEV_META = {
  critical: { label: "Critical", tone: "red", icon: AlertTriangle, ring: "border-red-200 bg-red-50/40" },
  warning: { label: "Action needed", tone: "amber", icon: AlertTriangle, ring: "border-amber-200 bg-amber-50/30" },
  opportunity: { label: "Opportunity", tone: "green", icon: TrendingUp, ring: "border-emerald-200 bg-emerald-50/30" },
  info: { label: "Tip", tone: "blue", icon: Sparkles, ring: "border-brand-200/80 bg-brand-50/20" },
};

const CAT_ICON = {
  liquidity: Wallet,
  pricing: TrendingUp,
  operations: Activity,
  growth: Users2,
  security: ShieldCheck,
};

function useRecommendationRunner(onRefresh) {
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);

  const runQuickAction = async (rec) => {
    const action = rec.action?.quickAction;
    if (!action) return;
    setBusyId(rec.id);
    try {
      if (action === "apply_markup_25") {
        const res = await saveProviderSettings({ global: 25 });
        if (res?.error) throw new Error(res.error);
        if (isSupabaseConfigured && supabase) {
          await supabase.rpc("admin_log_action", {
            p_action: "Applied recommended 25% markup",
            p_target: "reseller_settings",
            p_metadata: { global_markup: 25 },
          }).catch(() => {});
        }
        toast.success("Global markup updated to 25%");
        invalidateAdminTelemetry();
        onRefresh?.();
      } else if (action === "enable_autosync") {
        const res = await saveProviderSettings({ autoSync: true });
        if (res?.error) throw new Error(res.error);
        if (isSupabaseConfigured && supabase) {
          await supabase.rpc("admin_log_action", {
            p_action: "Enabled catalog auto-sync",
            p_target: "reseller_settings",
            p_metadata: { auto_sync: true },
          }).catch(() => {});
        }
        toast.success("Provider catalog auto-sync enabled");
        invalidateAdminTelemetry();
        onRefresh?.();
      }
    } catch (e) {
      toast.error(e?.message || "Could not apply recommendation");
    } finally {
      setBusyId(null);
    }
  };

  return { busyId, runQuickAction };
}

/** Compact top-3 Smart Recommendations widget for AdminOverview (/admin). */
export function AdminRecommendationsWidget() {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState({ score: 100, counts: { total: 0, critical: 0, warning: 0, opportunity: 0, info: 0 }, items: [] });
  const [dismissed, setDismissed] = useState(() => loadDismissedRecs());

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const t = await fetchAdminTelemetry({ force });
      setAnalysis(buildAdminRecommendations(t));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  const { busyId, runQuickAction } = useRecommendationRunner(() => load(true));

  const visible = useMemo(
    () => analysis.items.filter((i) => !dismissed.includes(i.id)),
    [analysis.items, dismissed]
  );

  const dismiss = (id) => {
    const next = [...new Set([...dismissed, id])];
    setDismissed(next);
    saveDismissedRecs(next);
  };

  const scoreTone = analysis.score >= 80 ? "green" : analysis.score >= 55 ? "amber" : "red";

  return (
    <Card className="mb-5 overflow-hidden">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles size={16} className="text-brand-600" />
            Smart recommendations
            <Badge tone={scoreTone}>Health {analysis.score}%</Badge>
          </span>
        }
        subtitle="Live insights across liquidity, pricing margins, order health, and customer activation"
        action={
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" icon={RefreshCw} loading={loading} onClick={() => load(true)} aria-label="Refresh recommendations" />
            <Button as={Link} to="/admin/recommendations" size="sm" variant="outline" iconRight={ArrowRight}>
              View all ({visible.length})
            </Button>
          </div>
        }
      />
      {loading ? (
        <CardBody className="grid gap-3 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl bg-surface-muted/70" />
          ))}
        </CardBody>
      ) : visible.length === 0 ? (
        <CardBody className="flex items-center justify-between gap-3 py-5 text-sm">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <CheckCircle2 size={18} />
            <span>All clear! No open operational or pricing recommendations right now.</span>
          </div>
          {dismissed.length > 0 && (
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => { setDismissed([]); saveDismissedRecs([]); }}>
              Restore {dismissed.length} dismissed
            </Button>
          )}
        </CardBody>
      ) : (
        <CardBody className="grid gap-3 md:grid-cols-3">
          {visible.slice(0, 3).map((rec) => {
            const meta = SEV_META[rec.severity] || SEV_META.info;
            const Icon = CAT_ICON[rec.category] || Sparkles;
            return (
              <div key={rec.id} className={cn("flex flex-col justify-between rounded-xl border p-3.5 transition-colors", meta.ring)}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-700">
                      <Icon size={13} />
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </span>
                    <button
                      type="button"
                      onClick={() => dismiss(rec.id)}
                      title="Dismiss recommendation"
                      className="rounded p-1 text-navy-400 hover:bg-black/5 hover:text-navy-700"
                    >
                      <EyeOff size={13} />
                    </button>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-navy-900">{rec.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-navy-600">{rec.summary}</p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-2.5">
                  <span className="font-mono text-[11px] font-medium text-navy-600">{rec.impact}</span>
                  {rec.action?.quickAction ? (
                    <Button size="sm" variant="subtle" icon={Zap} loading={busyId === rec.id} onClick={() => runQuickAction(rec)}>
                      {rec.action.label}
                    </Button>
                  ) : rec.action?.to ? (
                    <Button as={Link} to={rec.action.to} size="sm" variant="ghost" iconRight={ArrowRight}>
                      {rec.action.label}
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </CardBody>
      )}
    </Card>
  );
}

/** Contextual single-bar recommendation banner for individual admin pages. */
export function PageRecommendationBanner({ categories = [] }) {
  const [items, setItems] = useState([]);
  const [dismissed, setDismissed] = useState(() => loadDismissedRecs());

  const load = useCallback(async (force = false) => {
    try {
      const t = await fetchAdminTelemetry({ force });
      const { items: all } = buildAdminRecommendations(t);
      setItems(all);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  const { busyId, runQuickAction } = useRecommendationRunner(() => load(true));

  const matching = useMemo(() => {
    const catSet = new Set(categories);
    return items.filter((i) => (!catSet.size || catSet.has(i.category)) && !dismissed.includes(i.id));
  }, [items, categories, dismissed]);

  if (matching.length === 0) return null;

  const rec = matching[0];
  const meta = SEV_META[rec.severity] || SEV_META.info;
  const Icon = CAT_ICON[rec.category] || Sparkles;

  const dismiss = () => {
    const next = [...new Set([...dismissed, rec.id])];
    setDismissed(next);
    saveDismissedRecs(next);
  };

  return (
    <div className={cn("mb-5 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between", meta.ring)}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/80 text-navy-800 shadow-xs">
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <span className="text-sm font-semibold text-navy-900">{rec.title}</span>
            {matching.length > 1 && (
              <Link to="/admin/recommendations" className="text-xs font-medium text-brand-700 hover:underline">
                +{matching.length - 1} more
              </Link>
            )}
          </div>
          <p className="mt-0.5 text-xs text-navy-700">{rec.summary}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {rec.action?.quickAction ? (
          <Button size="sm" icon={Zap} loading={busyId === rec.id} onClick={() => runQuickAction(rec)}>
            {rec.action.label}
          </Button>
        ) : rec.action?.to ? (
          <Button as={Link} to={rec.action.to} size="sm" variant="outline" iconRight={ArrowRight}>
            {rec.action.label}
          </Button>
        ) : null}
        <button
          type="button"
          onClick={dismiss}
          title="Dismiss"
          className="rounded-lg p-1.5 text-navy-500 hover:bg-black/5 hover:text-navy-800"
        >
          <EyeOff size={14} />
        </button>
      </div>
    </div>
  );
}

/** Full dedicated /admin/recommendations page. */
export default function AdminRecommendations() {
  const [loading, setLoading] = useState(true);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [analysis, setAnalysis] = useState({ score: 100, counts: { total: 0, critical: 0, warning: 0, opportunity: 0, info: 0 }, items: [] });
  const [category, setCategory] = useState("all");
  const [showDismissed, setShowDismissed] = useState(false);
  const [dismissed, setDismissed] = useState(() => loadDismissedRecs());

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const t = await fetchAdminTelemetry({ force });
      setFetchedAt(t.fetchedAt);
      setAnalysis(buildAdminRecommendations(t));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(false); }, [load]);

  const { busyId, runQuickAction } = useRecommendationRunner(() => load(true));

  const toggleDismiss = (id) => {
    const next = dismissed.includes(id)
      ? dismissed.filter((x) => x !== id)
      : [...dismissed, id];
    setDismissed(next);
    saveDismissedRecs(next);
  };

  const restoreAll = () => {
    setDismissed([]);
    saveDismissedRecs([]);
  };

  const filtered = useMemo(() => {
    return analysis.items.filter((i) => {
      if (category !== "all" && i.category !== category) return false;
      if (!showDismissed && dismissed.includes(i.id)) return false;
      return true;
    });
  }, [analysis.items, category, showDismissed, dismissed]);

  const scoreTone = analysis.score >= 80 ? "green" : analysis.score >= 55 ? "amber" : "red";

  return (
    <>
      <PageHeader
        title="Smart Recommendations"
        subtitle={fetchedAt ? `Live operational, pricing, and liquidity diagnostics · updated ${relTime(fetchedAt)}` : "Live operational, pricing, and liquidity diagnostics"}
        actions={
          <div className="flex items-center gap-2">
            {dismissed.length > 0 && (
              <Button variant="outline" size="sm" icon={RotateCcw} onClick={restoreAll}>
                Restore ({dismissed.length})
              </Button>
            )}
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={() => load(true)}>
              Re-scan platform
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardBody className="flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-navy-500">Platform health</span>
              <Badge tone={scoreTone}>{analysis.score >= 80 ? "Strong" : analysis.score >= 55 ? "Fair" : "Needs attention"}</Badge>
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-navy-900">{loading ? "…" : `${analysis.score}%`}</p>
            <Progress value={analysis.score} tone={scoreTone} className="mt-2.5" />
          </CardBody>
        </Card>
        <StatCard label="Critical / Warnings" value={loading ? "…" : String(analysis.counts.critical + analysis.counts.warning)} icon={AlertTriangle} tone={analysis.counts.critical > 0 ? "red" : "amber"} />
        <StatCard label="Growth & Margin" value={loading ? "…" : String(analysis.counts.opportunity)} icon={TrendingUp} tone="green" />
        <StatCard label="System Tips" value={loading ? "…" : String(analysis.counts.info)} icon={Sparkles} tone="brand" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={category}
          onChange={setCategory}
          tabs={[
            { id: "all", label: "All" },
            { id: "liquidity", label: "Liquidity" },
            { id: "pricing", label: "Pricing" },
            { id: "operations", label: "Operations" },
            { id: "growth", label: "Growth" },
            { id: "security", label: "Security" },
          ]}
        />
        {dismissed.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setShowDismissed((v) => !v)}>
            {showDismissed ? "Hide dismissed" : `Show dismissed (${dismissed.length})`}
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Card key={n}><CardBody className="h-28 animate-pulse bg-surface-muted/50" /></Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody className="py-12 text-center">
            <CheckCircle2 size={32} className="mx-auto text-emerald-600" />
            <p className="mt-3 text-base font-semibold text-navy-900">Everything looks healthy here</p>
            <p className="mt-1 text-sm text-navy-600">No active recommendations match this filter right now.</p>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => {
            const meta = SEV_META[rec.severity] || SEV_META.info;
            const Icon = CAT_ICON[rec.category] || Sparkles;
            const isDismissed = dismissed.includes(rec.id);
            return (
              <Card key={rec.id} className={cn("transition-opacity", isDismissed && "opacity-60")}>
                <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <span className={cn("mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border", meta.ring)}>
                      <Icon size={18} className="text-navy-800" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <Badge tone="navy">{rec.category}</Badge>
                        {rec.metric && <span className="font-mono text-xs text-navy-500">{rec.metric}</span>}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-navy-900">{rec.title}</h3>
                      <p className="mt-0.5 text-sm text-navy-600">{rec.summary}</p>
                      {rec.impact && (
                        <p className="mt-1.5 text-xs font-medium text-brand-700">Expected impact: {rec.impact}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <div className="flex items-center gap-2">
                      {rec.action?.quickAction ? (
                        <Button size="sm" icon={Zap} loading={busyId === rec.id} onClick={() => runQuickAction(rec)}>
                          {rec.action.label}
                        </Button>
                      ) : rec.action?.to ? (
                        <Button as={Link} to={rec.action.to} size="sm" iconRight={ArrowRight}>
                          {rec.action.label}
                        </Button>
                      ) : null}
                      {rec.secondaryAction?.to && (
                        <Button as={Link} to={rec.secondaryAction.to} size="sm" variant="outline">
                          {rec.secondaryAction.label}
                        </Button>
                      )}
                    </div>
                    <Button size="sm" variant="ghost" icon={isDismissed ? RotateCcw : EyeOff} onClick={() => toggleDismiss(rec.id)}>
                      {isDismissed ? "Restore" : "Dismiss"}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
