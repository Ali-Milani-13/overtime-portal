"use client";

// Shared CRUD for reference-data pages (R1.1 — system administrator only)
// departments / subDepartments / thirdDepartments / positions

import { useEffect, useState } from "react";
import PageHeader from "@/components/page-header";
import MainButton from "@/components/button";
import DataTable, { type Column } from "@/components/data-table";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import StatusBadge from "@/components/ui/status-badge";
import TextField from "@/components/ui/text-field";
import SearchableSelect from "@/components/ui/searchable-select";
import { useToast } from "@/components/ui/toast";
import { api } from "@/libs/api/services";
import { unwrapPage, type PagedResult } from "@/libs/api/types";

type Kind = "departments" | "subDepartments" | "thirdDepartments" | "positions";

interface BaseInfoRow {
  id: string;
  isActive?: boolean;
  [key: string]: unknown;
}

interface CrudService {
  getAll: (params?: Record<string, string | number | undefined>) => Promise<PagedResult<BaseInfoRow>>;
  create: (payload: Record<string, unknown>) => Promise<BaseInfoRow>;
  update: (id: string, payload: Record<string, unknown>) => Promise<BaseInfoRow>;
  remove: (id: string) => Promise<void>;
}

const SERVICES: Record<Kind, CrudService> = {
  departments: api.departments as unknown as CrudService,
  subDepartments: api.subDepartments as unknown as CrudService,
  thirdDepartments: api.thirdDepartments as unknown as CrudService,
  positions: api.positions as unknown as CrudService,
};

const PARENT_SERVICES: Record<"departments" | "subDepartments", CrudService> = {
  departments: api.departments as unknown as CrudService,
  subDepartments: api.subDepartments as unknown as CrudService,
};

export interface BaseInfoManagerProps {
  kind: Kind;
  title: string;
  subtitle: string;
  nameLabel: string;
  nameField: string;
  parent?: {
    kind: "departments" | "subDepartments";
    field: string;
    label: string;
    nameField: string;
  };
  level?: { field: string; label: string };
}

export default function BaseInfoManager({
  kind,
  title,
  subtitle,
  nameLabel,
  nameField,
  parent,
  level,
}: BaseInfoManagerProps) {
  const toast = useToast();
  const service = SERVICES[kind];
  const [rows, setRows] = useState<BaseInfoRow[]>([]);
  const [parents, setParents] = useState<BaseInfoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BaseInfoRow | null>(null);
  const [form, setForm] = useState({ name: "", parentId: "", level: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    const tasks: Promise<unknown>[] = [service.getAll({ pageSize: 500 })];
    if (parent) tasks.push(PARENT_SERVICES[parent.kind].getAll({ pageSize: 500 }));
    Promise.all(tasks)
      .then((results) => {
        setRows(unwrapPage(results[0] as PagedResult<BaseInfoRow>));
        if (parent && results[1]) {
          setParents(unwrapPage(results[1] as PagedResult<BaseInfoRow>));
        }
        setLoading(false);
      })
      .catch((cause: Error) => {
        toast.error(cause.message || "Could not load reference data");
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parentNameMap = new Map<string, string>();
  parents.forEach((parentRow) => {
    parentNameMap.set(parentRow.id, String(parentRow[parent ? parent.nameField : ""] ?? ""));
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: "", parentId: "", level: "" });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (row: BaseInfoRow) => {
    setEditing(row);
    setForm({
      name: String(row[nameField] ?? ""),
      parentId: parent ? String(row[parent.field] ?? "") : "",
      level: level ? String(row[level.field] ?? "") : "",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async () => {
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = `${nameLabel} is required`;
    if (parent && !form.parentId) nextErrors.parentId = `${parent.label} is required`;
    if (level && form.level.trim() !== "" && !/^\d+$/.test(form.level.trim()))
      nextErrors.level = `${level.label} must be a number`;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: Record<string, unknown> = { [nameField]: form.name.trim() };
    if (parent) payload[parent.field] = form.parentId;
    if (level && form.level.trim() !== "") payload[level.field] = Number(form.level);

    setSaving(true);
    try {
      if (editing) {
        await service.update(editing.id, payload);
        toast.success("Changes saved");
      } else {
        await service.create(payload);
        toast.success("Saved");
      }
      setModalOpen(false);
      load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setBusy(true);
    try {
      await service.remove(deleteId);
      toast.success("Deleted");
      setDeleteId(null);
      load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not delete");
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<BaseInfoRow>[] = [{ key: nameField, label: nameLabel }];
  if (parent) {
    columns.push({
      key: parent.field,
      label: parent.label,
      render: (value) => parentNameMap.get(String(value ?? "")) || "-",
    });
  }
  if (level) {
    columns.push({
      key: level.field,
      label: level.label,
      align: "center",
      render: (value) =>
        value === null || value === undefined || value === "" ? "-" : String(value),
    });
  }
  columns.push({
    key: "isActive",
    label: "Status",
    align: "center",
    render: (value) => <StatusBadge status={value === false ? "inactive" : "active"} />,
  });

  const deleteTarget = rows.find((row) => row.id === deleteId);
  const deleteTargetName = deleteTarget ? String(deleteTarget[nameField] ?? "") : "";

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={title} subtitle={subtitle}>
        <MainButton text={`Add ${nameLabel}`} onClick={openAdd} />
      </PageHeader>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-24 text-sm text-gray-500">
          Loading...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          getRowId={(row) => row.id}
          searchKeys={parent ? [nameField, parent.nameField] : [nameField]}
          searchPlaceholder="Search..."
          filters={
            parent
              ? [
                  {
                    key: parent.field,
                    label: parent.label,
                    options: parents.map((parentRow) => ({
                      value: parentRow.id,
                      label: String(parentRow[parent.nameField] ?? ""),
                    })),
                  },
                ]
              : undefined
          }
          emptyText="Nothing has been added yet"
          rowActions={(row) => (
            <>
              <button
                type="button"
                title="Edit"
                onClick={() => openEdit(row)}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-primary/10 hover:text-primary"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                  />
                </svg>
              </button>
              <button
                type="button"
                title="Delete"
                onClick={() => setDeleteId(row.id)}
                className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>
            </>
          )}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${nameLabel}` : `Add ${nameLabel}`}
        footer={
          <>
            <MainButton text={saving ? "Saving..." : "Save"} onClick={handleSave} disabled={saving} />
            <MainButton text="Cancel" variant="outline" onClick={() => setModalOpen(false)} disabled={saving} />
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <TextField
            label={nameLabel}
            name="baseInfoName"
            required
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            error={errors.name}
          />
          {parent && (
            <SearchableSelect
              label={parent.label}
              name="baseInfoParent"
              required
              value={form.parentId}
              onChange={(value) => setForm((current) => ({ ...current, parentId: value }))}
              error={errors.parentId}
              placeholder="Select"
              options={parents.map((parentRow) => ({
                value: parentRow.id,
                label: String(parentRow[parent.nameField] ?? ""),
              }))}
            />
          )}
          {level && (
            <TextField
              label={`${level.label} (optional)`}
              name="baseInfoLevel"
              dir="ltr"
              inputMode="numeric"
              value={form.level}
              onChange={(event) =>
                setForm((current) => ({ ...current, level: event.target.value.replace(/\D/g, "") }))
              }
              error={errors.level}
            />
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={busy}
        title="Delete"
        confirmText="Delete"
        danger
        message={`Delete “${deleteTargetName}”?`}
      />
    </div>
  );
}
