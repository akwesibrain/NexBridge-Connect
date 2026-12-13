import { useCallback, useEffect, useState } from "react";
import {
  IdCard, Plus, BadgeCheck, Clock, XCircle, Trash2, AlertTriangle, Info, RefreshCw,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import EmptyState from "../../components/ui/EmptyState";
import { Field, Input } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { useAuth } from "../../lib/auth.jsx";
import { useSystemConfig } from "../../lib/systemConfig.jsx";
import { supabase, isSupabaseConfigured } from "../../lib/supabase";
import { fmtInt, fmtDate } from "../../lib/format";
import { fetchSmsMessages } from "../../services/smsGateway";

const senderKey = (uid) => `nxb.${uid || "anon"}.senders.v1`;

function loadLocalSenders(uid) {
  try {
    const raw = JSON.parse(localStorage.getItem(senderKey(uid)) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveLocalSenders(uid, list) {
  try { localStorage.setItem(senderKey(uid), JSON.stringify(list)); } catch { /* ignore */ }
}

export function Senders() {
  const { user } = useAuth();
  const { config } = useSystemConfig();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState({});
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(null);
  const [form, setForm] = useState({ name: "", purpose: "" });

  const autoApprove = config.sms_policy?.auto_approve_senders !== false;
  const blockedSenders = (config.sms_policy?.blocked_senders || []).map((x) => String(x || "").toUpperCase()).filter(Boolean);

  const loadSenders = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && supabase && user?.id) {
        const { data, error } = await supabase
          .from("sender_ids")
          .select("id, name, purpose, status, admin_note, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
        if (!error && Array.isArray(data)) {
          const mapped = data.map((row) => ({
            id: row.id,
            name: row.name,
            purpose: row.purpose,
            status: row.status,
            reason: row.admin_note,
            created: row.created_at,
          }));
          setItems(mapped);
          saveLocalSenders(user.id, mapped);
          return;
        }
      }
      setItems(loadLocalSenders(user?.id));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadSenders();
  }, [loadSenders]);

  useEffect(() => {
    let alive = true;
    fetchSmsMessages(300).then((msgs) => {
      if (!alive) return;
      const map = {};
      for (const m of msgs || []) {
        const key = String(m.sender || "").toUpperCase();
        if (key) map[key] = (map[key] || 0) + 1;
      }
      setCounts(map);
    });
    return () => { alive = false; };
  }, []);

  const countStatus = (s) => items.filter((x) => x.status === s).length;

  const submit = async () => {
    const clean = form.name.trim().toUpperCase();
    if (!/^[A-Za-z0-9 -]{3,11}$/.test(clean)) {
      return toast.error("Sender ID must be 3–11 letters, digits, space or hyphen");
    }
    if (blockedSenders.some((kw) => clean.includes(kw))) {
      return toast.error(`Sender ID "${clean}" contains a restricted keyword.`);
    }
    if (items.some((x) => x.name.toUpperCase() === clean)) {
      return toast.error("This Sender ID is already in your list");
    }

    const nextStatus = autoApprove ? "approved" : "pending";
    const purpose = form.purpose.trim() || "Transactional & promotional SMS";

    setSaving(true);
    try {
      if (isSupabaseConfigured && supabase && user?.id) {
        const { data, error } = await supabase
          .from("sender_ids")
          .insert({
            user_id: user.id,
            name: clean,
            purpose,
            status: nextStatus,
          })
          .select("id, name, purpose, status, admin_note, created_at")
          .single();
        if (error) throw error;
        const row = {
          id: data.id,
          name: data.name,
          purpose: data.purpose,
          status: data.status,
          reason: data.admin_note,
          created: data.created_at,
        };
        const next = [row, ...items];
        setItems(next);
        saveLocalSenders(user.id, next);
      } else {
        const next = [{
          id: `s-${Date.now()}`,
          status: nextStatus,
          created: new Date().toISOString(),
          purpose,
          name: clean,
        }, ...items];
        setItems(next);
        saveLocalSenders(user?.id, next);
      }

      toast.success(
        nextStatus === "approved"
          ? `Sender ID "${clean}" approved and ready to use`
          : `Sender ID "${clean}" submitted for administrator review`
      );
      setOpen(false);
      setForm({ name: "", purpose: "" });
    } catch (err) {
      toast.error(err?.message || "Could not save Sender ID");
    } finally {
      setSaving(false);
    }
  };

  const removeSender = async () => {
    if (!del) return;
    try {
      if (isSupabaseConfigured && supabase && user?.id) {
        const { error } = await supabase.from("sender_ids").delete().eq("id", del.id).eq("user_id", user.id);
        if (error) throw error;
      }
      const next = items.filter((y) => y.id !== del.id);
      setItems(next);
      saveLocalSenders(user?.id, next);
      toast.success("Sender ID removed");
    } catch (err) {
      toast.error(err?.message || "Could not remove Sender ID");
    }
  };

  return (
    <>
      <PageHeader
        title="Sender IDs"
        subtitle="The brand names recipients see when your TxtConnect SMS arrives."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={RefreshCw} loading={loading} onClick={loadSenders}>Refresh</Button>
            <Button icon={Plus} onClick={() => setOpen(true)}>Register sender ID</Button>
          </div>
        }
      />
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total" value={items.length} icon={IdCard} tone="brand" />
        <StatCard label="Approved" value={countStatus("approved")} icon={BadgeCheck} tone="green" />
        <StatCard label="Pending" value={countStatus("pending")} icon={Clock} tone="amber" />
        <StatCard label="Rejected" value={countStatus("rejected")} icon={XCircle} tone="red" />
      </StatGroup>

      {items.length === 0 && !loading ? (
        <Card>
          <CardBody>
            <EmptyState
              icon={IdCard}
              title="No sender IDs registered yet"
              message="Register your brand name (3–11 characters) so recipients recognize your messages."
              action={<Button icon={Plus} onClick={() => setOpen(true)}>Register sender ID</Button>}
            />
          </CardBody>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((s) => (
            <Card key={s.id} className="flex flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-4 p-5">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy-100 font-display text-[15px] font-semibold text-navy-600">{s.name.slice(0, 1)}</span>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[17px] font-semibold tracking-[0.02em] text-navy-900">{s.name}</p>
                    <p className="truncate text-[13px] text-navy-500">{s.purpose || "General messaging"}</p>
                  </div>
                </div>
                <Badge status={s.status} />
              </div>
              {s.status === "rejected" && s.reason && (
                <div className="mx-5 mb-4 flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-[13px] text-red-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {s.reason}</div>
              )}
              <dl className="mt-auto grid grid-cols-[1fr_1fr_auto] items-center gap-4 border-t border-line bg-surface-muted/50 px-5 py-3 text-[12.5px]">
                <div><dt className="text-navy-500">Registered</dt><dd className="font-medium text-navy-800">{fmtDate(s.created)}</dd></div>
                <div><dt className="text-navy-500">Messages sent</dt><dd className="font-medium text-navy-800 tabular">{fmtInt(counts[s.name] || 0)}</dd></div>
                <button onClick={() => setDel(s)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium text-navy-500 transition hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /> Remove</button>
              </dl>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Register a sender ID"
        subtitle={autoApprove ? "Auto-approved immediately under current platform policy." : "Submitted for administrator approval before sending."}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={saving} onClick={submit}>{autoApprove ? "Save sender ID" : "Submit for approval"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Sender ID" required hint="3–11 characters. Letters, digits, spaces or hyphens.">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="NEXBRIDGE" className="font-mono uppercase" autoFocus />
          </Field>
          <Field label="Purpose">
            <Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g. OTP alerts & order confirmations" />
          </Field>
          <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-[13px] text-navy-600">
            <Info size={14} className="mt-0.5 shrink-0 text-navy-400" />
            Make sure your Sender ID is also active on TxtConnect for live telecom delivery.
          </p>
        </div>
      </Modal>

      <Confirm
        open={!!del}
        onClose={() => setDel(null)}
        danger
        title="Remove sender ID"
        confirmLabel="Remove"
        message={`Remove "${del?.name}" from your registered sender IDs?`}
        onConfirm={removeSender}
      />
    </>
  );
}
