"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { JobCardDTO, ScreeningQuestionDTO } from "@/lib/types";
import { JobCard } from "./JobCard";
import { QuestionModal } from "./QuestionModal";
import { ResumeUpload } from "./ResumeUpload";

// ---------------------------------------------------------------------
// Types -- visible chat messages and modal state
// ---------------------------------------------------------------------
type Msg =
  | { id: string; from: "neo"; kind: "text"; text: string }
  | { id: string; from: "user"; kind: "text"; text: string }
  | { id: string; from: "neo"; kind: "upload" }
  | {
      id: string;
      from: "neo";
      kind: "summary";
      primaryRole: string | null;
      totalYears: number;
      skillCount: number;
    }
  | { id: string; from: "neo"; kind: "batch"; jobs: JobCardDTO[] }
  | {
      id: string;
      from: "neo";
      kind: "applied";
      job: { id: string; title: string; company: string; location: string; workMode: string; status: "applied" | "pending" };
    }
  | { id: string; from: "neo"; kind: "thinking" };

interface ModalState {
  jobId: string;
  jobTitle: string;
  questions: ScreeningQuestionDTO[];
  matchScore: number;
}

const uid = () => Math.random().toString(36).slice(2);

interface SystemEvent {
  type:
    | "boot"
    | "resume_uploaded"
    | "apply_clicked"
    | "skip_clicked"
    | "apply_all_clicked"
    | "dislike_batch"
    | "answers_submitted";
  data?: Record<string, unknown>;
}

// ---------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------
export function ChatShell() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const visibleRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<ModalState | null>(null);
  const [thinking, setThinking] = useState(false);
  const [composerText, setComposerText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastBatchScoreRef = useRef<Record<string, number>>({});
  // Guard against React Strict Mode running the boot effect twice in dev.
  const bootedRef = useRef(false);

  const scrollToBottom = () =>
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });

  const addMsg = useCallback((m: Msg) => {
    setMessages((prev) => [...prev, m]);
    scrollToBottom();
  }, []);

  // Boot the conversation once
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    sendTurn({ systemEvent: { type: "boot" } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- the only path that talks to the backend -----
  async function sendTurn(args: { userInput?: string; systemEvent?: SystemEvent }) {
    setThinking(true);
    const thinkingId = uid();
    addMsg({ id: thinkingId, from: "neo", kind: "thinking" });

    if (args.userInput) {
      // user message rendered immediately
      const userMsg: Msg = { id: uid(), from: "user", kind: "text", text: args.userInput };
      setMessages((prev) => {
        const next = [...prev];
        // insert user message before the thinking bubble
        next.splice(next.length - 1, 0, userMsg);
        return next;
      });
      visibleRef.current = [...visibleRef.current, { role: "user", content: args.userInput }];
    }

    try {
      const res = await fetch("/api/agent/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visibleHistory: visibleRef.current,
          userInput: args.userInput,
          systemEvent: args.systemEvent,
        }),
      });
      const data = (await res.json()) as {
        assistantText: string;
        uiCommands: { type: string; data: unknown }[];
        toolCalls: { name: string; args: unknown }[];
        fallback?: boolean;
      };

      // remove thinking bubble
      setMessages((prev) => prev.filter((m) => m.id !== thinkingId));

      // apply UI commands first (cards, summary, modal etc.)
      for (const cmd of data.uiCommands ?? []) {
        applyUICommand(cmd);
      }

      if (data.assistantText) {
        addMsg({ id: uid(), from: "neo", kind: "text", text: data.assistantText });
        visibleRef.current = [
          ...visibleRef.current,
          { role: "assistant", content: data.assistantText },
        ];
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      addMsg({
        id: uid(),
        from: "neo",
        kind: "text",
        text: `Hit an error: ${(err as Error).message}`,
      });
    } finally {
      setThinking(false);
    }
  }

  function applyUICommand(cmd: { type: string; data: unknown }) {
    switch (cmd.type) {
      case "request_resume_upload":
        addMsg({ id: uid(), from: "neo", kind: "upload" });
        break;

      case "show_resume_summary": {
        const d = cmd.data as { primaryRole: string | null; totalYears: number; skillCount: number };
        addMsg({
          id: uid(),
          from: "neo",
          kind: "summary",
          primaryRole: d.primaryRole,
          totalYears: d.totalYears,
          skillCount: d.skillCount,
        });
        break;
      }

      case "show_batch": {
        const jobs = cmd.data as JobCardDTO[];
        // remember scores so apply_clicked event can include matchScore
        for (const j of jobs) lastBatchScoreRef.current[j.id] = j.matchScore;
        addMsg({ id: uid(), from: "neo", kind: "batch", jobs });
        setSelected(new Set());
        break;
      }

      case "open_question_modal": {
        const d = cmd.data as ModalState & { questions: ScreeningQuestionDTO[] };
        setModal({
          jobId: d.jobId,
          jobTitle: d.jobTitle,
          questions: d.questions,
          matchScore: lastBatchScoreRef.current[d.jobId] ?? 0,
        });
        break;
      }

      case "show_applied": {
        const job = cmd.data as Msg & { id: string }; // narrow below
        const j = job as unknown as {
          id: string;
          title: string;
          company: string;
          location: string;
          workMode: string;
          status: "applied" | "pending";
        };
        addMsg({ id: uid(), from: "neo", kind: "applied", job: j });
        // remove the job from any visible batch
        setMessages((prev) =>
          prev.map((m) =>
            m.kind === "batch" ? { ...m, jobs: m.jobs.filter((x) => x.id !== j.id) } : m
          )
        );
        break;
      }

      case "show_skipped": {
        // no rendered card -- the assistant text covers it
        break;
      }

      case "show_application_history": {
        const d = cmd.data as { applications: { jobTitle: string; company: string; status: string; score: number }[] };
        const list = d.applications
          .slice(0, 6)
          .map((a) => `· ${a.jobTitle} @ ${a.company} -- ${a.status}`)
          .join("\n");
        addMsg({
          id: uid(),
          from: "neo",
          kind: "text",
          text: `Recent applications:\n${list}`,
        });
        break;
      }

      default:
        break;
    }
  }

  // ----- user actions -----
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onResumeUploaded = () => sendTurn({ systemEvent: { type: "resume_uploaded" } });

  const onApplyClicked = (job: JobCardDTO) =>
    sendTurn({
      systemEvent: {
        type: "apply_clicked",
        data: { jobId: job.id, jobTitle: job.title },
      },
    });

  const onSkipClicked = (job: JobCardDTO) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.kind === "batch" ? { ...m, jobs: m.jobs.filter((j) => j.id !== job.id) } : m
      )
    );
    sendTurn({ systemEvent: { type: "skip_clicked", data: { jobId: job.id } } });
  };

  const onApplyAllClicked = (jobs: JobCardDTO[]) => {
    if (jobs.length === 0) return;
    setMessages((prev) => prev.map((m) => (m.kind === "batch" ? { ...m, jobs: [] } : m)));
    sendTurn({
      systemEvent: {
        type: "apply_all_clicked",
        data: { jobIds: jobs.map((j) => j.id) },
      },
    });
  };

  const onDislikeBatch = (jobs: JobCardDTO[]) => {
    if (jobs.length === 0) return;
    setMessages((prev) => prev.map((m) => (m.kind === "batch" ? { ...m, jobs: [] } : m)));
    sendTurn({
      systemEvent: {
        type: "dislike_batch",
        data: { jobIds: jobs.map((j) => j.id) },
      },
    });
  };

  const onSubmitAnswers = (answers: Record<string, string | string[] | number>) => {
    if (!modal) return;
    const data = { jobId: modal.jobId, answers, matchScore: modal.matchScore };
    setModal(null);
    sendTurn({ systemEvent: { type: "answers_submitted", data } });
  };

  const onComposerSubmit = () => {
    const text = composerText.trim();
    if (!text) return;
    setComposerText("");
    sendTurn({ userInput: text });
  };

  // ----- footer derives from latest visible batch -----
  const lastBatch = useMemo(() => {
    const reversed = [...messages].reverse();
    const found = reversed.find((m) => m.kind === "batch");
    return found?.kind === "batch" ? found.jobs : [];
  }, [messages]);
  const showFooter = lastBatch.length > 0;
  const selectedJobs = lastBatch.filter((j) => selected.has(j.id));
  const targetForFooter = selectedJobs.length > 0 ? selectedJobs : lastBatch;

  return (
    <div className="fixed inset-0 flex flex-col max-w-2xl mx-auto bg-white shadow-pop overflow-hidden">
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="font-bold text-neo-700">Neo</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-neo-50 text-neo-700 border border-neo-200">
            agent
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/profile" className="neo-btn-ghost">
            Profile
          </Link>
          <Link href="/" className="neo-btn-ghost">
            Exit
          </Link>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 md:px-5 py-4 space-y-4 gradient-bg">
        {messages.map((m) => (
          <MessageView
            key={m.id}
            msg={m}
            selected={selected}
            onToggleSelect={toggle}
            onResumeUploaded={onResumeUploaded}
            onApplyClicked={onApplyClicked}
            onSkipClicked={onSkipClicked}
          />
        ))}
        {showFooter && <div className="h-24" />}
      </div>

      {showFooter ? (
        <div className="border-t border-slate-100 px-3 py-3 bg-white flex flex-wrap gap-2 justify-center">
          <button
            onClick={() => onApplyAllClicked(targetForFooter)}
            disabled={thinking}
            className="neo-btn disabled:opacity-50"
          >
            {selectedJobs.length > 0 ? `Apply to ${selectedJobs.length}` : "Apply to all"} ↑
          </button>
          <button
            onClick={() => onDislikeBatch(targetForFooter)}
            disabled={thinking}
            className="neo-btn disabled:opacity-50"
          >
            I don't like these jobs ↑
          </button>
        </div>
      ) : (
        <div className="border-t border-slate-100 px-3 py-3 bg-white">
          <div className="flex items-center gap-2">
            <input
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onComposerSubmit();
                }
              }}
              placeholder="Ask Neo for remote roles, more matches, etc."
              disabled={thinking}
              className="flex-1 px-3 py-2 rounded-full border border-slate-200 text-sm focus:outline-none focus:border-neo-500"
            />
            <button
              onClick={onComposerSubmit}
              disabled={thinking || !composerText.trim()}
              className="neo-btn-primary disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      )}

      <QuestionModal
        open={!!modal}
        jobId={modal?.jobId ?? null}
        jobTitle={modal?.jobTitle ?? ""}
        questions={modal?.questions ?? []}
        onClose={() => setModal(null)}
        onSubmit={onSubmitAnswers}
      />
    </div>
  );
}

// ---------------------------------------------------------------------
// Message renderer
// ---------------------------------------------------------------------
function MessageView({
  msg,
  selected,
  onToggleSelect,
  onResumeUploaded,
  onApplyClicked,
  onSkipClicked,
}: {
  msg: Msg;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onResumeUploaded: () => void;
  onApplyClicked: (j: JobCardDTO) => void;
  onSkipClicked: (j: JobCardDTO) => void;
}) {
  if (msg.kind === "text") {
    return msg.from === "neo" ? (
      <div className="max-w-[85%]">
        <p className="text-slate-800 text-[15px] leading-relaxed whitespace-pre-line">{msg.text}</p>
      </div>
    ) : (
      <div className="ml-auto max-w-[80%]">
        <div className="bg-white rounded-2xl rounded-br-sm border border-slate-200 px-4 py-2 text-[15px] text-slate-700">
          {msg.text}
        </div>
      </div>
    );
  }
  if (msg.kind === "thinking") {
    return (
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-neo-500 to-violet-500" />
        <span className="text-slate-500 text-sm dot-typing">Neo is thinking</span>
      </div>
    );
  }
  if (msg.kind === "upload") {
    return <ResumeUpload onUploaded={onResumeUploaded} />;
  }
  if (msg.kind === "summary") {
    return (
      <div className="neo-card">
        <div className="text-xs uppercase tracking-wider text-slate-400">Resume parsed</div>
        <div className="mt-1 text-slate-800 text-[15px]">
          Detected <b>{msg.primaryRole ?? "engineer"}</b> with <b>{msg.totalYears}+ years</b> and{" "}
          <b>{msg.skillCount} skills</b>.
        </div>
        <p className="mt-2 text-sm text-slate-500">
          You can refine your skills and preferences anytime in{" "}
          <Link href="/profile" className="text-neo-600 underline">
            Profile
          </Link>
          .
        </p>
      </div>
    );
  }
  if (msg.kind === "applied") {
    return (
      <div className="neo-card border-emerald-200 bg-emerald-50/60">
        <div className="text-xs uppercase tracking-wider text-emerald-600">
          {msg.job.status === "pending" ? "Saved (answer screening to finalize)" : "Successfully applied"}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white border border-emerald-200 flex items-center justify-center font-bold text-emerald-700">
            {msg.job.company.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{msg.job.title}</div>
            <div className="text-xs text-slate-500 truncate">
              {msg.job.company} · {msg.job.workMode === "remote" ? "Remote" : msg.job.location}
            </div>
          </div>
          <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M3 8l3.5 3.5L13 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>
    );
  }
  // batch
  return (
    <div className="space-y-3">
      {msg.jobs.length === 0 ? (
        <div className="text-sm text-slate-400 italic">All cards in this batch resolved.</div>
      ) : (
        msg.jobs.map((j) => (
          <JobCard
            key={j.id}
            job={j}
            selected={selected.has(j.id)}
            onToggle={() => onToggleSelect(j.id)}
            onApply={() => onApplyClicked(j)}
            onSkip={() => onSkipClicked(j)}
          />
        ))
      )}
    </div>
  );
}
