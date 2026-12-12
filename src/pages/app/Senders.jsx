import { useState } from "react";
import {
  IdCard, Plus, BadgeCheck, Clock, XCircle, Trash2, AlertTriangle, Info,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import { Field, Input } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { fmtInt, fmtDate } from "../../lib/format";
import Skeleton, { SkeletonCircle } from "../../components/ui/Skeleton";
import { useMockLoad } from "../../lib/useMockLoad";
import { SENDER_IDS } from "../../data/mock";

export function Senders() {
  const loading = useMockLoad();
  const toast = useToast();
  const [items, setItems] = useState(SENDER_IDS);
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(null);
  const [form, setForm] = useState({ name: "" });

  const count = (s) => items.filter((x) => x.status === s).length;
  const submit = () => {
    if (!/^[A-Za-z0-9 -]{3,11}$/.test(form.name)) return toast.error("Sender ID must be 3–11 letters, digits, space or hyphen");
    setItems((x) => [{ id: `s${Date.now()}`, status: "pending", created: new Date().toISOString(), messages: 0, name: form.name.toUpperCase() }, ...x]);
    toast.success("Sender ID submitted for approval"); setOpen(false); setForm({ name: "" });
  };

  return (
    <>
      <PageHeader title="Sender IDs" subtitle="The names people see when your messages arrive."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>Register sender ID</Button>} />
      <StatGroup columns={4} className="mb-5">
        <StatCard label="Total" value={items.length} icon={IdCard} tone="brand" />
        <StatCard label="Approved" value={count("approved")} icon={BadgeCheck} tone="green" />
        <StatCard label="Pending" value={count("pending")} icon={Clock} tone="amber" />
        <StatCard label="Rejected" value={count("rejected")} icon={XCircle} tone="red" />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        {loading ? Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <SkeletonCircle size={44} className="!rounded-xl" />
                <div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-40" /></div>
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="mt-4 border-t border-line pt-3"><Skeleton className="h-3 w-48" /></div>
          </Card>
        )) : items.map((s) => (
          <Card key={s.id} className="flex flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-4 p-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy-100 font-display text-[15px] font-semibold text-navy-600">{s.name.slice(0, 1)}</span>
                <div className="min-w-0">
                  <p className="truncate font-mono text-[17px] font-semibold tracking-[0.02em] text-navy-900">{s.name}</p>
                  <p className="truncate text-[13px] text-navy-500">{s.purpose || "Waiting for a purpose description"}</p>
                </div>
              </div>
              <Badge status={s.status} />
            </div>
            {s.status === "rejected" && s.reason && (
              <div className="mx-5 mb-4 flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-[13px] text-red-700"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {s.reason}</div>
            )}
            <dl className="mt-auto grid grid-cols-[1fr_1fr_auto] items-center gap-4 border-t border-line bg-surface-muted/50 px-5 py-3 text-[12.5px]">
              <div><dt className="text-navy-500">Registered</dt><dd className="font-medium text-navy-800">{fmtDate(s.created)}</dd></div>
              <div><dt className="text-navy-500">Messages sent</dt><dd className="font-medium text-navy-800 tabular">{fmtInt(s.messages)}</dd></div>
              <button onClick={() => setDel(s)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-medium text-navy-500 transition hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /> Remove</button>
            </dl>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Register a sender ID" subtitle="Approval typically takes 1–3 business days."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit}>Submit for approval</Button></>}>
        <div className="space-y-4">
          <Field label="Sender ID" required hint="3–11 characters. Letters, digits, spaces or hyphens.">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="HORIZON" className="font-mono uppercase" />
          </Field>
          <p className="flex items-start gap-2 rounded-lg border border-line bg-surface-muted px-3 py-2.5 text-[13px] text-navy-600"><Info size={14} className="mt-0.5 shrink-0 text-navy-400" /> Networks may reject sender IDs that suggest gambling, lotteries or unsolicited content.</p>
        </div>
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Remove sender ID" confirmLabel="Remove"
        message={`Remove "${del?.name}"? Messages can no longer be sent from this ID.`}
        onConfirm={() => { setItems((x) => x.filter((y) => y.id !== del.id)); toast.success("Sender ID removed"); }} />
    </>
  );
}
