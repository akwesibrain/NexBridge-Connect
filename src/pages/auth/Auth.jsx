import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, MailCheck, User, Building2, ShieldCheck, Smartphone } from "lucide-react";
import SmsRelay from "../../components/SmsRelay";
import { Logo } from "../../brand/Logo";
import BootSplash, { useEntrySplash } from "../../components/BootSplash";
import Button from "../../components/ui/Button";
import { Field, Input, PasswordInput } from "../../components/ui/Field";
import { useAuth } from "../../lib/auth.jsx";
import { useTheme } from "../../lib/theme.jsx";
import { useSystemConfig } from "../../lib/systemConfig.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { supabase } from "../../lib/supabase";
import { cn } from "../../lib/cn";

function AuthFrame({ title, subtitle, children, footer }) {
  if (useEntrySplash()) return <BootSplash />;
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" aria-label="Nexbridge Connect home" className="self-start"><Logo /></Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">
            <h1 className="font-display text-[30px] font-semibold leading-tight tracking-display text-navy-900">{title}</h1>
            <p className="mt-2 text-[14.5px] text-navy-500">{subtitle}</p>
            <div className="mt-7">{children}</div>
            <p className="mt-7 text-center text-sm text-navy-500">{footer}</p>
          </div>
        </div>
        <p className="text-[12.5px] text-navy-400">Copyright &copy; 2026 Nexbridge Technology.</p>
      </div>

      <div className="on-night nb-night relative hidden overflow-hidden lg:m-3 lg:flex lg:flex-col lg:justify-between lg:rounded-3xl lg:p-12">
        <div className="relative text-white">
          <p className="text-[14px] text-white/55">Separate Personal &amp; Organization Portals</p>
          <p className="mt-3 max-w-md font-display text-[40px] font-semibold leading-[1.04] tracking-display">Connect. Communicate. Deliver.</p>
        </div>
        <SmsRelay className="relative my-10 w-full max-w-[560px] self-center" />
        <dl className="relative grid grid-cols-3 border-t border-white/10 pt-7 text-white">
          {[["OTP", "Phone-verified"], ["GHS", "Unified wallet"], ["24/7", "Live gateways"]].map(([figureValue, figureLabel]) => (
            <div key={figureLabel}>
              <dd className="font-display text-[26px] font-semibold tracking-[-0.02em]">{figureValue}</dd>
              <dt className="mt-1 text-[13px] text-white/50">{figureLabel}</dt>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function PortalSwitch({ value, onChange, mode = "login" }) {
  const options = [
    {
      id: "personal",
      label: mode === "login" ? "Personal Login" : "Personal Account",
      desc: "SMS OTPs, Digital Store & SMM",
      icon: User,
    },
    {
      id: "organization",
      label: mode === "login" ? "Organization Login" : "Organization Account",
      desc: "Bulk SMS, Sender IDs & Team",
      icon: Building2,
    },
  ];
  return (
    <div className="mb-5 grid grid-cols-2 gap-2.5">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            className={cn(
              "rounded-xl border p-3 text-left transition",
              active
                ? opt.id === "organization"
                  ? "border-amber-500 bg-amber-50/70 text-navy-900 ring-2 ring-amber-500/20"
                  : "border-brand-600 bg-brand-50/70 text-navy-900 ring-2 ring-brand-600/20"
                : "border-line bg-white text-navy-600 hover:bg-surface-muted"
            )}
          >
            <opt.icon size={16} className={active ? (opt.id === "organization" ? "text-amber-600" : "text-brand-600") : "text-navy-400"} />
            <p className="mt-1.5 text-[13px] font-semibold text-navy-900">{opt.label}</p>
            <p className="mt-0.5 text-[11px] text-navy-500">{opt.desc}</p>
          </button>
        );
      })}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
      <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
      <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function GoogleAuthButton({ label = "Continue with Google", onClick, loading, disabled }) {
  return (
    <>
      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-line" /></div>
        <div className="relative flex justify-center text-xs uppercase tracking-wider">
          <span className="bg-white px-3 text-navy-400">or</span>
        </div>
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 shadow-card transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GoogleIcon />
        <span>{loading ? "Redirecting to Google…" : label}</span>
      </button>
    </>
  );
}

export function Login({ defaultPortal = "personal" }) {
  const { user, loading: authLoading, authError, clearAuthError, login, loginWithGoogle } = useAuth();
  const { startPage } = useTheme();
  const { config } = useSystemConfig();
  const toast = useToast();
  const navigate = useNavigate();
  const [portal, setPortal] = useState(defaultPortal);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!authLoading && user) {
    if (user.role === "admin") return <Navigate to="/admin" replace />;
    if (config.auth?.require_phone_otp !== false && !user.phone_verified) return <Navigate to="/verify-phone" replace />;
    return <Navigate to={startPage || "/app"} replace />;
  }

  const displayedError = error || authError;

  const handleGoogle = async () => {
    setError(null);
    clearAuthError();
    setGoogleLoading(true);
    const res = await loginWithGoogle({ portal, flow: "login" });
    if (res?.error) {
      setError(res.error);
      toast.error(res.error);
      setGoogleLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const res = await login({ email, password, portal });
      if (res?.error) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Signed in");
      if (res?.user?.role === "admin") navigate("/admin");
      else if (config.auth?.require_phone_otp !== false && !res?.user?.phone_verified) navigate("/verify-phone");
      else navigate(startPage || "/app");
    } catch (err) {
      const msg = err?.message || "Unable to sign in. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase) {
      toast.error("Authentication service is not configured.");
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Enter your email address first to receive a reset link.");
      return;
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetErr) toast.error(resetErr.message);
    else toast.success("Password reset link sent. Check your inbox.");
  };

  return (
    <AuthFrame
      title={portal === "organization" ? "Organization Sign In" : "Personal Sign In"}
      subtitle={
        portal === "organization"
          ? "Sign in to your company's Bulk SMS, Sender ID & team workspace."
          : "Sign in to your personal SMS numbers, Digital Store & SMM hub."
      }
      footer={
        <>
          Need a {portal === "organization" ? "new organization" : "personal"} account?{" "}
          <Link to={portal === "organization" ? "/register/organization" : "/register/personal"} className="font-semibold text-brand-700">
            Create {portal === "organization" ? "Organization" : "Personal"} account
          </Link>
        </>
      }
    >
      <PortalSwitch value={portal} onChange={(p) => { setPortal(p); setError(null); clearAuthError(); }} mode="login" />

      <form onSubmit={submit} className="space-y-4">
        {displayedError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{displayedError}</span>
          </div>
        )}
        <Field label={portal === "organization" ? "Work email address" : "Email address"}>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={portal === "organization" ? "team@company.gh" : "you@gmail.com"}
            required
            disabled={submitting}
          />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required disabled={submitting} />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-navy-700">
            <input type="checkbox" defaultChecked className="h-4 w-4 rounded border-line-strong accent-brand-600" /> Keep me signed in
          </label>
          <button type="button" onClick={handleForgotPassword} className="font-semibold text-brand-700 hover:text-brand-800">
            Forgot password?
          </button>
        </div>
        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight} loading={submitting} disabled={googleLoading}>
          {submitting ? "Signing in…" : `Sign in to ${portal === "organization" ? "Organization" : "Personal"}`}
        </Button>
      </form>

      {config.auth?.allow_google_oauth !== false && (
        <GoogleAuthButton
          label={`Continue with Google (${portal === "organization" ? "Organization" : "Personal"})`}
          onClick={handleGoogle}
          loading={googleLoading}
          disabled={submitting}
        />
      )}

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-navy-400">
        <ShieldCheck size={13} className="text-brand-600" />
        Personal &amp; Organization accounts are strictly separate. Administrators can sign in via either portal.
      </p>
    </AuthFrame>
  );
}

export function Register({ defaultPortal = "personal" }) {
  const { user, loading: authLoading, authError, clearAuthError, register, loginWithGoogle, isLive } = useAuth();
  const { config } = useSystemConfig();
  const toast = useToast();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState(defaultPortal);
  const [form, setForm] = useState({ org: "", name: "", email: "", phone: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const signupAllowed = accountType === "organization"
    ? config.auth?.allow_org_signup !== false
    : config.auth?.allow_personal_signup !== false;

  if (!authLoading && user) {
    if (user.role === "admin") return <Navigate to="/admin" replace />;
    if (config.auth?.require_phone_otp !== false && !user.phone_verified) return <Navigate to="/verify-phone" replace />;
    return <Navigate to="/app" replace />;
  }

  const displayedError = error || authError;

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    clearAuthError();
    setGoogleLoading(true);
    const res = await loginWithGoogle({
      portal: accountType,
      flow: "register",
      org_name: accountType === "organization" ? form.org : "",
    });
    if (res?.error) {
      setError(res.error);
      toast.error(res.error);
      setGoogleLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    clearAuthError();
    if (accountType === "organization" && !form.org.trim()) {
      const msg = "Organization name is required for Organization accounts.";
      setError(msg);
      return toast.error(msg);
    }
    if (form.phone.replace(/\D/g, "").length < 9) {
      const msg = "Enter a valid phone number for SMS OTP verification.";
      setError(msg);
      return toast.error(msg);
    }
    if (isLive && form.password.length < 8) {
      const msg = "Password must be at least 8 characters.";
      setError(msg);
      return toast.error(msg);
    }
    setSubmitting(true);
    try {
      const res = await register({
        email: form.email,
        password: form.password,
        full_name: form.name,
        org_name: accountType === "organization" ? form.org : "",
        phone: form.phone,
        account_type: accountType,
      });
      if (res?.error) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      if (res?.needsConfirmation) {
        setNotice("Account created! Please check your email inbox to confirm your address, then verify your phone number via SMS OTP.");
        toast.success("Confirmation email sent");
        return;
      }
      toast.success(
        config.auth?.require_phone_otp !== false
          ? "Account created! Now verify your phone number with an SMS code."
          : "Account created! Welcome to NexBridge."
      );
      navigate(
        res?.user?.role === "admin"
          ? "/admin"
          : config.auth?.require_phone_otp !== false
            ? "/verify-phone"
            : "/app"
      );
    } catch (err) {
      const msg = err?.message || "Unable to create account. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title={accountType === "organization" ? "Create Organization account" : "Create Personal account"}
      subtitle="Account types are separate and locked at signup. Phone verification is required."
      footer={
        <>
          Already have an account?{" "}
          <Link to={accountType === "organization" ? "/login/organization" : "/login/personal"} className="font-semibold text-brand-700">
            Sign in
          </Link>
        </>
      }
    >
      <PortalSwitch value={accountType} onChange={(t) => { setAccountType(t); setError(null); clearAuthError(); }} mode="register" />

      {!signupAllowed ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-semibold">
            New {accountType === "organization" ? "Organization" : "Personal"} registrations are currently paused
          </p>
          <p className="mt-1 text-amber-800">
            The platform administrator has temporarily disabled new signups for this account type. Existing users can still sign in normally.
          </p>
          <Button as={Link} to={accountType === "organization" ? "/login/organization" : "/login/personal"} size="sm" variant="outline" className="mt-3">
            Go to Sign In
          </Button>
        </div>
      ) : (
      <>
      <form onSubmit={submit} className="space-y-3.5">
        {displayedError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{displayedError}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <MailCheck size={15} className="mt-0.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {accountType === "organization" && (
          <Field label="Organization / Company name" required>
            <Input value={form.org} onChange={set("org")} placeholder="e.g. Horizon Retail Ltd" required disabled={submitting} />
          </Field>
        )}

        <Field label={accountType === "organization" ? "Contact full name" : "Full name"} required>
          <Input value={form.name} onChange={set("name")} placeholder="Kwame Mensah" required disabled={submitting} />
        </Field>

        <Field label={accountType === "organization" ? "Work email" : "Email address"} required>
          <Input type="email" value={form.email} onChange={set("email")} placeholder={accountType === "organization" ? "team@company.gh" : "you@gmail.com"} required disabled={submitting} />
        </Field>

        <Field label="Phone number (SMS OTP required)" required hint="Must be unique. A 6-digit TxtConnect SMS code will verify your number.">
          <Input value={form.phone} onChange={set("phone")} placeholder="+233 24 000 0000" required disabled={submitting} />
        </Field>

        <Field label="Password" required hint="Minimum 8 characters.">
          <PasswordInput value={form.password} onChange={set("password")} required disabled={submitting} />
        </Field>

        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight} loading={submitting} disabled={googleLoading}>
          {submitting ? "Creating account…" : `Create ${accountType === "organization" ? "Organization" : "Personal"} account`}
        </Button>
      </form>

      {config.auth?.allow_google_oauth !== false && (
        <GoogleAuthButton
          label={`Sign up with Google (${accountType === "organization" ? "Organization" : "Personal"})`}
          onClick={handleGoogle}
          loading={googleLoading}
          disabled={submitting}
        />
      )}

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-navy-400">
        <Smartphone size={13} className="text-brand-600" />
        {config.auth?.require_phone_otp !== false
          ? "Phone OTP verification is required for both email and Google signups."
          : "Instant account access enabled by administrator."}
      </p>
      </>
      )}
    </AuthFrame>
  );
}
