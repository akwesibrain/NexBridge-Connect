// Mandatory Phone OTP Verification screen (/verify-phone).
// Required for ALL non-admin signups (including Google OAuth) before entering /app.
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Smartphone, ShieldCheck, ArrowRight, RefreshCw, LogOut, User, Building2, CheckCircle2, AlertCircle,
} from "lucide-react";
import { Logo } from "../../brand/Logo";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Field, Input } from "../../components/ui/Field";
import { useAuth, readAuthIntent } from "../../lib/auth.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { cn } from "../../lib/cn";

export default function VerifyPhone() {
  const { user, loading, sendPhoneOtp, verifyPhoneOtp, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const savedIntent = readAuthIntent();
  const needsTypeLock = Boolean(user && !user.account_type_locked);

  const [accountType, setAccountType] = useState(() => savedIntent?.portal || user?.account_type || "personal");
  const [orgName, setOrgName] = useState(() => savedIntent?.org_name || user?.org_name || "");
  const [phone, setPhone] = useState(() => user?.phone || "");
  const [step, setStep] = useState("phone"); // "phone" | "code"
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user?.phone && !phone) setPhone(user.phone);
    if (user?.account_type_locked) setAccountType(user.account_type);
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  if (user.phone_verified) return <Navigate to="/app" replace />;

  const handleSend = async (e) => {
    e?.preventDefault?.();
    setError(null);
    if (needsTypeLock && accountType === "organization" && !orgName.trim()) {
      const msg = "Please enter your Organization name before verifying.";
      setError(msg);
      return toast.error(msg);
    }
    if (phone.replace(/\D/g, "").length < 9) {
      const msg = "Enter a valid phone number (e.g. +233 24 000 0000).";
      setError(msg);
      return toast.error(msg);
    }
    setSending(true);
    const res = await sendPhoneOtp(phone);
    setSending(false);
    if (res?.error) {
      setError(res.error);
      if (res.cooldown) setCooldown(res.cooldown);
      return toast.error(res.error);
    }
    setStep("code");
    setCooldown(res.cooldown || 60);
    toast.success("6-digit SMS code sent via TxtConnect!");
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError(null);
    const cleanCode = code.replace(/\D/g, "").trim();
    if (cleanCode.length !== 6) {
      const msg = "Enter the 6-digit verification code from your SMS.";
      setError(msg);
      return toast.error(msg);
    }
    setVerifying(true);
    const res = await verifyPhoneOtp({
      phone,
      code: cleanCode,
      account_type: needsTypeLock ? accountType : user.account_type,
      org_name: needsTypeLock && accountType === "organization" ? orgName.trim() : undefined,
    });
    setVerifying(false);
    if (res?.error) {
      setError(res.error);
      return toast.error(res.error);
    }
    toast.success("Phone verified! Welcome to NexBridge Connect.");
    navigate("/app", { replace: true });
  };

  const effectiveType = needsTypeLock ? accountType : user.account_type;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-muted px-4 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <Button size="sm" variant="ghost" icon={LogOut} onClick={() => { logout(); navigate("/login"); }}>
            Sign out
          </Button>
        </div>

        <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-pop">
          {/* Header Banner */}
          <div className="on-night nb-night px-6 py-6 text-white">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-medium text-white/90">
              <Smartphone size={13} style={{ color: "var(--nb-hero-signal, #e9a52c)" }} />
              <span>Mandatory Phone OTP Verification</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">Verify your phone number</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-white/65">
              Signed in as <strong className="text-white">{user.email}</strong>. Every Personal &amp; Organization account (including Google signups) requires a unique verified phone number.
            </p>
          </div>

          <div className="p-6">
            {/* Account Type Display / Selection (locked after verification) */}
            {needsTypeLock ? (
              <div className="mb-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-navy-500">Confirm your account type (permanent)</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: "personal", label: "Personal", icon: User },
                    { id: "organization", label: "Organization", icon: Building2 },
                  ].map((opt) => {
                    const active = accountType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={step === "code"}
                        onClick={() => setAccountType(opt.id)}
                        className={cn(
                          "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition disabled:opacity-60",
                          active
                            ? "border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600/30"
                            : "border-line bg-surface text-navy-600 hover:bg-surface-muted"
                        )}
                      >
                        <opt.icon size={15} className={active ? "text-brand-600" : "text-navy-400"} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {accountType === "organization" && (
                  <div className="mt-3">
                    <Field label="Organization name" required>
                      <Input
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="e.g. Horizon Retail Ltd"
                        disabled={step === "code"}
                        required
                      />
                    </Field>
                  </div>
                )}
              </div>
            ) : (
              <div className="mb-5 flex items-center justify-between rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-xs">
                <span className="text-navy-600">Account type</span>
                <Badge tone={effectiveType === "organization" ? "amber" : "blue"}>
                  {effectiveType === "organization" ? "Organization Account" : "Personal Account"}
                </Badge>
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === "phone" ? (
              <form onSubmit={handleSend} className="space-y-4">
                <Field
                  label="Mobile phone number"
                  required
                  hint="Include country code (e.g. +233 24 000 0000). Each number can only verify one account."
                >
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="font-mono"
                    required
                    autoFocus
                  />
                </Field>
                <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight} loading={sending}>
                  {sending ? "Sending SMS code…" : "Send 6-digit SMS code"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerify} className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    Code sent to <strong className="font-mono">{phone}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setStep("phone"); setCode(""); setError(null); }}
                    className="font-semibold text-brand-700 hover:underline"
                  >
                    Change
                  </button>
                </div>

                <Field label="6-digit SMS verification code" required>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    inputMode="numeric"
                    maxLength={6}
                    className="text-center font-mono text-xl tracking-[0.35em]"
                    required
                    autoFocus
                  />
                </Field>

                <Button type="submit" size="lg" className="w-full" icon={ShieldCheck} loading={verifying}>
                  {verifying ? "Verifying…" : "Verify & enter workspace"}
                </Button>

                <div className="flex items-center justify-between pt-1 text-xs text-navy-500">
                  <span>Didn&apos;t receive the SMS?</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    icon={RefreshCw}
                    disabled={cooldown > 0 || sending}
                    loading={sending}
                    onClick={handleSend}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
