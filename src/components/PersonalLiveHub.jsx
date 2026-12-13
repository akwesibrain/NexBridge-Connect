// Live endpoint-powered hub for Personal Accounts.
// Connects directly to all 16 smmlockedin.com API v2 actions via reseller-proxy:
// - SMS: sms_services (181+ apps), sms_countries (191+ countries, in_stock/score/success_rate/avg_seconds/best), sms_buy (auto_retry=1), sms_status (retry_id), sms_cancel
// - Email: email_domains (160+ domains, stock/in_stock), email_buy, email_status, email_cancel
// - Digital Store: 80+ live Package & Premium Subscription offers (Prime Video, Canva Pro, AI, RDP, Monetized channels)
// - SMM Growth: 2,400+ live services grouped by platform with Hide-Slow toggle, Favorites, drip-feed & special fields
// - Order Controls: Batch status/statusMany, refill, refill_status, cancel
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Zap, Smartphone, Mail, TrendingUp, ListChecks, Search, RefreshCw, Copy, Check,
  RotateCcw, X, Sparkles, ArrowRight, Globe2, Inbox, ShieldCheck, Loader2, ShoppingBag, Star, Send,
} from "lucide-react";
import { Card, CardBody } from "./ui/Card";
import Button from "./ui/Button";
import Badge from "./ui/Badge";
import Modal from "./ui/Modal";
import Skeleton from "./ui/Skeleton";
import { Field, Input, Select, Textarea, Toggle } from "./ui/Field";
import ServiceLogo, { ServiceLogoBackdrop } from "./ServiceLogo";
import { useToast } from "./ui/Toast.jsx";
import { useAuth } from "../lib/auth.jsx";
import {
  smm, sms, email as emailApi,
  sellPrice, quoteSmm, useResellerSettings, useHistory,
} from "../services/provider";
import { sendSms } from "../services/smsGateway";
import { TYPE_FIELDS, EMAIL_SITE_SUGGESTIONS } from "../data/resellerMock";
import {
  decodeHtml, isSlowCategory, isDigitalStoreItem, digitalStoreGroup, parseStoreProduct,
  PLATFORM_FILTERS, matchesPlatform, EXTRA_FIELD_META, loadFavorites, saveFavorites,
} from "../lib/catalogHelpers";
import { fmtGhs, fmtInt, relTime, smsSegments } from "../lib/format";
import { cn } from "../lib/cn";

const POPULAR_SMS_ORDER = ["tg", "wa", "ig", "tt", "ds", "fb", "go", "tw", "oi", "am", "nf", "ub"];
const POPULAR_SITES = EMAIL_SITE_SUGGESTIONS.slice(0, 6);
const FINAL_VERIFY = new Set(["received", "refunded", "cancelled", "failed"]);
const ACTIVE_SMM = new Set(["Pending", "In progress", "Processing"]);

function fmtWait(s) {
  if (s == null) return "—";
  const n = Number(s);
  return n < 60 ? `~${n}s` : `~${Math.floor(n / 60)}m ${String(n % 60).padStart(2, "0")}s`;
}

// ── Inline Live Verification Card (polls sms_status / email_status every 5s) ──
function LiveVerifyBanner({ kind, initial, onClose }) {
  const toast = useToast();
  const [order, setOrder] = useState(initial);
  const [cancelling, setCancelling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const orderRef = useRef(order);
  orderRef.current = order;

  const isFinal = FINAL_VERIFY.has(order.status);

  useEffect(() => {
    if (isFinal) return undefined;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [isFinal]);

  useEffect(() => {
    if (isFinal) return undefined;
    let alive = true;
    const api = kind === "sms" ? sms : emailApi;
    const poll = async () => {
      const cur = orderRef.current;
      if (!alive || FINAL_VERIFY.has(cur.status)) return;
      const res = await api.status(cur.id);
      if (!alive || !res || res.error) return;
      if (kind === "sms" && res.retry_id) {
        const nextRes = await sms.status(res.retry_id);
        if (!alive) return;
        setOrder((prev) => ({
          ...prev,
          id: res.retry_id,
          address: nextRes?.number || prev.address,
          status: nextRes?.status || "waiting",
          code: nextRes?.code || null,
          text: nextRes?.text ?? nextRes?.sms ?? null,
          expires_at: nextRes?.expires_at || prev.expires_at,
          attempt: (prev.attempt || 1) + 1,
        }));
        toast.info(`Auto-retry switched to a new number (#${res.retry_id})`);
        return;
      }
      const nextText = res.text ?? (kind === "sms" ? res.sms : res.message) ?? null;
      setOrder((prev) => ({
        ...prev,
        status: res.status || prev.status,
        code: res.code ?? prev.code,
        text: nextText ?? prev.text,
        address: (kind === "sms" ? res.number : res.email) || prev.address,
        expires_at: res.expires_at || prev.expires_at,
      }));
      if (res.status === "received" && res.code) {
        toast.success(`Verification code received: ${res.code}`);
      }
    };
    const timer = setInterval(poll, 5000);
    return () => { alive = false; clearInterval(timer); };
  }, [isFinal, kind, toast]);

  const elapsed = nowMs - (order.created_ms || Date.now());
  const cancelLocked = kind === "sms" && elapsed < 120_000;
  const lockLeft = Math.max(0, Math.ceil((120_000 - elapsed) / 1000));

  const handleCancel = async () => {
    setCancelling(true);
    const api = kind === "sms" ? sms : emailApi;
    const res = await api.cancel(order.id);
    setCancelling(false);
    if (res?.error) return toast.error(res.error);
    setOrder((prev) => ({ ...prev, status: "cancelled" }));
    toast.success("Order cancelled and refunded to your GHS wallet");
  };

  const copyVal = (val, label) => {
    navigator.clipboard?.writeText(String(val));
    setCopied(true);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge status={order.status} />
          <span className="text-sm font-semibold text-navy-900">{order.title}</span>
          <span className="font-mono text-xs text-navy-500">#{order.id}</span>
          {order.attempt > 1 && <Badge tone="amber">Retry #{order.attempt}</Badge>}
        </div>
        <div className="flex items-center gap-2">
          {!isFinal && (
            <Button size="sm" variant="outline" disabled={cancelLocked} loading={cancelling} onClick={handleCancel}>
              {cancelLocked ? `Cancel (${lockLeft}s)` : "Cancel & refund"}
            </Button>
          )}
          <button type="button" onClick={onClose} className="rounded p-1 text-navy-400 hover:bg-black/5 hover:text-navy-700" aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-navy-400">
            {kind === "sms" ? "Foreign number" : "Disposable email"}
          </p>
          <p className="truncate font-mono text-base font-bold text-navy-900">{order.address}</p>
        </div>
        <Button size="sm" variant="outline" icon={copied ? Check : Copy} onClick={() => copyVal(order.address, kind === "sms" ? "Number" : "Email")}>
          Copy
        </Button>
      </div>

      {order.code ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Verification code received</p>
            <p className="font-mono text-xl font-bold tracking-wider text-emerald-900">{order.code}</p>
            {order.text && <p className="mt-0.5 text-xs text-emerald-800">{order.text}</p>}
          </div>
          <Button size="sm" icon={Copy} onClick={() => copyVal(order.code, "Code")}>Copy code</Button>
        </div>
      ) : !isFinal ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-navy-600">
          <Loader2 size={13} className="animate-spin text-brand-600" />
          Polling <code className="font-mono">{kind === "sms" ? "sms_status" : "email_status"}</code> every 5s… Auto-refunds if no code arrives.
        </p>
      ) : null}
    </div>
  );
}

// ── Main 5-Tab Live Personal Hub ─────────────────────────────────────────────
export default function PersonalLiveHub({ cash }) {
  const toast = useToast();
  const { user } = useAuth();
  useResellerSettings();

  const [tab, setTab] = useState("sms");

  // Favorites (user-scoped localStorage)
  const [smsFavs, setSmsFavs] = useState(() => loadFavorites(user?.id, "sms"));
  const [smmFavs, setSmmFavs] = useState(() => loadFavorites(user?.id, "smm"));

  const toggleSmsFav = (e, code) => {
    e.stopPropagation();
    const next = smsFavs.includes(code) ? smsFavs.filter((x) => x !== code) : [...smsFavs, code];
    setSmsFavs(next);
    saveFavorites(user?.id, "sms", next);
  };

  const toggleSmmFav = (id) => {
    const key = String(id);
    const next = smmFavs.includes(key) ? smmFavs.filter((x) => x !== key) : [...smmFavs, key];
    setSmmFavs(next);
    saveFavorites(user?.id, "smm", next);
  };

  // SMS Numbers live state
  const [smsServices, setSmsServices] = useState(null);
  const [smsSearch, setSmsSearch] = useState("");
  const [selectedSmsSvc, setSelectedSmsSvc] = useState(null);
  const [smsCountries, setSmsCountries] = useState([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [autoRetry, setAutoRetry] = useState(true);
  const [buyingSms, setBuyingSms] = useState(null);
  const [activeSms, setActiveSms] = useState(null);

  // Email Codes live state
  const [emailSite, setEmailSite] = useState("discord.com");
  const [emailSearched, setEmailSearched] = useState("");
  const [emailDomains, setEmailDomains] = useState([]);
  const [emailLoading, setEmailLoading] = useState(false);
  const [buyingEmail, setBuyingEmail] = useState(null);
  const [activeEmail, setActiveEmail] = useState(null);

  // SMM & Digital Store live catalog (shared fetch)
  const [smmServices, setSmmServices] = useState(null);
  const [platform, setPlatform] = useState("all");
  const [hideSlow, setHideSlow] = useState(true);
  const [smmFavOnly, setSmmFavOnly] = useState(false);
  const [smmSearch, setSmmSearch] = useState("");
  const [smmSvcId, setSmmSvcId] = useState("");
  const [smmLink, setSmmLink] = useState("");
  const [smmQty, setSmmQty] = useState("1000");
  const [smmDrip, setSmmDrip] = useState(false);
  const [smmRuns, setSmmRuns] = useState("2");
  const [smmInterval, setSmmInterval] = useState("60");
  const [smmExtra, setSmmExtra] = useState({});
  const [placingSmm, setPlacingSmm] = useState(false);

  // Digital Store quick buy modal
  const [storeSearch, setStoreSearch] = useState("");
  const [storeBuyItem, setStoreBuyItem] = useState(null);
  const [storeDelivery, setStoreDelivery] = useState("");
  const [storeSubmitting, setStoreSubmitting] = useState(false);

  // Live TxtConnect Quick SMS state
  const [qsPhone, setQsPhone] = useState("");
  const [qsSender, setQsSender] = useState("NexBridge");
  const [qsMessage, setQsMessage] = useState("");
  const [qsSending, setQsSending] = useState(false);

  // Order Controls state
  const smmHist = useHistory("smm");
  const smsHist = useHistory("sms");
  const emailHist = useHistory("email");
  const refillHist = useHistory("refills");
  const [syncingAll, setSyncingAll] = useState(false);
  const [busyOrder, setBusyOrder] = useState(null);

  // Fetch live SMS services when SMS tab is opened
  useEffect(() => {
    if (tab !== "sms" || smsServices !== null) return;
    let alive = true;
    sms.services().then((res) => {
      if (!alive) return;
      const list = Array.isArray(res) ? res : [];
      setSmsServices(list);
      const first =
        list.find((s) => smsFavs.includes(s.service)) ||
        list.find((s) => s.service === "tg") ||
        list.find((s) => s.service === "wa") ||
        list[0] ||
        null;
      if (first) loadSmsCountries(first);
    });
    return () => { alive = false; };
  }, [tab, smsServices]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadSmsCountries = useCallback(async (svc) => {
    setSelectedSmsSvc(svc);
    setCountriesLoading(true);
    const res = await sms.countries(svc.service);
    setCountriesLoading(false);
    if (!Array.isArray(res)) {
      setSmsCountries([]);
      if (res?.error) toast.error(res.error);
      return;
    }
    const normalized = res
      .map((c) => {
        const stockNum = c.stock ?? c.count;
        const inStock = c.in_stock !== undefined ? Boolean(c.in_stock) : Number(stockNum || 0) > 0;
        return { ...c, sell: sellPrice(c.price, "sms"), stockNum, inStock };
      })
      .sort((a, b) => Number(b.best || 0) - Number(a.best || 0) || Number(b.inStock) - Number(a.inStock) || (Number(b.score || 0) - Number(a.score || 0)));
    setSmsCountries(normalized);
  }, [toast]);

  const visibleSmsServices = useMemo(() => {
    if (!smsServices) return [];
    const q = smsSearch.trim().toLowerCase();
    const filtered = q
      ? smsServices.filter((s) => String(s.name || "").toLowerCase().includes(q) || String(s.service || "").toLowerCase().includes(q))
      : smsServices;
    const sorted = [...filtered].sort((a, b) => {
      const fa = smsFavs.includes(a.service) ? 0 : 1;
      const fb = smsFavs.includes(b.service) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      const ia = POPULAR_SMS_ORDER.indexOf(a.service);
      const ib = POPULAR_SMS_ORDER.indexOf(b.service);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return sorted.slice(0, q ? 12 : 10);
  }, [smsServices, smsSearch, smsFavs]);

  const handleBuySms = async (countryRow) => {
    if (!selectedSmsSvc) return;
    if (cash < countryRow.sell) {
      return toast.error(`Need ${fmtGhs(countryRow.sell)} in your GHS wallet. Top up first.`);
    }
    setBuyingSms(countryRow.country);
    const res = await sms.buy({
      service: selectedSmsSvc.service,
      country: countryRow.country,
      auto_retry: autoRetry ? 1 : 0,
    });
    setBuyingSms(null);
    if (res?.error) return toast.error(res.error);
    setActiveSms({
      id: res.id,
      address: res.number,
      title: `${selectedSmsSvc.name} · ${countryRow.name}`,
      status: res.status || "waiting",
      code: null,
      text: null,
      expires_at: res.expires_at,
      created_ms: Date.now(),
      attempt: 1,
    });
    toast.success(`Number ready: ${res.number}`);
  };

  // Fetch live Email domains
  const loadEmailDomains = useCallback(async (siteOverride) => {
    const clean = String(siteOverride ?? emailSite).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
    if (!clean) return toast.error("Enter a website, e.g. discord.com");
    setEmailSite(clean);
    setEmailLoading(true);
    const res = await emailApi.domains(clean);
    setEmailLoading(false);
    if (!Array.isArray(res)) {
      setEmailDomains([]);
      if (res?.error) toast.error(res.error);
      return;
    }
    setEmailSearched(clean);
    setEmailDomains(
      res
        .map((d) => {
          const stockNum = d.stock ?? d.count;
          const inStock = d.in_stock !== undefined ? Boolean(d.in_stock) : Number(stockNum || 0) > 0;
          return { ...d, sell: sellPrice(d.price, "email"), stockNum, inStock };
        })
        .sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.sell - b.sell)
    );
  }, [emailSite, toast]);

  useEffect(() => {
    if (tab === "email" && !emailSearched && !emailLoading) {
      loadEmailDomains("discord.com");
    }
  }, [tab, emailSearched, emailLoading, loadEmailDomains]);

  const handleBuyEmail = async (d) => {
    if (cash < d.sell) return toast.error(`Need ${fmtGhs(d.sell)} in your GHS wallet. Top up first.`);
    setBuyingEmail(d.domain);
    const res = await emailApi.buy({ site: emailSearched, domain: d.domain });
    setBuyingEmail(null);
    if (res?.error) return toast.error(res.error);
    setActiveEmail({
      id: res.id,
      address: res.email,
      title: `${emailSearched} (@${d.domain})`,
      status: res.status || "waiting",
      code: null,
      text: null,
      expires_at: res.expires_at,
      created_ms: Date.now(),
    });
    toast.success(`Inbox ready: ${res.email}`);
  };

  // Fetch live SMM + Digital Store services when either tab is opened
  useEffect(() => {
    if ((tab !== "smm" && tab !== "store") || smmServices !== null) return;
    let alive = true;
    smm.services().then((res) => {
      if (!alive) return;
      const list = Array.isArray(res)
        ? res.map((s) => ({ ...s, cleanName: decodeHtml(s.name), cleanCategory: decodeHtml(s.category) }))
        : [];
      setSmmServices(list);
      const firstGood = list.find((s) => !isSlowCategory(s.category) && !isDigitalStoreItem(s)) || list[0];
      if (firstGood) {
        setSmmSvcId(String(firstGood.service));
        setSmmQty(String(Math.max(Number(firstGood.min || 50), 100)));
      }
    });
    return () => { alive = false; };
  }, [tab, smmServices]);

  const digitalStoreItems = useMemo(() => {
    if (!smmServices) return [];
    const q = storeSearch.trim().toLowerCase();
    return smmServices
      .filter(isDigitalStoreItem)
      .map((s) => ({ ...s, ...parseStoreProduct(s), storeGroup: digitalStoreGroup(s), sell: sellPrice(s.rate, s.category) }))
      .filter((s) => !q || s.title.toLowerCase().includes(q) || s.cleanName.toLowerCase().includes(q) || s.storeGroup.toLowerCase().includes(q) || s.cleanCategory.toLowerCase().includes(q));
  }, [smmServices, storeSearch]);

  const filteredSmmServices = useMemo(() => {
    if (!smmServices) return [];
    const q = smmSearch.trim().toLowerCase();
    return smmServices.filter((s) => {
      if (hideSlow && isSlowCategory(s.category)) return false;
      if (smmFavOnly && !smmFavs.includes(String(s.service))) return false;
      if (!matchesPlatform(s, platform)) return false;
      if (!q) return true;
      return s.cleanName.toLowerCase().includes(q) || s.cleanCategory.toLowerCase().includes(q) || String(s.service).includes(q);
    });
  }, [smmServices, hideSlow, smmFavOnly, smmFavs, platform, smmSearch]);

  const selectedSmmSvc = useMemo(
    () => filteredSmmServices.find((s) => String(s.service) === String(smmSvcId)) || filteredSmmServices[0] || null,
    [filteredSmmServices, smmSvcId]
  );

  const smmSpecialKeys = useMemo(() => {
    if (!selectedSmmSvc) return [];
    const fields = TYPE_FIELDS[selectedSmmSvc.type] || ["link", "quantity"];
    return fields.filter((k) => k !== "link" && k !== "quantity" && EXTRA_FIELD_META[k]);
  }, [selectedSmmSvc]);

  const effectiveQty = useMemo(() => {
    if (selectedSmmSvc?.type === "Package") return Number(selectedSmmSvc.min || 1);
    const listKey = smmSpecialKeys.find((k) => EXTRA_FIELD_META[k]?.countsQty);
    if (listKey) {
      return String(smmExtra[listKey] || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).length;
    }
    return Number(smmQty) || 0;
  }, [selectedSmmSvc, smmSpecialKeys, smmExtra, smmQty]);

  const smmQuote = useMemo(
    () => quoteSmm(selectedSmmSvc, effectiveQty, smmDrip ? Math.max(1, Number(smmRuns) || 1) : 1),
    [selectedSmmSvc, effectiveQty, smmDrip, smmRuns]
  );

  const handlePlaceSmm = async (e) => {
    e.preventDefault();
    if (!selectedSmmSvc) return toast.error("Select a service first");
    if (!smmLink.trim()) return toast.error("Enter the target link or profile URL");
    const min = Number(selectedSmmSvc.min || 1);
    const max = Number(selectedSmmSvc.max || 1_000_000);
    if (selectedSmmSvc.type !== "Package" && (effectiveQty < min || effectiveQty > max)) {
      return toast.error(`Quantity must be between ${fmtInt(min)} and ${fmtInt(max)}`);
    }
    if (cash < smmQuote.sell) {
      return toast.error(`Order costs ${fmtGhs(smmQuote.sell)} and your wallet has ${fmtGhs(cash)}. Top up first.`);
    }
    const payload = {
      service: selectedSmmSvc.service,
      link: smmLink.trim(),
      quantity: effectiveQty,
      ...(smmDrip ? { runs: Number(smmRuns) || 2, interval: Number(smmInterval) || 60 } : {}),
    };
    for (const key of smmSpecialKeys) {
      const val = String(smmExtra[key] || "").trim();
      if (!val) return toast.error(`Please enter ${EXTRA_FIELD_META[key].label}`);
      payload[key] = val;
    }
    setPlacingSmm(true);
    const res = await smm.add(payload);
    setPlacingSmm(false);
    if (res?.error) return toast.error(res.error);
    toast.success(`SMM order #${res.order} placed (${fmtGhs(smmQuote.sell)})`);
    setSmmLink("");
    setSmmExtra({});
  };

  const handleBuyStoreItem = async () => {
    if (!storeBuyItem) return;
    if (!storeDelivery.trim()) return toast.error("Enter delivery WhatsApp number, email, or account link");
    if (cash < storeBuyItem.sell) {
      return toast.error(`Package costs ${fmtGhs(storeBuyItem.sell)} and your wallet has ${fmtGhs(cash)}. Top up first.`);
    }
    setStoreSubmitting(true);
    const res = await smm.add({
      service: storeBuyItem.service,
      link: storeDelivery.trim(),
      quantity: Number(storeBuyItem.min || 1),
    });
    setStoreSubmitting(false);
    if (res?.error) return toast.error(res.error);
    toast.success(`Order #${res.order} placed for ${storeBuyItem.cleanName.slice(0, 48)}`);
    setStoreBuyItem(null);
    setStoreDelivery("");
  };

  // Batch sync all active orders (SMM + SMS + Email + Refills)
  const syncAllActive = async () => {
    setSyncingAll(true);
    try {
      const activeSmmIds = smmHist.filter((o) => ACTIVE_SMM.has(o.status)).map((o) => o.order).slice(0, 100);
      const waitingSmsIds = smsHist.filter((o) => o.status === "waiting").map((o) => o.id).slice(0, 50);
      const waitingEmailIds = emailHist.filter((o) => o.status === "waiting").map((o) => o.id).slice(0, 50);
      const openRefillIds = refillHist.filter((r) => !["Completed", "Rejected"].includes(r.status)).map((r) => r.refill).slice(0, 50);

      await Promise.all([
        activeSmmIds.length ? smm.statusMany(activeSmmIds) : null,
        waitingSmsIds.length ? sms.statusMany(waitingSmsIds) : null,
        waitingEmailIds.length ? emailApi.statusMany(waitingEmailIds) : null,
        openRefillIds.length ? smm.refillStatus(openRefillIds) : null,
      ]);
      toast.success("Synced live statuses from provider");
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSmmRefill = async (orderId) => {
    setBusyOrder(`refill-${orderId}`);
    const res = await smm.refill(orderId);
    setBusyOrder(null);
    if (res?.error) return toast.error(res.error);
    toast.success(`Refill #${res.refill || ""} requested for order #${orderId}`);
  };

  const handleSmmCancel = async (orderId) => {
    setBusyOrder(`cancel-${orderId}`);
    const res = await smm.cancel([orderId]);
    setBusyOrder(null);
    const first = Array.isArray(res) ? res[0] : res;
    if (first?.error || first?.cancel?.error) {
      return toast.error(first?.error || first?.cancel?.error || "Could not cancel order");
    }
    toast.success(`Cancel request sent for order #${orderId}`);
  };

  const handleSendQuickSms = async (e) => {
    e.preventDefault();
    const raw = qsPhone.replace(/\s+/g, "").trim();
    if (!raw) return toast.error("Enter a recipient phone number (e.g. +23324XXXXXXX)");
    if (!qsMessage.trim()) return toast.error("Type your SMS message");
    const to = raw.startsWith("+") ? raw.slice(1) : raw.startsWith("0") ? `233${raw.slice(1)}` : raw;
    const sender = (qsSender.trim() || "NexBridge").slice(0, 11);
    setQsSending(true);
    const res = await sendSms({ to, from: sender, sms: qsMessage.trim() });
    setQsSending(false);
    if (res?.error) return toast.error(res.error);
    toast.success(`Live SMS sent via TxtConnect${res?.messageId ? ` · ID ${res.messageId}` : ""}`);
    setQsPhone("");
    setQsMessage("");
  };

  const qsSeg = smsSegments(qsMessage);

  const activeTotalCount =
    smmHist.filter((o) => ACTIVE_SMM.has(o.status)).length +
    smsHist.filter((o) => o.status === "waiting").length +
    emailHist.filter((o) => o.status === "waiting").length;

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <Zap size={16} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-navy-900">Personal Live Hub</p>
              <Badge tone="green">Synced · Live API</Badge>
            </div>
            <p className="text-xs text-navy-500">181 SMS apps · 160 email domains · 80+ digital subscriptions · 2,400+ social growth services</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-surface-muted p-1">
          {[
            { id: "sms", label: "SMS Numbers", icon: Smartphone },
            { id: "email", label: "Email Codes", icon: Mail },
            { id: "store", label: "Digital Store", icon: ShoppingBag },
            { id: "smm", label: "SMM Growth", icon: TrendingUp },
            { id: "quicksms", label: "Quick SMS", icon: Send },
            { id: "orders", label: activeTotalCount ? `Orders (${activeTotalCount})` : "Order Controls", icon: ListChecks },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                tab === t.id ? "bg-white text-navy-900 shadow-card" : "text-navy-500 hover:text-navy-800"
              )}
            >
              <t.icon size={13} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <CardBody className="py-4">
        {/* ── TAB 1: LIVE SMS NUMBERS ────────────────────────────────────── */}
        {tab === "sms" && (
          <div>
            {activeSms && <LiveVerifyBanner kind="sms" initial={activeSms} onClose={() => setActiveSms(null)} />}

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <Input
                  value={smsSearch}
                  onChange={(e) => setSmsSearch(e.target.value)}
                  placeholder={`Search ${smsServices ? smsServices.length : 181} live SMS apps…`}
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-navy-600">
                  <Toggle checked={autoRetry} onChange={setAutoRetry} label="Auto-retry best country" />
                  <span>Auto-retry (max 3 tries)</span>
                </div>
                <Button as={Link} to="/app/verify/sms" size="sm" variant="ghost" iconRight={ArrowRight}>Full page</Button>
              </div>
            </div>

            {smsServices === null ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="h-12 rounded-xl" />)}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {visibleSmsServices.map((s) => {
                  const on = selectedSmsSvc?.service === s.service;
                  const fav = smsFavs.includes(s.service);
                  return (
                    <div
                      key={s.service}
                      role="button"
                      tabIndex={0}
                      onClick={() => loadSmsCountries(s)}
                      onKeyDown={(e) => e.key === "Enter" && loadSmsCountries(s)}
                      className={cn(
                        "group flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition",
                        on ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-600/40" : "border-line bg-white hover:border-brand-300 hover:bg-surface-muted/60"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ServiceLogo service={s.service} name={s.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-navy-900">{s.name}</p>
                          <p className="font-mono text-[10px] uppercase text-navy-400">{s.service}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => toggleSmsFav(e, s.service)}
                        aria-label="Star app"
                        className={cn("shrink-0 rounded p-0.5 transition", fav ? "text-amber-500" : "text-navy-300 opacity-0 group-hover:opacity-100 hover:text-navy-600")}
                      >
                        <Star size={12} className={fav ? "fill-amber-400" : ""} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Countries for Selected Service */}
            {selectedSmsSvc && (
              <div className="mt-4 rounded-xl border border-line bg-surface-muted/40 p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ServiceLogo service={selectedSmsSvc.service} name={selectedSmsSvc.name} size="sm" />
                    <p className="text-xs font-semibold text-navy-900">
                      Live countries for {selectedSmsSvc.name} ({smsCountries.length})
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" icon={RefreshCw} loading={countriesLoading} onClick={() => loadSmsCountries(selectedSmsSvc)}>
                    Refresh rates
                  </Button>
                </div>

                {countriesLoading ? (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {[1, 2, 3].map((n) => <Skeleton key={n} className="h-16 rounded-xl" />)}
                  </div>
                ) : smsCountries.length === 0 ? (
                  <p className="py-4 text-center text-xs text-navy-500">No countries currently available for {selectedSmsSvc.name}.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {smsCountries.slice(0, 6).map((c) => (
                      <div key={c.country} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold uppercase text-navy-500">{c.country}</span>
                            <span className="truncate text-xs font-semibold text-navy-900">{c.name}</span>
                            {c.best && <Badge tone="blue"><Sparkles size={10} /> Best</Badge>}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-navy-500">
                            {fmtGhs(c.sell)}
                            {c.success_rate != null ? ` · ${c.success_rate}%` : ""}
                            {c.avg_seconds != null ? ` · ${fmtWait(c.avg_seconds)}` : ""}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          disabled={!c.inStock || (buyingSms && buyingSms !== c.country)}
                          loading={buyingSms === c.country}
                          onClick={() => handleBuySms(c)}
                        >
                          {c.inStock ? "Buy" : "Out"}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: LIVE EMAIL CODES ────────────────────────────────────── */}
        {tab === "email" && (
          <div>
            {activeEmail && <LiveVerifyBanner kind="email" initial={activeEmail} onClose={() => setActiveEmail(null)} />}

            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => { e.preventDefault(); loadEmailDomains(); }}
            >
              <div className="relative flex-1">
                <Globe2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <Input
                  value={emailSite}
                  onChange={(e) => setEmailSite(e.target.value)}
                  placeholder="Enter website (e.g. discord.com, instagram.com)"
                  className="h-9 pl-8 font-mono text-xs"
                />
              </div>
              <Button type="submit" size="sm" loading={emailLoading} icon={Search}>Check live domains</Button>
              <Button as={Link} to="/app/verify/email" size="sm" variant="ghost" iconRight={ArrowRight}>Full page</Button>
            </form>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {POPULAR_SITES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => loadEmailDomains(s)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition",
                    emailSearched === s ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white text-navy-600 hover:bg-surface-muted"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="mt-4">
              {emailLoading ? (
                <div className="grid gap-2 sm:grid-cols-3">
                  {[1, 2, 3].map((n) => <Skeleton key={n} className="h-14 rounded-xl" />)}
                </div>
              ) : emailDomains.length === 0 ? (
                <p className="rounded-xl border border-line bg-surface-muted/40 py-6 text-center text-xs text-navy-500">
                  No disposable email domains found for <span className="font-mono font-semibold">{emailSearched || emailSite}</span>.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {emailDomains.slice(0, 6).map((d) => (
                    <div key={d.domain} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-muted text-navy-600">
                          <Inbox size={14} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-semibold text-navy-900">@{d.domain}</p>
                          <p className="font-mono text-[11px] text-navy-500">
                            {fmtGhs(d.sell)} · {d.inStock ? (d.stockNum != null ? `${fmtInt(d.stockNum)} in stock` : "In stock") : "Sold out"}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        disabled={!d.inStock || (buyingEmail && buyingEmail !== d.domain)}
                        loading={buyingEmail === d.domain}
                        onClick={() => handleBuyEmail(d)}
                      >
                        {d.inStock ? "Get" : "Out"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-navy-500">
                <ShieldCheck size={12} /> Automatic refund to your GHS wallet if no verification email arrives before expiry.
              </p>
            </div>
          </div>
        )}

        {/* ── TAB 3: DIGITAL STORE & PREMIUM SUBSCRIPTIONS ───────────────── */}
        {tab === "store" && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <Input
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Search Prime Video, Canva Pro, AI, RDP…"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <Button as={Link} to="/app/store" size="sm" variant="outline" iconRight={ArrowRight}>
                Open full Digital Store ({digitalStoreItems.length})
              </Button>
            </div>

            {smmServices === null ? (
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => <Skeleton key={n} className="h-28 rounded-xl" />)}
              </div>
            ) : digitalStoreItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-navy-500">No digital store items match your search.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {digitalStoreItems.slice(0, 6).map((item) => (
                  <div key={item.service} className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-3.5 transition hover:border-brand-300 hover:shadow-card">
                    <ServiceLogoBackdrop service={item.brandKey} name={item.title} fallbackIcon={ShoppingBag} />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="navy">{item.storeGroup}</Badge>
                        <span className="font-mono text-[10px] text-navy-400">#{item.service}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs font-semibold text-navy-900">{item.title}</p>
                    </div>
                    <div className="relative z-10 mt-3 flex items-center justify-between border-t border-line-soft pt-2.5">
                      <span className="font-mono text-sm font-bold text-navy-900">{fmtGhs(item.sell)}</span>
                      <Button size="sm" icon={ShoppingBag} onClick={() => { setStoreBuyItem(item); setStoreDelivery(""); }}>Buy</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: LIVE SMM GROWTH QUICK ORDER ─────────────────────────── */}
        {tab === "smm" && (
          <div>
            {smmServices === null ? (
              <div className="space-y-2.5">
                <Skeleton className="h-9 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : (
              <form onSubmit={handlePlaceSmm} className="space-y-3">
                {/* Platform Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {PLATFORM_FILTERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPlatform(p.id);
                        setSmmSvcId("");
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition",
                        platform === p.id
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-line bg-white text-navy-700 hover:border-brand-300 hover:bg-surface-muted"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 sm:min-w-[240px]">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                    <Input
                      value={smmSearch}
                      onChange={(e) => setSmmSearch(e.target.value)}
                      placeholder={`Search ${fmtInt(filteredSmmServices.length)} live services…`}
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-navy-600">
                    <Toggle checked={hideSlow} onChange={setHideSlow} label="Hide slow services" />
                    <span>Hide slow/broken</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={smmFavOnly ? "primary" : "outline"}
                    icon={Star}
                    onClick={() => setSmmFavOnly((v) => !v)}
                  >
                    Starred ({smmFavs.length})
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Select
                    className="h-9 flex-1 text-xs"
                    value={selectedSmmSvc ? String(selectedSmmSvc.service) : ""}
                    onChange={(e) => {
                      setSmmSvcId(e.target.value);
                      const found = filteredSmmServices.find((s) => String(s.service) === e.target.value);
                      if (found) setSmmQty(String(Math.max(Number(found.min || 50), 100)));
                      setSmmExtra({});
                    }}
                  >
                    {filteredSmmServices.slice(0, 150).map((s) => (
                      <option key={s.service} value={s.service}>
                        #{s.service} · {s.cleanName} ({fmtGhs(sellPrice(s.rate, s.category))}/1k · min {fmtInt(s.min)})
                      </option>
                    ))}
                  </Select>
                  {selectedSmmSvc && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={Star}
                      onClick={() => toggleSmmFav(selectedSmmSvc.service)}
                      aria-label="Star selected service"
                      className={smmFavs.includes(String(selectedSmmSvc.service)) ? "border-amber-300 bg-amber-50 text-amber-700" : ""}
                    >
                      {smmFavs.includes(String(selectedSmmSvc.service)) ? "Saved" : "Save"}
                    </Button>
                  )}
                </div>

                {selectedSmmSvc && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-navy-500">
                    <Badge tone="navy">{selectedSmmSvc.type}</Badge>
                    <span className="truncate font-medium text-navy-700">{selectedSmmSvc.cleanCategory}</span>
                    {selectedSmmSvc.refill && <Badge tone="green">Refill</Badge>}
                    {selectedSmmSvc.cancel && <Badge tone="green">Cancel</Badge>}
                    <span>· Min {fmtInt(selectedSmmSvc.min)} – Max {fmtInt(selectedSmmSvc.max)}</span>
                  </div>
                )}

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <Input
                    value={smmLink}
                    onChange={(e) => setSmmLink(e.target.value)}
                    placeholder="https://tiktok.com/@you or post URL"
                    className="h-9 text-xs sm:col-span-2"
                    required
                  />
                  <Input
                    type="number"
                    value={smmQty}
                    onChange={(e) => setSmmQty(e.target.value)}
                    disabled={selectedSmmSvc?.type === "Package" || smmSpecialKeys.some((k) => EXTRA_FIELD_META[k]?.countsQty)}
                    placeholder="Quantity"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                {smmSpecialKeys.map((key) => {
                  const meta = EXTRA_FIELD_META[key];
                  return (
                    <div key={key}>
                      <label className="mb-1 block text-xs font-medium text-navy-700">{meta.label}</label>
                      {meta.kind === "textarea" ? (
                        <Textarea
                          rows={3}
                          value={smmExtra[key] || ""}
                          onChange={(e) => setSmmExtra((prev) => ({ ...prev, [key]: e.target.value }))}
                          placeholder={meta.placeholder}
                          className="text-xs"
                        />
                      ) : (
                        <Input
                          value={smmExtra[key] || ""}
                          onChange={(e) => setSmmExtra((prev) => ({ ...prev, [key]: e.target.value }))}
                          placeholder={meta.placeholder}
                          className="h-9 text-xs"
                        />
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/50 px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs text-navy-700">
                      <Toggle checked={smmDrip} onChange={setSmmDrip} label="Drip-feed" />
                      <span>Drip-feed</span>
                    </div>
                    {smmDrip && (
                      <div className="flex items-center gap-2">
                        <Input type="number" min="2" value={smmRuns} onChange={(e) => setSmmRuns(e.target.value)} className="h-7 w-16 font-mono text-xs" aria-label="Runs" />
                        <span className="text-[11px] text-navy-500">runs every</span>
                        <Input type="number" min="5" value={smmInterval} onChange={(e) => setSmmInterval(e.target.value)} className="h-7 w-16 font-mono text-xs" aria-label="Interval minutes" />
                        <span className="text-[11px] text-navy-500">min</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">Total charge</p>
                      <p className="font-mono text-sm font-bold text-navy-900">{fmtGhs(smmQuote.sell)}</p>
                    </div>
                    <Button type="submit" size="sm" icon={TrendingUp} loading={placingSmm}>Place order</Button>
                    <Button as={Link} to="/app/growth" size="sm" variant="ghost" iconRight={ArrowRight}>Full catalog</Button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ── TAB 5: LIVE TXTCONNECT QUICK SMS ───────────────────────────── */}
        {tab === "quicksms" && (
          <form onSubmit={handleSendQuickSms} className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <Input
                value={qsPhone}
                onChange={(e) => setQsPhone(e.target.value)}
                placeholder="+233 24 000 0000"
                className="h-9 font-mono text-xs sm:col-span-2"
                required
              />
              <Input
                value={qsSender}
                onChange={(e) => setQsSender(e.target.value)}
                maxLength={11}
                placeholder="Sender ID (NexBridge)"
                className="h-9 font-mono text-xs"
              />
            </div>
            <Textarea
              rows={3}
              value={qsMessage}
              onChange={(e) => setQsMessage(e.target.value)}
              placeholder="Write your SMS message (sent live via TxtConnect Ghana gateway)…"
              className="text-xs"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/50 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-navy-600">
                <Badge tone="green">TxtConnect Live</Badge>
                <span>{qsSeg.length} chars · {qsSeg.segments} seg{qsSeg.segments === 1 ? "" : "s"}</span>
                <span className="font-mono font-semibold text-navy-900">Est. {fmtGhs(qsSeg.segments * 0.04)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button as={Link} to="/app/quick-sms" size="sm" variant="ghost" iconRight={ArrowRight}>Full composer</Button>
                <Button type="submit" size="sm" icon={Send} loading={qsSending}>Send live SMS</Button>
              </div>
            </div>
          </form>
        )}

        {/* ── TAB 6: LIVE ORDER CONTROLS (STATUS, REFILL, CANCEL) ────────── */}
        {tab === "orders" && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-navy-600">
                Refresh live status (<code className="font-mono">status</code>, <code className="font-mono">sms_status</code>, <code className="font-mono">email_status</code>, <code className="font-mono">refill_status</code>), request refills, or cancel eligible orders.
              </p>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" icon={RefreshCw} loading={syncingAll} onClick={syncAllActive}>
                  Sync all statuses
                </Button>
                <Button as={Link} to="/app/growth/orders" size="sm" variant="ghost" iconRight={ArrowRight}>All SMM orders</Button>
              </div>
            </div>

            {smmHist.length === 0 && smsHist.length === 0 && emailHist.length === 0 ? (
              <p className="rounded-xl border border-line bg-surface-muted/40 py-8 text-center text-xs text-navy-500">
                No orders yet. Buy an SMS number, disposable email, digital subscription, or SMM growth package from the tabs above.
              </p>
            ) : (
              <div className="divide-y divide-line-soft rounded-xl border border-line">
                {smmHist.slice(0, 5).map((o) => (
                  <div key={`smm-${o.order}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone="navy">SMM</Badge>
                        <span className="font-mono text-navy-500">#{o.order}</span>
                        <span className="truncate font-semibold text-navy-900">{o.name}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-navy-500">
                        Qty {fmtInt(o.quantity)} · Remains {fmtInt(o.remains || 0)} · {fmtGhs(o.sell)} · {relTime(o.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge status={o.status} />
                      <Button size="sm" variant="ghost" icon={RotateCcw} loading={busyOrder === `refill-${o.order}`} onClick={() => handleSmmRefill(o.order)}>
                        Refill
                      </Button>
                      {ACTIVE_SMM.has(o.status) && (
                        <Button size="sm" variant="ghost" loading={busyOrder === `cancel-${o.order}`} onClick={() => handleSmmCancel(o.order)}>
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {smsHist.slice(0, 3).map((o) => (
                  <div key={`sms-${o.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">SMS</Badge>
                        <span className="font-mono text-navy-500">#{o.id}</span>
                        <span className="truncate font-semibold text-navy-900">{o.service_name || o.service} ({o.country_name || o.country})</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-navy-500">
                        {o.number} {o.code ? `· Code: ${o.code}` : ""} · {fmtGhs(o.sell)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge status={o.status} />
                      {o.code && (
                        <Button size="sm" variant="outline" icon={Copy} onClick={() => { navigator.clipboard?.writeText(o.code); toast.success("Code copied"); }}>
                          {o.code}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {emailHist.slice(0, 3).map((o) => (
                  <div key={`em-${o.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge tone="green">Email</Badge>
                        <span className="font-mono text-navy-500">#{o.id}</span>
                        <span className="truncate font-semibold text-navy-900">{o.site}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-navy-500">
                        {o.email} {o.code ? `· Code: ${o.code}` : ""} · {fmtGhs(o.sell)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge status={o.status} />
                      {o.code && (
                        <Button size="sm" variant="outline" icon={Copy} onClick={() => { navigator.clipboard?.writeText(o.code); toast.success("Code copied"); }}>
                          {o.code}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardBody>

      {/* Quick Digital Store Purchase Modal */}
      <Modal
        open={Boolean(storeBuyItem)}
        onClose={() => !storeSubmitting && setStoreBuyItem(null)}
        title="Buy digital package"
        subtitle={storeBuyItem ? `${storeBuyItem.storeGroup} · #${storeBuyItem.service}` : ""}
        footer={
          <>
            <Button variant="outline" onClick={() => setStoreBuyItem(null)} disabled={storeSubmitting}>Cancel</Button>
            <Button icon={ShoppingBag} loading={storeSubmitting} onClick={handleBuyStoreItem}>
              Pay {storeBuyItem ? fmtGhs(storeBuyItem.sell) : ""}
            </Button>
          </>
        }
      >
        {storeBuyItem && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-muted/60 p-3">
              <p className="text-sm font-semibold text-navy-900">{storeBuyItem.cleanName}</p>
              <p className="mt-1 font-mono text-xs text-brand-700">Price: {fmtGhs(storeBuyItem.sell)} · Wallet: {fmtGhs(cash)}</p>
            </div>
            <Field label="Delivery WhatsApp number, email, or link" required>
              <Input
                value={storeDelivery}
                onChange={(e) => setStoreDelivery(e.target.value)}
                placeholder="+23324XXXXXXX or your-email@gmail.com"
                autoFocus
              />
            </Field>
          </div>
        )}
      </Modal>
    </Card>
  );
}
