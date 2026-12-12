import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, AlertCircle, MailCheck } from "lucide-react";
import SmsRelay from "../../components/SmsRelay";
import { Logo } from "../../brand/Logo";
import BootSplash, { useEntrySplash } from "../../components/BootSplash";
import Button from "../../components/ui/Button";
import { Field, Input, PasswordInput } from "../../components/ui/Field";
import { useAuth } from "../../lib/auth.jsx";
import { useToast } from "../../components/ui/Toast.jsx";
import { supabase } from "../../lib/supabase";

function AuthFrame({ title, subtitle, children, footer }) {
  if (useEntrySplash()) return <BootSplash />;
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/" aria-label="Nexbridge Connect home" className="self-start"><Logo /></Link>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[380px]">
            <h1 className="font-display text-[32px] font-semibold leading-tight tracking-display text-navy-900">{title}</h1>
            <p className="mt-2 text-[15px] text-navy-500">{subtitle}</p>
            <div className="mt-9">{children}</div>
            <p className="mt-8 text-center text-sm text-navy-500">{footer}</p>
          </div>
        </div>
        <p className="text-[12.5px] text-navy-400">Copyright &copy; 2026 Nexbridge Technology.</p>
      </div>

      <div className="on-night nb-night relative hidden overflow-hidden lg:m-3 lg:flex lg:flex-col lg:justify-between lg:rounded-3xl lg:p-12">
        <div className="relative text-white">
          <p className="text-[14px] text-white/55">Live across every network</p>
          <p className="mt-3 max-w-md font-display text-[40px] font-semibold leading-[1.04] tracking-display">Connect. Communicate. Deliver.</p>
        </div>
        <SmsRelay className="relative my-10 w-full max-w-[560px] self-center" />
        <dl className="relative grid grid-cols-3 border-t border-white/10 pt-7 text-white">
          {[["4-in-1", "SMM, SMS, Email & API"], ["GHS", "Unified wallet"], ["24/7", "Live monitoring"]].map(([figureValue, figureLabel]) => (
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

export function Login() {
  const { user, loading: authLoading, login, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!authLoading && user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/app"} replace />;
  }

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    if (res?.error) {
      setError(res.error);
      toast.error(res.error);
      setGoogleLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login({ email, password });
      if (res?.error) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Signed in");
      navigate(res?.user?.role === "admin" ? "/admin" : "/app");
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
    <AuthFrame title="Welcome back" subtitle="Sign in to your Nexbridge Connect workspace."
      footer={<>New to Nexbridge? <Link to="/register" className="font-semibold text-brand-700">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <Field label="Email address">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required disabled={submitting} />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required disabled={submitting} />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-navy-700"><input type="checkbox" defaultChecked className="h-4 w-4 rounded border-line-strong accent-brand-600" /> Keep me signed in</label>
          <button type="button" onClick={handleForgotPassword} className="font-semibold text-brand-700 hover:text-brand-800">Forgot password?</button>
        </div>
        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight} loading={submitting} disabled={googleLoading}>
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <GoogleAuthButton onClick={handleGoogle} loading={googleLoading} disabled={submitting} />
    </AuthFrame>
  );
}

export function Register() {
  const { user, loading: authLoading, register, loginWithGoogle, isLive } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ org: "", name: "", email: "", phone: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!authLoading && user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/app"} replace />;
  }

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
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
    if (isLive && form.password.length < 8) {
      const msg = "Password must be at least 8 characters.";
      setError(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await register({
        email: form.email,
        password: form.password,
        full_name: form.name,
        org_name: form.org,
        phone: form.phone,
      });
      if (res?.error) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      if (res?.needsConfirmation) {
        setNotice("Account created! Please check your email inbox to confirm your address before signing in.");
        toast.success("Confirmation email sent");
        return;
      }
      toast.success("Account created. Welcome to Nexbridge Connect");
      navigate(res?.user?.role === "admin" ? "/admin" : "/app");
    } catch (err) {
      const msg = err?.message || "Unable to create account. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame title="Create your account" subtitle="Start in minutes. No card required."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <MailCheck size={15} className="mt-0.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        <Field label="Organization name" required><Input value={form.org} onChange={set("org")} placeholder="Your organization" required disabled={submitting} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required><Input value={form.name} onChange={set("name")} placeholder="Full name" required disabled={submitting} /></Field>
          <Field label="Phone" required><Input value={form.phone} onChange={set("phone")} placeholder="+233 20 000 0000" required disabled={submitting} /></Field>
        </div>
        <Field label="Work email" required><Input type="email" value={form.email} onChange={set("email")} placeholder="you@company.com" required disabled={submitting} /></Field>
        <Field label="Password" required hint="At least 8 characters."><PasswordInput value={form.password} onChange={set("password")} required disabled={submitting} /></Field>
        <label className="flex items-start gap-2 text-xs text-navy-600">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-line-strong accent-brand-600" disabled={submitting} />
          I agree to the Nexbridge Connect Terms of Service and Acceptable Use Policy.
        </label>
        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight} loading={submitting} disabled={googleLoading}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <GoogleAuthButton label="Sign up with Google" onClick={handleGoogle} loading={googleLoading} disabled={submitting} />
    </AuthFrame>
  );
}
