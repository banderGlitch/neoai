"use client";
import { useEffect, useState } from "react";
import type { ScreeningQuestionDTO } from "@/lib/types";

interface Props {
  open: boolean;
  jobId: string | null;
  jobTitle: string;
  questions: ScreeningQuestionDTO[];
  onClose: () => void;
  onSubmit: (answers: Record<string, string | string[] | number>) => void;
}

export function QuestionModal({ open, jobTitle, questions, onClose, onSubmit }: Props) {
  const [answers, setAnswers] = useState<Record<string, string | string[] | number>>({});

  useEffect(() => {
    if (open) setAnswers({});
  }, [open, questions]);

  if (!open) return null;

  const update = (qid: string, val: string | string[] | number) =>
    setAnswers((a) => ({ ...a, [qid]: val }));

  const requiredOk = questions
    .filter((q) => q.required)
    .every((q) => {
      const v = answers[q.id];
      if (v === undefined || v === null || v === "") return false;
      if (Array.isArray(v) && v.length === 0) return false;
      return true;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/40 p-3">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-pop max-h-[88vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b border-slate-100">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Recruiter screening
            </div>
            <h3 className="font-semibold text-slate-900 mt-0.5 leading-snug">{jobTitle}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 ml-2">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6 scroll-fade">
          {questions.length === 0 ? (
            <p className="text-sm text-slate-400 dot-typing">Loading questions</p>
          ) : (
            questions.map((q) => (
              <div key={q.id}>
                <p className="text-sm font-medium text-slate-800 mb-2">
                  {q.question} {q.required ? <span className="text-rose-500">*</span> : null}
                </p>
                {q.type === "single_choice" ? (
                  <div className="space-y-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer hover:border-neo-500/60 has-[:checked]:border-neo-500 has-[:checked]:bg-neo-50"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          className="w-4 h-4 accent-neo-500"
                          checked={answers[q.id] === opt}
                          onChange={() => update(q.id, opt)}
                        />
                        <span className="text-sm text-slate-700">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : q.type === "multi_choice" ? (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const val = (answers[q.id] as string[]) ?? [];
                      const on = val.includes(opt);
                      return (
                        <button
                          type="button"
                          key={opt}
                          onClick={() =>
                            update(
                              q.id,
                              on ? val.filter((v) => v !== opt) : [...val, opt]
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-sm border transition ${
                            on
                              ? "bg-neo-500 text-white border-neo-500"
                              : "bg-white text-slate-700 border-slate-200 hover:border-neo-500/60"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : q.type === "numeric" ? (
                  <input
                    type="number"
                    inputMode="decimal"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-neo-500 text-sm"
                    value={(answers[q.id] as number) ?? ""}
                    onChange={(e) =>
                      update(q.id, e.target.value === "" ? "" : Number(e.target.value))
                    }
                    placeholder="Enter a number"
                  />
                ) : (
                  <textarea
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-neo-500 text-sm"
                    value={(answers[q.id] as string) ?? ""}
                    onChange={(e) => update(q.id, e.target.value)}
                    placeholder="Type your answer"
                  />
                )}
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center gap-2 justify-between">
          <button onClick={onClose} className="neo-btn-ghost">
            Skip this job
          </button>
          <button
            onClick={() => onSubmit(answers)}
            disabled={!requiredOk}
            className="neo-btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save & Apply
          </button>
        </div>
      </div>
    </div>
  );
}
