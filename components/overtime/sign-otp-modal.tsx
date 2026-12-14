"use client";
import { useRef, useState } from "react";
import Modal from "@/components/ui/modal";
import MainButton from "@/components/button";
interface Props { open: boolean; onClose: () => void; itemCount: number; totalHours: number; onSigned: () => void | Promise<void> }
export default function SignOtpModal({ open, onClose, itemCount, totalHours, onSigned }: Props) {
  const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const busy = useRef(false);
  async function submit() {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError("");
    try { await onSigned(); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not submit the request."); }
    finally { busy.current = false; setLoading(false); }
  }
  return <Modal open={open} onClose={() => { if (!busy.current) { setError(""); onClose(); } }} title="Confirm overtime request"
    footer={<><MainButton text={loading ? "Submitting..." : "Confirm and submit"} onClick={() => { void submit(); }} disabled={loading || !itemCount} />
      <MainButton text="Cancel" variant="outline" onClick={onClose} disabled={loading} /></>}>
    <p className="text-sm leading-8">This submits overtime for {itemCount.toLocaleString("en-GB")} people, {totalHours.toLocaleString("en-GB")} hours in total, and sends it for review.</p>
    {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
  </Modal>;
}
