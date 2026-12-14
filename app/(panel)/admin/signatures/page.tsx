"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import FileUpload from "@/components/ui/file-upload";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import SearchableSelect from "@/components/ui/searchable-select";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { unwrapPage, type Sign, type User } from "@/libs/api/types";
import { formatJalali } from "@/libs/utils/jalali";

export default function SignatureAdministrationPage() {
  const { role } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [sign, setSign] = useState<Sign | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [usersAttempt, setUsersAttempt] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    if (role !== "superadmin") return;
    let cancelled = false;
    setUsersLoading(true); setUsersError("");
    api.users.getAllPages().then(result => { if (!cancelled) setUsers(result); })
      .catch(cause => { if (!cancelled) setUsersError(cause instanceof Error ? cause.message : "Could not load users."); })
      .finally(() => { if (!cancelled) setUsersLoading(false); });
    return () => { cancelled = true; };
  }, [role, usersAttempt]);

  useEffect(() => {
    setSign(null); setFile(null); setError(""); setDeleteOpen(false);
    if (!ownerId || role !== "superadmin") { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    api.signs.getAll({ userId: ownerId, pageSize: 1 }).then(result => {
      if (!cancelled) setSign(unwrapPage(result)[0] ?? null);
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load the signature.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ownerId, role, attempt]);

  async function save() {
    if (inFlight.current || !file || !ownerId || loading || error || role !== "superadmin") return;
    inFlight.current = true; setBusy(true);
    try {
      if (sign) await api.signs.update(sign.id, { userId: ownerId, file });
      else await api.signs.create({ userId: ownerId, file });
      toast.success("The user's signature has been saved.");
      window.dispatchEvent(new Event("meridian:signature")); setAttempt(value => value + 1);
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not save the signature."); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function remove() {
    if (inFlight.current || !sign || role !== "superadmin") return;
    inFlight.current = true; setBusy(true);
    try {
      await api.signs.remove(sign.id); setDeleteOpen(false);
      toast.success("The user's signature has been deleted.");
      window.dispatchEvent(new Event("meridian:signature")); setAttempt(value => value + 1);
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Could not delete the signature."); }
    finally { inFlight.current = false; setBusy(false); }
  }

  if (role !== "superadmin") return null;
  const owner = users.find(user => user.id === ownerId);
  const preview = sign?.path ? (/^https?:\/\//i.test(sign.path) || sign.path.startsWith("/") ? sign.path : `/${sign.path}`) : null;
  return <div className="space-y-6">
    <PageHeader title="Signature management" subtitle="System administrators can add, replace and delete users' signature images" />
    <section className="space-y-5 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
      <SearchableSelect label="Signature owner" value={ownerId} disabled={usersLoading || busy}
        placeholder={usersLoading ? "Loading users..." : "Select a user"}
        options={users.map(user => ({ value: user.id, label: `${user.employeeName || user.userName} — ${user.userName}` }))}
        onChange={value => { if (value === ownerId) return; setSign(null); setFile(null); setError(""); setLoading(Boolean(value)); setOwnerId(value); }} />
      {usersError && <div role="alert" className="space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700"><p>{usersError}</p>
        <MainButton text="Reload users" variant="outline" onClick={() => setUsersAttempt(value => value + 1)} /></div>}
      {!ownerId ? <p className="text-sm leading-7 text-gray-500">Search by first name, last name or username, then choose the signature owner. The image is stored on that account.</p>
        : loading ? <p role="status" className="flex items-center gap-2 py-8 text-sm text-gray-500"><LoadingSpinner />Loading signature...</p>
        : error ? <div role="alert" className="space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700"><p>{error}</p><MainButton text="Check signature again" variant="outline" onClick={() => setAttempt(value => value + 1)} /></div>
        : <div className="space-y-5">
          <div className="rounded-2xl bg-primary/5 p-4"><h2 className="font-bold text-gray-900">{owner?.employeeName || owner?.userName}</h2>
            <p className="mt-1 text-xs text-gray-500">{sign ? `Latest active signature, recorded on ${formatJalali(sign.createdAt)}` : "No signature is recorded for this account."}</p></div>
          {preview && <div className="space-y-3 rounded-2xl border border-gray-200 p-4"><p className="text-sm font-bold text-gray-700">Active signature</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="User's active signature" className="max-h-40 max-w-full rounded-xl bg-white object-contain" /></div>}
          <FileUpload key={ownerId} label={sign ? "Replacement signature image" : "Signature image"} file={file} onFileChange={setFile} disabled={busy}
            hint="PNG or JPEG, up to 2 MB" />
          <div className="flex flex-wrap justify-end gap-3">
            {sign && <MainButton text="Delete active signature" variant="danger" disabled={busy} onClick={() => setDeleteOpen(true)} />}
            <MainButton text={<>{busy && <LoadingSpinner />}{busy ? "Saving..." : sign ? "Save replacement image" : "Save signature"}</>}
              disabled={busy || !file} aria-busy={busy} onClick={save} />
          </div>
        </div>}
    </section>
    <ConfirmDialog open={deleteOpen} onClose={() => { if (!busy) setDeleteOpen(false); }} onConfirm={remove} loading={busy}
      title="Delete user signature" confirmText="Delete signature" message={`${owner?.employeeName || owner?.userName || "this user"}'s active signature will be deleted. Continue?`} />
  </div>;
}
