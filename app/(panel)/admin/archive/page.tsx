import ArchiveView from "@/components/overtime/archive-view";

export default function AdminArchivePage() {
  return (
    <ArchiveView
      title="Overtime archive (whole organisation)"
      subtitle="Every unit, with reporting and export"
      serverExport
    />
  );
}
