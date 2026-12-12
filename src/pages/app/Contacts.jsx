import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus, Upload, Download, Users2, Contact, Trash2, Pencil, FileSpreadsheet,
  FileText, CheckCircle2, UserPlus,
} from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import StatCard, { StatGroup } from "../../components/ui/StatCard";
import { Card, CardHeader, CardBody } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Modal from "../../components/ui/Modal";
import Confirm from "../../components/ui/Confirm";
import DataTable from "../../components/ui/DataTable";
import { Field, Input, Select } from "../../components/ui/Field";
import { useToast } from "../../components/ui/Toast.jsx";
import { fmtInt, fmtDate, relTime } from "../../lib/format";
import { CONTACTS, GROUPS } from "../../data/mock";

// Soft, deterministic avatar tints so a long list is easier to scan.
const AVATAR_TINTS = ["bg-brand-50 text-brand-800", "bg-gold-50 text-gold-700", "bg-navy-100 text-navy-700", "bg-emerald-50 text-emerald-800"];
const avatarTintForName = (fullName) => AVATAR_TINTS[[...fullName].reduce((total, character) => total + character.charCodeAt(0), 0) % AVATAR_TINTS.length];
const initialsForName = (fullName) => fullName.split(" ").map((word) => word[0]).slice(0, 2).join("");

export function Contacts() {
  const toast = useToast();
  const [rows, setRows] = useState(CONTACTS);
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", group: GROUPS[0].name });

  const add = () => {
    if (!form.name.trim() || !form.phone.trim()) return toast.error("Name and phone are required");
    setRows((r) => [{ id: `ct${Date.now()}`, tags: [], added: new Date().toISOString(), birthday: "", ...form }, ...r]);
    toast.success("Contact added"); setOpen(false); setForm({ name: "", phone: "", email: "", group: GROUPS[0].name });
  };

  const columns = [
    { key: "name", header: "Name", render: (r) => (
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-[12px] font-semibold ${avatarTintForName(r.name)}`}>{initialsForName(r.name)}</span>
        <div className="min-w-0"><p className="truncate font-medium text-navy-900">{r.name}</p><p className="truncate text-[12.5px] text-navy-500">{r.email || "No email on file"}</p></div>
      </div>
    )},
    { key: "phone", header: "Phone", render: (r) => <span className="text-navy-700 tabular">{r.phone}</span> },
    { key: "group", header: "Group", render: (r) => <Badge tone="navy">{r.group}</Badge> },
    { key: "tags", header: "Tags", sortable: false, render: (r) => <div className="flex flex-wrap gap-1">{r.tags.length ? r.tags.map((t) => <Badge key={t} tone="blue" dot={false}>{t}</Badge>) : <span className="text-navy-300">None</span>}</div> },
    { key: "added", header: "Added", render: (r) => <span className="text-navy-500">{fmtDate(r.added)}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" aria-label="Edit contact" icon={Pencil} onClick={() => toast.info("Edit contact (demo)")} />
        <Button size="sm" variant="ghost" aria-label="Delete contact" icon={Trash2} onClick={() => setDel(r)} />
      </div>
    )},
  ];

  return (
    <>
      <PageHeader title="Contacts" subtitle="Everyone you can message, in one directory."
        actions={<><Button as={Link} to="/app/import" variant="outline" icon={Upload}>Import</Button><Button icon={UserPlus} onClick={() => setOpen(true)}>Add contact</Button></>} />
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Total contacts" value={fmtInt(rows.length)} icon={Contact} tone="brand" />
        <StatCard label="Contact groups" value={GROUPS.length} icon={Users2} tone="navy" />
        <StatCard label="With email" value={fmtInt(rows.filter((r) => r.email).length)} icon={CheckCircle2} tone="green" />
      </StatGroup>
      <DataTable columns={columns} rows={rows} pageSize={10} searchKeys={["name", "phone", "email", "group"]} emptyIcon={Contact} emptyTitle="No contacts yet" emptyMessage="Add a contact or import from a file." />

      <Modal open={open} onClose={() => setOpen(false)} title="Add contact"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={add}>Add contact</Button></>}>
        <div className="space-y-4">
          <Field label="Full name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Kwame Mensah" /></Field>
          <Field label="Phone number" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+233 20 123 4567" /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Group"><Select value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })}>{GROUPS.map((g) => <option key={g.id}>{g.name}</option>)}</Select></Field>
        </div>
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Delete contact" confirmLabel="Delete"
        message={`Remove ${del?.name} from your contacts? This cannot be undone.`}
        onConfirm={() => { setRows((r) => r.filter((x) => x.id !== del.id)); toast.success("Contact deleted"); }} />
    </>
  );
}

export function Groups() {
  const toast = useToast();
  const [groups, setGroups] = useState(GROUPS);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const largestGroupSize = Math.max(1, ...groups.map((group) => group.count));
  const create = () => {
    if (!name.trim()) return toast.error("Enter a group name");
    setGroups((g) => [{ id: `g${Date.now()}`, name, slug: name.toLowerCase().replace(/\s+/g, "-"), count: 0, updated: new Date().toISOString() }, ...g]);
    toast.success("Group created"); setOpen(false); setName("");
  };
  return (
    <>
      <PageHeader title="Contact groups" subtitle="Audiences you can send a campaign to in one step. Bars compare each group with your largest."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>New group</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => {
          const shareOfLargestGroup = Math.round((g.count / largestGroupSize) * 100);
          return (
            <Card key={g.id} className="group flex flex-col p-5 transition hover:shadow-lift">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-sans text-[15px] font-semibold text-navy-900">{g.name}</h3>
                <button aria-label={`Delete ${g.name}`} onClick={() => { setGroups((x) => x.filter((y) => y.id !== g.id)); toast.success("Group deleted"); }}
                  className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-navy-300 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
              </div>
              <p className="mt-5 font-display text-[34px] font-semibold leading-none tracking-display text-navy-900 tabular">{fmtInt(g.count)}</p>
              <p className="mt-1.5 text-[13px] text-navy-500">contacts</p>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(2, shareOfLargestGroup)}%` }} />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5 text-[12.5px] text-navy-500">
                <span>Updated {relTime(g.updated)}</span>
                <Link to="/app/contacts" className="font-semibold text-brand-700 hover:text-brand-800">View contacts</Link>
              </div>
            </Card>
          );
        })}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Create contact group"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={create}>Create group</Button></>}>
        <Field label="Group name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VIP Members" /></Field>
      </Modal>
    </>
  );
}

export function ImportContacts() {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [group, setGroup] = useState(GROUPS[0].name);
  const [done, setDone] = useState(false);
  return (
    <>
      <PageHeader title="Import contacts" subtitle="Bring contacts in from a CSV or Excel file." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardBody className="space-y-5">
              <Field label="Target group"><Select value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map((g) => <option key={g.id}>{g.name}</option>)}</Select></Field>
              <div>
                <label className="nb-label">Upload file</label>
                <label className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed px-6 py-14 text-center transition ${file ? "border-brand-500 bg-brand-50/50" : "border-line-strong bg-surface-muted/50 hover:border-brand-400 hover:bg-brand-50/30"}`}>
                  <span className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-white text-navy-600 shadow-card">{file ? <FileSpreadsheet size={20} className="text-brand-600" /> : <Upload size={20} />}</span>
                  <p className="mt-4 text-[15px] font-semibold text-navy-900">{file ? file.name : "Choose a file or drag it here"}</p>
                  <p className="mt-1 text-[13px] text-navy-500">{file ? "Ready to import. Choose another file to replace it." : "CSV, XLS or XLSX, up to 10 MB"}</p>
                  <input type="file" accept=".csv,.xls,.xlsx" className="hidden" onChange={(e) => { setFile(e.target.files[0]); setDone(false); }} />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setFile(null); setDone(false); }}>Clear</Button>
                <Button icon={CheckCircle2} disabled={!file} onClick={() => { setDone(true); toast.success("Import complete (demo). 2,140 contacts added"); }}>Import contacts</Button>
              </div>
              {done && <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={16} className="shrink-0" /> Imported 2,140 contacts into {group}. 12 duplicates were skipped.</div>}
            </CardBody>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Format your file" subtitle="The first row must name the columns" />
            <CardBody className="space-y-4 text-sm text-navy-700">
              <div className="overflow-hidden rounded-lg border border-line font-mono text-[11.5px]">
                <div className="grid grid-cols-3 bg-surface-muted font-semibold text-navy-800"><span className="px-2.5 py-2">name</span><span className="px-2.5 py-2">phone</span><span className="px-2.5 py-2">email</span></div>
                <div className="grid grid-cols-3 border-t border-line-soft text-navy-600"><span className="px-2.5 py-2">Kwame M.</span><span className="px-2.5 py-2">+23320…</span><span className="px-2.5 py-2">k@mail.gh</span></div>
              </div>
              <ol className="space-y-2.5 text-[13.5px] text-navy-600">
                {["Include a phone number for every row.", "Numbers can be local (020…) or international (+233…).", "Rows with a number already in the group are skipped."].map((instruction, instructionIndex) => (
                  <li key={instruction} className="flex gap-2.5"><span className="font-semibold text-navy-400 tabular">{instructionIndex + 1}.</span>{instruction}</li>
                ))}
              </ol>
              <Button variant="outline" size="sm" icon={Download} onClick={() => toast.info("Sample template downloaded (demo)")}>Download sample file</Button>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

export function ExportContacts() {
  const toast = useToast();
  const [group, setGroup] = useState("all");
  const [format, setFormat] = useState("csv");
  return (
    <>
      <PageHeader title="Export contacts" subtitle="Download your contacts for backup or analysis." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Export options" />
          <CardBody className="space-y-4">
            <Field label="Group"><Select value={group} onChange={(e) => setGroup(e.target.value)}><option value="all">All contacts ({fmtInt(CONTACTS.length)})</option>{GROUPS.map((g) => <option key={g.id} value={g.slug}>{g.name} ({fmtInt(g.count)})</option>)}</Select></Field>
            <Field label="Format">
              <div className="grid grid-cols-2 gap-3">
                {[["csv", FileText, "CSV file"], ["xlsx", FileSpreadsheet, "Excel file"]].map(([v, Icon, l]) => (
                  <button key={v} type="button" aria-pressed={format === v} onClick={() => setFormat(v)} className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${format === v ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-line hover:border-line-strong hover:bg-surface-muted/60"}`}>
                    <Icon size={22} className={format === v ? "text-brand-600" : "text-navy-500"} />
                    <span className="text-sm font-medium text-navy-900">{l}</span>
                  </button>
                ))}
              </div>
            </Field>
            <Button className="w-full" icon={Download} onClick={() => toast.success(`Export started (demo). Your ${format.toUpperCase()} download will start shortly`)}>Export contacts</Button>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent exports" />
          <div className="divide-y divide-line-soft border-t border-line">
            {[["all-contacts.csv", "2 days ago", "18,420 rows"], ["vip-members.xlsx", "1 week ago", "1,240 rows"], ["accra-region.csv", "2 weeks ago", "9,630 rows"]].map(([f, t, r]) => (
              <div key={f} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface-muted text-navy-500"><FileText size={16} /></span><div><p className="font-mono text-[13px] text-navy-900">{f}</p><p className="text-[12.5px] text-navy-500">{r}, {t}</p></div></div>
                <Button size="sm" variant="ghost" aria-label="Download again" icon={Download} onClick={() => toast.info("Re-downloading (demo)")} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
