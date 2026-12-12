import { AlertTriangle } from "lucide-react";
import Modal from "./Modal";
import Button from "./Button";

export default function Confirm({ open, onClose, onConfirm, title = "Are you sure?", message, confirmLabel = "Confirm", danger }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={() => { onConfirm?.(); onClose?.(); }}>{confirmLabel}</Button>
      </>}>
      <div className="flex gap-3.5">
        {danger && <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600 ring-1 ring-inset ring-red-100"><AlertTriangle size={19} /></span>}
        <p className="pt-0.5 text-sm leading-relaxed text-navy-700">{message}</p>
      </div>
    </Modal>
  );
}
