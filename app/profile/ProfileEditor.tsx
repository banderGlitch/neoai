"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ResumeUpload } from "@/components/ResumeUpload";

interface SkillRow {
  name: string;
  display: string;
  level: string;
  years: number;
  primary: boolean;
}

interface ResumeView {
  fileName: string | null;
  totalYears: number;
  primaryRole: string | null;
  skills: SkillRow[];
}

interface Preferences {
  remoteOnly: boolean;
  preferredLocations: string;
  minSalaryLpa: number | null;
  roleType: string | null;
  autoApply: boolean;
  excludedCompanies: string;
}

export function ProfileEditor() {
  const [resume, setResume] = useState<ResumeView | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({
    remoteOnly: false,
    preferredLocations: "",
    minSalaryLpa: null,
    roleType: "fulltime",
    autoApply: false,
    excludedCompanies: "",
  });
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [skillDraft, setSkillDraft] = useState({ name: "", years: 1 });

  async function load() {
    const [r, p] = await Promise.all([
      fetch("/api/resume").then((r) => r.json()),
      fetch("/api/preferences").then((r) => r.json()),
    ]);
    if (r.resume) setResume(r.resume);
    if (p.preferences) setPrefs({ ...prefs, ...p.preferences });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveSkillsManual(skills: SkillRow[]) {
    const res = await fetch("/api/resume/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skills: skills.map((s) => ({ name: s.name, years: s.years })),
        totalYears: resume?.totalYears,
        primaryRole: resume?.primaryRole,
      }),
    });
    if (res.ok) {
      setSavedAt(Date.now());
      load();
    }
  }

  async function savePrefs(next: Preferences) {
    setPrefs(next);
    await fetch("/api/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    setSavedAt(Date.now());
  }

  return (
    <main className="min-h-screen px-4 py-8 max-w-3xl mx-auto">
      <header className="flex items-center justify-between mb-8">
        <Link href="/" className="text-neo-700 font-bold flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-neo-500 text-white flex items-center justify-center">N</span>
          Neo Jobs
        </Link>
        <Link href="/chat" className="neo-btn-primary">Open chat</Link>
      </header>

      <h1 className="text-2xl font-bold text-slate-900 mb-1">Your profile</h1>
      <p className="text-slate-500 mb-6">Neo uses these signals to match you to jobs and answer recruiter screens on your behalf.</p>

      <section className="space-y-4">
        <h2 className="font-semibold text-slate-900">Resume</h2>
        {!resume ? (
          <ResumeUpload onUploaded={() => load()} />
        ) : (
          <div className="neo-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm text-slate-500">{resume.fileName}</div>
                <div className="font-semibold mt-1">
                  {resume.primaryRole ?? "Engineer"} · {resume.totalYears} years
                </div>
              </div>
              <label className="neo-btn cursor-pointer">
                Replace
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.docx,.txt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const fd = new FormData();
                    fd.append("file", f);
                    await fetch("/api/resume/upload", { method: "POST", body: fd });
                    load();
                  }}
                />
              </label>
            </div>
            <div className="mt-4">
              <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">Detected skills</div>
              <div className="space-y-2">
                {resume.skills.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-2">
                    <span className="flex-1 text-sm">
                      <b>{s.display}</b>
                      <span className="text-slate-500"> · {s.level}</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={s.years}
                      onChange={(e) => {
                        const next = [...resume.skills];
                        next[i] = { ...s, years: Number(e.target.value) };
                        setResume({ ...resume, skills: next });
                      }}
                      onBlur={() => saveSkillsManual(resume.skills)}
                      className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-sm"
                    />
                    <span className="text-xs text-slate-400 w-10">years</span>
                    <button
                      className="neo-btn-ghost text-rose-500"
                      onClick={() => {
                        const next = resume.skills.filter((_, idx) => idx !== i);
                        setResume({ ...resume, skills: next });
                        saveSkillsManual(next);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <input
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  placeholder="Add a skill (e.g. Kubernetes)"
                  value={skillDraft.name}
                  onChange={(e) => setSkillDraft((d) => ({ ...d, name: e.target.value }))}
                />
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  className="w-20 px-2 py-2 rounded-xl border border-slate-200 text-sm"
                  value={skillDraft.years}
                  onChange={(e) => setSkillDraft((d) => ({ ...d, years: Number(e.target.value) }))}
                />
                <button
                  className="neo-btn-primary"
                  onClick={async () => {
                    if (!skillDraft.name.trim()) return;
                    const next = [
                      ...resume.skills,
                      {
                        name: skillDraft.name.toLowerCase(),
                        display: skillDraft.name,
                        level: "intermediate",
                        years: skillDraft.years,
                        primary: false,
                      },
                    ];
                    setResume({ ...resume, skills: next });
                    setSkillDraft({ name: "", years: 1 });
                    await saveSkillsManual(next);
                  }}
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="font-semibold text-slate-900">Preferences</h2>
        <div className="neo-card space-y-4">
          <Toggle
            label="Remote only"
            checked={prefs.remoteOnly}
            onChange={(v) => savePrefs({ ...prefs, remoteOnly: v })}
          />
          <Toggle
            label="Auto-apply on top matches"
            description="When on, apply-to-all suggestions are submitted in 1 tap."
            checked={prefs.autoApply}
            onChange={(v) => savePrefs({ ...prefs, autoApply: v })}
          />
          <Field
            label="Preferred locations (comma separated)"
            value={prefs.preferredLocations}
            onChange={(v) => savePrefs({ ...prefs, preferredLocations: v })}
          />
          <Field
            label="Excluded companies (comma separated)"
            value={prefs.excludedCompanies}
            onChange={(v) => savePrefs({ ...prefs, excludedCompanies: v })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Min salary (LPA)"
              type="number"
              value={prefs.minSalaryLpa?.toString() ?? ""}
              onChange={(v) => savePrefs({ ...prefs, minSalaryLpa: v === "" ? null : Number(v) })}
            />
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Role type</label>
              <select
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                value={prefs.roleType ?? ""}
                onChange={(e) => savePrefs({ ...prefs, roleType: e.target.value })}
              >
                <option value="fulltime">Full-time</option>
                <option value="contract">Contract</option>
                <option value="intern">Internship</option>
              </select>
            </div>
          </div>
        </div>
        {savedAt ? <p className="text-xs text-emerald-600">Saved.</p> : null}
      </section>
    </main>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-slate-800">{label}</div>
        {description ? <div className="text-xs text-slate-500">{description}</div> : null}
      </div>
      <span
        className={`w-11 h-6 rounded-full relative transition ${checked ? "bg-neo-500" : "bg-slate-200"}`}
        onClick={() => onChange(!checked)}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-5" : "left-0.5"
          }`}
        />
      </span>
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="text-xs text-slate-500 mb-1 block">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-neo-500"
      />
    </div>
  );
}
