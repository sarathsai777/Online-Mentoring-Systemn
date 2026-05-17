import { useState, useEffect } from "react";
import { SectionCard } from "@/components/ui/SectionCard";
import { Upload, Download, FileText, FileArchive, Presentation, X, Trash2 } from "lucide-react";
import { mentorApi } from "@/lib/api";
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
  fileType?: string;
  uploadedBy?: { name?: string; _id?: string };
  createdAt: string;
  category?: string;
}

export default function ResourceSharing() {
  const [showUpload, setShowUpload] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("notes");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const loadResources = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await mentorApi.getResources({ search: search || undefined, limit: 50 });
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setUploadFile(f || null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setUploadFile(f);
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      setError("Please select a file");
      return;
    }
    const title = (uploadTitle || uploadFile.name).trim();
    if (!title) {
      setError("Please enter a title");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("title", title);
      formData.append("category", uploadCategory);
      await mentorApi.uploadResource(formData);
      setUploadTitle("");
      setUploadFile(null);
      setShowUpload(false);
      await loadResources();
    } catch (e: any) {
      setError(e.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, fileName: string) => {
    if (!window.confirm(`Delete "${fileName}"? This cannot be undone.`)) return;
    try {
      await mentorApi.deleteResource(id);
      await loadResources();
    } catch (e: any) {
      setError(e.message || "Delete failed");
    }
  };

  const handleDownload = async (r: ResourceItem) => {
    try {
      await mentorApi.downloadResource(r._id, r.fileName);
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
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all"
        >
          <Upload size={16} /> Upload Material
        </button>
      </div>

      {error && (
        <div className="px-4 py-2 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      {showUpload && (
        <SectionCard
          title="Upload Resource"
          action={
            <button onClick={() => setShowUpload(false)} className="p-1 hover:bg-muted rounded">
              <X size={14} />
            </button>
          }
        >
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
              dragOver ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            <Upload size={32} className="mx-auto text-muted-foreground mb-3" />
            <p className="font-medium text-sm">Drag & drop a file here</p>
            <p className="text-xs text-muted-foreground mt-1 mb-4">or click to browse</p>
            <input
              type="file"
              id="file-upload"
              className="hidden"
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.rar,.mp4,.mp3,.jpeg,.jpg,.png,.gif"
            />
            <label
              htmlFor="file-upload"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium cursor-pointer hover:bg-primary/90 transition-all"
            >
              Browse Files
            </label>
            {uploadFile && (
              <p className="mt-3 text-sm text-muted-foreground truncate max-w-xs mx-auto">
                {uploadFile.name} ({(uploadFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Title</label>
              <input
                placeholder="Resource title"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Category</label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="notes">Lecture Notes</option>
                <option value="assignments">Assignment</option>
                <option value="papers">Reference</option>
                <option value="videos">Videos</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <button
            onClick={handleUpload}
            disabled={uploading || !uploadFile}
            className="mt-4 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-60"
          >
            {uploading ? "Uploading…" : "Upload Resource"}
          </button>
        </SectionCard>
      )}

      <SectionCard
        title="Shared Resources"
        subtitle={loading ? "Loading…" : `${resources.length} files uploaded`}
      >
        {loading ? (
          <div className="py-8 text-center text-muted-foreground text-sm">Loading resources…</div>
        ) : resources.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground text-sm">No resources yet. Upload one above.</div>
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
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => handleDownload(file)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-primary hover:bg-primary/10 rounded-lg transition-colors"
                    >
                      <Download size={13} /> Download
                    </button>
                    <button
                      onClick={() => handleDelete(file._id, file.fileName)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
