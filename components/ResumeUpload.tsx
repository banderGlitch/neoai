"use client";
import { useRef, useState } from "react";

interface Props {
  onUploaded: (data: { totalYears: number; primaryRole: string | null; skillCount: number }) => void;
}

export function ResumeUpload({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function uploadFile(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/resume/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Upload failed");
      }
      onUploaded({
        totalYears: data.totalYears ?? 0,
        primaryRole: data.primaryRole ?? null,
        skillCount: (data.skills ?? []).length,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) uploadFile(f);
      }}
      className={`neo-card border-dashed ${drag ? "border-neo-500 bg-neo-50/40" : "border-slate-200"} text-center`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept=".pdf,.docx,.txt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) uploadFile(f);
        }}
      />
      <div className="text-3xl">📄</div>
      <h3 className="mt-2 font-semibold text-slate-900">Upload your resume</h3>
      <p className="text-sm text-slate-500 mt-1">PDF, DOCX or TXT, max 10MB. Neo will extract your skills automatically.</p>
      <div className="mt-4 flex justify-center gap-2">
        <button onClick={() => inputRef.current?.click()} className="neo-btn-primary" disabled={busy}>
          {busy ? "Parsing…" : "Choose file"}
        </button>
      </div>
      {err ? <p className="mt-3 text-sm text-rose-600">{err}</p> : null}
    </div>
  );
}
