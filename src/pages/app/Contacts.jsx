import { useMemo, useState } from "react";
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
import { useAuth } from "../../lib/auth.jsx";
import { fmtInt, fmtDate, relTime } from "../../lib/format";

const DEFAULT_GROUPS = [
  { id: "g-general", name: "General", slug: "general", updated: new Date().toISOString() },
];

const storageKey = (uid, suffix) => `nxb.${uid || "anon"}.${suffix}.v1`;

function loadList(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveList(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function useContactStore() {
  const { user } = useAuth();
  const cKey = storageKey(user?.id, "contacts");
  const gKey = storageKey(user?.id, "groups");

  const [contacts, setContactsState] = useState(() => loadList(cKey, []));
  const [groups, setGroupsState] = useState(() => {
    const g = loadList(gKey, DEFAULT_GROUPS);
    return g.length ? g : DEFAULT_GROUPS;
  });

  const setContacts = (updater) => {
    setContactsState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveList(cKey, next);
      return next;
    });
  };

  const setGroups = (updater) => {
    setGroupsState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveList(gKey, next);
      return next;
    });
  };

  return { contacts, setContacts, groups, setGroups };
}

const AVATAR_TINTS = ["bg-brand-50 text-brand-800", "bg-gold-50 text-gold-700", "bg-navy-100 text-navy-700", "bg-emerald-50 text-emerald-800"];
const avatarTintForName = (fullName) => AVATAR_TINTS[[...(fullName || "A")].reduce((total, c) => total + c.charCodeAt(0), 0) % AVATAR_TINTS.length];
const initialsForName = (fullName) => (fullName || "C").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function downloadCsvFile(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function Contacts() {
  const toast = useToast();
  const { contacts: rows, setContacts: setRows, groups } = useContactStore();
  const defaultGroup = groups[0]?.name || "General";

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [del, setDel] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", group: defaultGroup });

  const openAdd = () => {
    setEditingId(null);
    setForm({ name: "", phone: "", email: "", group: groups[0]?.name || "General" });
    setOpen(true);
  };

  const openEdit = (r) => {
    setEditingId(r.id);
    setForm({ name: r.name, phone: r.phone, email: r.email || "", group: r.group || defaultGroup });
    setOpen(true);
  };

  const saveContact = () => {
    if (!form.name.trim() || !form.phone.trim()) return toast.error("Name and phone are required");
    if (editingId) {
      setRows((prev) => prev.map((x) => (x.id === editingId ? { ...x, ...form } : x)));
      toast.success("Contact updated");
    } else {
      setRows((prev) => [{ id: `ct${Date.now()}`, tags: [], added: new Date().toISOString(), ...form }, ...prev]);
      toast.success("Contact added");
    }
    setOpen(false);
  };

  const columns = [
    { key: "name", header: "Name", render: (r) => (
      <div className="flex items-center gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-[12px] font-semibold ${avatarTintForName(r.name)}`}>{initialsForName(r.name)}</span>
        <div className="min-w-0"><p className="truncate font-medium text-navy-900">{r.name}</p><p className="truncate text-[12.5px] text-navy-500">{r.email || "No email on file"}</p></div>
      </div>
    ) },
    { key: "phone", header: "Phone", render: (r) => <span className="font-mono text-xs text-navy-700 tabular">{r.phone}</span> },
    { key: "group", header: "Group", render: (r) => <Badge tone="navy">{r.group || "General"}</Badge> },
    { key: "added", header: "Added", render: (r) => <span className="text-navy-500">{fmtDate(r.added)}</span> },
    { key: "id", header: "", sortable: false, align: "right", render: (r) => (
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="ghost" aria-label="Edit contact" icon={Pencil} onClick={() => openEdit(r)} />
        <Button size="sm" variant="ghost" aria-label="Delete contact" icon={Trash2} onClick={() => setDel(r)} />
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Contacts" subtitle="Everyone you can message, in one directory."
        actions={<><Button as={Link} to="/app/import" variant="outline" icon={Upload}>Import</Button><Button icon={UserPlus} onClick={openAdd}>Add contact</Button></>} />
      <StatGroup columns={3} className="mb-5">
        <StatCard label="Total contacts" value={fmtInt(rows.length)} icon={Contact} tone="brand" />
        <StatCard label="Contact groups" value={fmtInt(groups.length)} icon={Users2} tone="navy" />
        <StatCard label="With email" value={fmtInt(rows.filter((r) => r.email).length)} icon={CheckCircle2} tone="green" />
      </StatGroup>
      <DataTable columns={columns} rows={rows} pageSize={10} searchKeys={["name", "phone", "email", "group"]} emptyIcon={Contact} emptyTitle="No contacts yet" emptyMessage="Add a contact or import a CSV file to build your SMS directory." />

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? "Edit contact" : "Add contact"}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button icon={Plus} onClick={saveContact}>{editingId ? "Save changes" : "Add contact"}</Button></>}>
        <div className="space-y-4">
          <Field label="Full name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Kwame Mensah" /></Field>
          <Field label="Phone number" required><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+233 20 123 4567" /></Field>
          <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="kwame@company.gh" /></Field>
          <Field label="Group">
            <Select value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value })}>
              {groups.map((g) => <option key={g.id} value={g.name}>{g.name}</option>)}
            </Select>
          </Field>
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
  const { contacts, groups, setGroups } = useContactStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const groupsWithCounts = useMemo(() => (
    groups.map((g) => ({
      ...g,
      count: contacts.filter((c) => (c.group || "General") === g.name).length,
    }))
  ), [groups, contacts]);

  const largestGroupSize = Math.max(1, ...groupsWithCounts.map((g) => g.count));

  const create = () => {
    const clean = name.trim();
    if (!clean) return toast.error("Enter a group name");
    if (groups.some((g) => g.name.toLowerCase() === clean.toLowerCase())) return toast.error("That group already exists");
    setGroups((g) => [{ id: `g-${Date.now()}`, name: clean, slug: clean.toLowerCase().replace(/\s+/g, "-"), updated: new Date().toISOString() }, ...g]);
    toast.success("Group created");
    setOpen(false);
    setName("");
  };

  return (
    <>
      <PageHeader title="Contact groups" subtitle="Audiences you can send a campaign to in one step."
        actions={<Button icon={Plus} onClick={() => setOpen(true)}>New group</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groupsWithCounts.map((g) => {
          const shareOfLargestGroup = Math.round((g.count / largestGroupSize) * 100);
          return (
            <Card key={g.id} className="group flex flex-col p-5 transition hover:shadow-lift">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-sans text-[15px] font-semibold text-navy-900">{g.name}</h3>
                {groups.length > 1 && (
                  <button aria-label={`Delete ${g.name}`} onClick={() => { setGroups((x) => x.filter((y) => y.id !== g.id)); toast.success("Group deleted"); }}
                    className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-navy-300 transition hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
                )}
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
        <Field label="Group name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VIP Members" autoFocus /></Field>
      </Modal>
    </>
  );
}

export function ImportContacts() {
  const toast = useToast();
  const { contacts, setContacts, groups } = useContactStore();
  const [file, setFile] = useState(null);
  const [group, setGroup] = useState(() => groups[0]?.name || "General");
  const [summary, setSummary] = useState(null);

  const handleImport = async () => {
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) return toast.error("File is empty");

      const first = lines[0].toLowerCase();
      const startIdx = first.includes("phone") || first.includes("name") ? 1 : 0;
      const existingPhones = new Set(contacts.map((c) => c.phone.replace(/\s+/g, "")));
      const added = [];
      let skipped = 0;

      for (let i = startIdx; i < lines.length; i++) {
        const parts = lines[i].split(",").map((p) => p.replace(/^"|"$/g, "").trim());
        const name = parts[0] || `Contact ${i}`;
        const phone = parts[1] || parts[0];
        const email = parts[2] || "";
        if (!phone || !/\d{6,}/.test(phone)) { skipped++; continue; }
        const norm = phone.replace(/\s+/g, "");
        if (existingPhones.has(norm)) { skipped++; continue; }
        existingPhones.add(norm);
        added.push({ id: `ct-${Date.now()}-${i}`, name, phone, email, group, tags: [], added: new Date().toISOString() });
      }

      if (added.length > 0) setContacts((prev) => [...added, ...prev]);
      setSummary({ added: added.length, skipped, group });
      toast.success(`Imported ${added.length} contact${added.length === 1 ? "" : "s"} into ${group}`);
    } catch {
      toast.error("Could not parse file. Please upload a valid CSV.");
    }
  };

  const downloadSample = () => {
    downloadCsvFile("nexbridge-contacts-sample.csv", ["name", "phone", "email"], [
      ["Kwame Mensah", "+233201234567", "kwame@example.com"],
      ["Ama Osei", "+233241234567", "ama@example.com"],
    ]);
    toast.success("Sample CSV downloaded");
  };

  return (
    <>
      <PageHeader title="Import contacts" subtitle="Bring contacts in from a CSV file directly into your directory." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardBody className="space-y-5">
              <Field label="Target group">
                <Select value={group} onChange={(e) => setGroup(e.target.value)}>
                  {groups.map((g) => <option key={g.id} value={g.name}>{g.name}</option>)}
                </Select>
              </Field>
              <div>
                <label className="nb-label">Upload CSV file</label>
                <label className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed px-6 py-14 text-center transition ${file ? "border-brand-500 bg-brand-50/50" : "border-line-strong bg-surface-muted/50 hover:border-brand-400 hover:bg-brand-50/30"}`}>
                  <span className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-white text-navy-600 shadow-card">{file ? <FileSpreadsheet size={20} className="text-brand-600" /> : <Upload size={20} />}</span>
                  <p className="mt-4 text-[15px] font-semibold text-navy-900">{file ? file.name : "Choose a CSV file or drag it here"}</p>
                  <p className="mt-1 text-[13px] text-navy-500">{file ? "Ready to import. Choose another file to replace it." : "CSV format (name, phone, email)"}</p>
                  <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] || null); setSummary(null); }} />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setFile(null); setSummary(null); }}>Clear</Button>
                <Button icon={CheckCircle2} disabled={!file} onClick={handleImport}>Import contacts</Button>
              </div>
              {summary && (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <CheckCircle2 size={16} className="shrink-0" />
                  Imported {fmtInt(summary.added)} contact{summary.added === 1 ? "" : "s"} into {summary.group}.{summary.skipped > 0 ? ` ${summary.skipped} duplicate or invalid rows skipped.` : ""}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Format your file" subtitle="Comma-separated columns" />
            <CardBody className="space-y-4 text-sm text-navy-700">
              <div className="overflow-hidden rounded-lg border border-line font-mono text-[11.5px]">
                <div className="grid grid-cols-3 bg-surface-muted font-semibold text-navy-800"><span className="px-2.5 py-2">name</span><span className="px-2.5 py-2">phone</span><span className="px-2.5 py-2">email</span></div>
                <div className="grid grid-cols-3 border-t border-line-soft text-navy-600"><span className="px-2.5 py-2">Kwame M.</span><span className="px-2.5 py-2">+23320…</span><span className="px-2.5 py-2">k@mail.gh</span></div>
              </div>
              <ol className="space-y-2.5 text-[13.5px] text-navy-600">
                {["Include a phone number for every row.", "Numbers can be local (020…) or international (+233…).", "Duplicate phone numbers are automatically skipped."].map((instruction, i) => (
                  <li key={instruction} className="flex gap-2.5"><span className="font-semibold text-navy-400 tabular">{i + 1}.</span>{instruction}</li>
                ))}
              </ol>
              <Button variant="outline" size="sm" icon={Download} onClick={downloadSample}>Download sample CSV</Button>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

export function ExportContacts() {
  const toast = useToast();
  const { contacts, groups } = useContactStore();
  const [group, setGroup] = useState("all");

  const selectedContacts = useMemo(
    () => (group === "all" ? contacts : contacts.filter((c) => (c.group || "General") === group)),
    [contacts, group]
  );

  const handleExport = () => {
    if (!selectedContacts.length) return toast.info("No contacts in this selection to export");
    downloadCsvFile(
      `nexbridge-contacts-${group === "all" ? "all" : group.toLowerCase().replace(/\s+/g, "-")}.csv`,
      ["name", "phone", "email", "group", "added"],
      selectedContacts.map((c) => [c.name, c.phone, c.email, c.group, c.added])
    );
    toast.success(`Exported ${selectedContacts.length} contact${selectedContacts.length === 1 ? "" : "s"}`);
  };

  return (
    <>
      <PageHeader title="Export contacts" subtitle="Download your saved contacts as CSV for backup or bulk campaigns." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Export options" />
          <CardBody className="space-y-4">
            <Field label="Group">
              <Select value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="all">All contacts ({fmtInt(contacts.length)})</option>
                {groups.map((g) => {
                  const count = contacts.filter((c) => (c.group || "General") === g.name).length;
                  return <option key={g.id} value={g.name}>{g.name} ({fmtInt(count)})</option>;
                })}
              </Select>
            </Field>
            <div className="flex items-center gap-3 rounded-xl border border-brand-500 bg-brand-50/50 p-4 text-sm">
              <FileText size={20} className="text-brand-600" />
              <div>
                <p className="font-medium text-navy-900">CSV Format (UTF-8)</p>
                <p className="text-xs text-navy-600">Compatible with Excel, Google Sheets, and NexBridge Bulk SMS.</p>
              </div>
            </div>
            <Button className="w-full" icon={Download} disabled={selectedContacts.length === 0} onClick={handleExport}>
              Export {fmtInt(selectedContacts.length)} contact{selectedContacts.length === 1 ? "" : "s"}
            </Button>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Directory summary" />
          <CardBody className="space-y-3 text-sm text-navy-600">
            <div className="flex justify-between"><span>Total saved contacts</span><span className="font-semibold text-navy-900">{fmtInt(contacts.length)}</span></div>
            <div className="flex justify-between"><span>Contact groups</span><span className="font-semibold text-navy-900">{fmtInt(groups.length)}</span></div>
            <div className="flex justify-between"><span>Selected for export</span><span className="font-semibold text-brand-700">{fmtInt(selectedContacts.length)}</span></div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
