import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { Download, FileText, FileArchive, Presentation } from "lucide-react";
import { studentApi } from "@/lib/api";
import { format } from "date-fns";

const fileIcons: Record<string, React.ElementType> = {
  pdf: FileText,
  doc: FileText,
  docx: FileText,
  ppt: Presentation,
  pptx: Presentation,
  zip: FileArchive,
};
const fileColors: Record<string, string> = {
  pdf: "text-red-500 bg-red-50",
  doc: "text-blue-500 bg-blue-50",
  docx: "text-blue-500 bg-blue-50",
  ppt: "text-orange-500 bg-orange-50",
  pptx: "text-orange-500 bg-orange-50",
  zip: "text-purple-500 bg-purple-50",
};

function getExt(name: string): string {
  const m = name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : "";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

interface ResourceItem {
  _id: string;
  title?: string;
  fileName: string;
  fileSize: number;
  uploadedBy?: { name?: string };
  createdAt: string;
}

export default function StudentResources() {
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const loadResources = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await studentApi.getResources({ search: search || undefined, limit: 50 });
      setResources(data.resources || []);
    } catch (e: any) {
      setError(e.message || "Failed to load resources");
      setResources([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResources();
  }, [search]);

  const handleDownload = async (r: ResourceItem) => {
    try {
      await studentApi.downloadResource(r._id, r.fileName);
    } catch (e: any) {
      setError(e.message || "Download failed");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <input
          type="search"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {error && (
        <div className="px-4 py-2 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <SectionCard
        title="Shared Resources"
        subtitle={loading ? "Loading…" : `${resources.length} files`}
      >
        {loading ? (
          <div className="py-8 text-center text-muted-foreground text-sm">Loading resources…</div>
        ) : resources.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground text-sm">No resources available.</div>
        ) : (
          <div className="space-y-2">
            {resources.map((file) => {
              const ext = getExt(file.fileName);
              const FileIcon = fileIcons[ext] || FileText;
              const colorClass = fileColors[ext] || "text-muted-foreground bg-muted";
              const uploaderName = file.uploadedBy?.name || "Mentor";
              const date = file.createdAt ? format(new Date(file.createdAt), "MMM d, yyyy") : "—";
              return (
                <div
                  key={file._id}
                  className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors border border-transparent hover:border-border"
                >
                  <div className={`p-2.5 rounded-lg ${colorClass}`}>
                    <FileIcon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{file.title || file.fileName}</p>
                    <p className="text-xs text-muted-foreground">
                      {uploaderName} · {date} · {formatSize(file.fileSize)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDownload(file)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-primary hover:bg-primary/10 rounded-lg transition-colors flex-shrink-0"
                  >
                    <Download size={13} /> Download
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
