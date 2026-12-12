import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Info } from "lucide-react";
import DeltaFlow from "../../components/DeltaFlow";
import { Logo } from "../../brand/Logo";
import BootSplash, { useEntrySplash } from "../../components/BootSplash";
import Button from "../../components/ui/Button";
import { Field, Input, PasswordInput } from "../../components/ui/Field";
import { useAuth } from "../../lib/auth.jsx";
import { useToast } from "../../components/ui/Toast.jsx";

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
        <div className="relative -mx-6 aspect-[540/340]">
          <DeltaFlow idPrefix="auth" className="absolute inset-0 h-full w-full" />
        </div>
        <dl className="relative grid grid-cols-3 border-t border-white/10 pt-7 text-white">
          {[["94.2%", "Average delivery"], ["3", "Networks, one API"], ["24/7", "Route monitoring"]].map(([figureValue, figureLabel]) => (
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

// A Nexbridge staff email signs in to the admin console; anything else is a
// customer. One login page decides the destination from the credentials.
const roleForEmail = (email) => (email.trim().toLowerCase().endsWith("@nexbridge.tech") ? "admin" : "customer");

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("kwame.mensah@horizonretail.gh");
  const [password, setPassword] = useState("demo1234");

  const submit = (e) => {
    e.preventDefault();
    const role = roleForEmail(email);
    login({ email, role });
    toast.success("Signed in to the demo workspace");
    navigate(role === "admin" ? "/admin" : "/app");
  };

  return (
    <AuthFrame title="Welcome back" subtitle="Sign in to your Nexbridge Connect workspace."
      footer={<>New to Nexbridge? <Link to="/register" className="font-semibold text-brand-700">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email address"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-navy-700"><input type="checkbox" defaultChecked className="h-4 w-4 rounded border-line-strong accent-brand-600" /> Keep me signed in</label>
          <button type="button" onClick={() => toast.info("Password reset is disabled in this demo.")} className="font-semibold text-brand-700 hover:text-brand-800">Forgot password?</button>
        </div>
        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight}>Sign in</Button>
      </form>
      <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-line bg-surface-muted p-3.5 text-[12.5px] leading-relaxed text-navy-600">
        <Info size={15} className="mt-0.5 shrink-0 text-brand-600" />
        <span>Demo mode. No real authentication. Any email and password signs you in; use an <strong>@nexbridge.tech</strong> email to open the admin console.</span>
      </div>
    </AuthFrame>
  );
}

export function Register() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ org: "", name: "", email: "", phone: "", password: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    login({ email: form.email || "new.user@company.gh", role: "customer" });
    toast.success("Account created. Welcome to Nexbridge Connect");
    navigate("/app");
  };

  return (
    <AuthFrame title="Create your account" subtitle="Start sending in minutes. No card required."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-brand-700">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Organization name" required><Input value={form.org} onChange={set("org")} placeholder="Horizon Retail Group" required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required><Input value={form.name} onChange={set("name")} placeholder="Kwame Mensah" required /></Field>
          <Field label="Phone" required><Input value={form.phone} onChange={set("phone")} placeholder="+233 20 123 4567" required /></Field>
        </div>
        <Field label="Work email" required><Input type="email" value={form.email} onChange={set("email")} placeholder="you@company.gh" required /></Field>
        <Field label="Password" required hint="At least 8 characters."><PasswordInput value={form.password} onChange={set("password")} required /></Field>
        <label className="flex items-start gap-2 text-xs text-navy-600">
          <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-line-strong accent-brand-600" />
          I agree to the Nexbridge Connect Terms of Service and Acceptable Use Policy.
        </label>
        <Button type="submit" size="lg" className="w-full" iconRight={ArrowRight}>Create account</Button>
      </form>
    </AuthFrame>
  );
}
