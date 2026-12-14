import ArchiveView from "@/components/overtime/archive-view";

export default function FinanceArchivePage() {
  return (
    <ArchiveView
      title="Overtime archive"
      subtitle="Finally approved records — search, reporting and monthly export"
      serverExport
    />
  );
}
