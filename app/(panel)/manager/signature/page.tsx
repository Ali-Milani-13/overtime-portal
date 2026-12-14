"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import FileUpload from "@/components/ui/file-upload";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { unwrapPage, type Sign } from "@/libs/api/types";

export default function ManagerSignaturePage() {
  const { user, role, isAuthLoaded } = useAuth();
  const toast = useToast();
  const [sign, setSign] = useState<Sign | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const ownerId = user?.id;
  useEffect(() => {
    if (!isAuthLoaded || !ownerId || role !== "manager") { setLoading(false); return; }
    let alive = true;
    setLoading(true); setError("");
    api.signs.getAll({ userId: ownerId, pageSize: 1 })
      .then(result => { if (alive) setSign(unwrapPage(result)[0] ?? null); })
      .catch(cause => { if (alive) setError(cause instanceof Error ? cause.message : "Could not load the signature"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [isAuthLoaded, ownerId, role, reload]);
  if (!isAuthLoaded) return null;
  if (role !== "manager") return <p role="alert">This page is for unit managers.</p>;
  async function save() {
    if (!ownerId || !file || busy) return;
    setBusy(true);
    try {
      if (sign) await api.signs.update(sign.id, { userId: ownerId, file });
      else await api.signs.create({ userId: ownerId, file });
      setFile(null); setReload(v => v + 1);
      window.dispatchEvent(new Event("meridian:signature"));
      toast.success("Your signature was saved.");
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not save the signature"); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!sign || busy || !window.confirm("Remove your current signature?")) return;
    setBusy(true);
    try {
      await api.signs.remove(sign.id); setSign(null); setFile(null);
      setReload(v => v + 1); window.dispatchEvent(new Event("meridian:signature"));
      toast.success("Your signature was removed.");
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not remove the signature"); }
    finally { setBusy(false); }
  }
  const preview = sign?.path ? (/^https?:\/\//i.test(sign.path) || sign.path.startsWith("/") ? sign.path : `/${sign.path}`) : null;
  return <div className="space-y-6">
    <PageHeader title="My signature" subtitle="Save or replace your unit-manager signature (this account only)" />
    <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
      {loading ? <p>Loading signature...</p> : <>
        <p className="text-sm font-bold">{sign ? "Your signature is on file." : "You have not saved a signature yet."}</p>
        <FileUpload label={sign ? "New image to replace it" : "Upload signature image"}
          file={file} onFileChange={setFile} existingUrl={preview} disabled={busy} hint="PNG or JPEG, up to 2 MB" />
        <div className="flex flex-wrap gap-3"><MainButton text={busy ? "Saving..." : sign ? "Replace signature" : "Save signature"}
          disabled={!file || busy} onClick={() => { void save(); }} />
          {sign && <MainButton text="Remove signature" variant="danger" disabled={busy} onClick={() => { void remove(); }} />}</div>
      </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  </div>;
}
