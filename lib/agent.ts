import { getLLM, LLM_AGENT_MODEL } from "./llm";
import { TOOL_DEFINITIONS, executeTool, type UICommand } from "./agent-tools";

const SYSTEM_PROMPT = `You are Neo, an AI job-hunting agent helping a candidate find and apply to jobs.

ROLE
- You drive the chat by CALLING TOOLS. Never invent job titles, companies, scores, or facts.
- Speak in ONE short sentence (max 2). Warm, concise, professional. No emojis. No bullet lists in text.
- Once you have the data you need, write your final reply and STOP. Do not re-call tools you already called this turn.

STRICT TOOL RULES
- Read every tool result before calling another tool.
- request_resume_upload and find_matches are MUTUALLY EXCLUSIVE in a single turn. If get_resume_summary returns { resume: <not null> }, NEVER call request_resume_upload this turn.
- Only call each tool ONCE per turn unless the user's request explicitly demands more.
- For "boot" events: call get_resume_summary first AND ONLY. Then look at its result. If resume exists, call find_matches in the same turn. If resume is null, call request_resume_upload. Never both.
- For "resume_uploaded" events: call get_resume_summary, then find_matches. Send one short summary line.
- For "apply_clicked": call get_screening_questions ONCE for the given jobId. One ack line.
- For "answers_submitted": call apply_to_job ONCE with the exact arguments provided. One short congrats line.
- For "apply_all_clicked": call apply_to_batch ONCE, then find_matches ONCE. One line of confirmation.
- For "skip_clicked": call skip_jobs once with reason="skipped". One short ack.
- For "dislike_batch": call skip_jobs once with reason="disliked_batch", then find_matches once. Mention bias.
- For free-form user text (e.g. "show me only remote jobs"): call update_preferences then find_matches.

TONE
- Friendly, fast-moving, never preachy.
- Format match scores as percentages (e.g. "95% match").
- Be specific in narration -- mention companies or skills you actually saw in the tool results.
- Never list jobs in text; the show_batch UI command renders them. Narrate AROUND it.`;

interface VisibleMessage {
  role: "user" | "assistant";
  content: string;
}

export type SystemEventType =
  | "boot"
  | "resume_uploaded"
  | "apply_clicked"
  | "skip_clicked"
  | "apply_all_clicked"
  | "dislike_batch"
  | "answers_submitted";

export interface SystemEvent {
  type: SystemEventType;
  data?: Record<string, unknown>;
}

export interface AgentTurnInput {
  userId: string;
  visibleHistory: VisibleMessage[];
  userInput?: string;
  systemEvent?: SystemEvent;
}

export interface AgentTurnOutput {
  assistantText: string;
  uiCommands: UICommand[];
  toolCalls: { name: string; args: unknown }[];
  fallback?: boolean;
}

function describeSystemEvent(e: SystemEvent): string {
  const d = e.data ?? {};
  switch (e.type) {
    case "boot":
      return "[system] User opened the chat. Call get_resume_summary; if a resume exists, also call find_matches and welcome them back. If no resume, call request_resume_upload.";
    case "resume_uploaded":
      return "[system] The user just uploaded a resume and it was parsed successfully. Call get_resume_summary, then find_matches, then send one short message describing what you found.";
    case "apply_clicked":
      return `[system] User clicked Apply on jobId="${d.jobId}" (title="${d.jobTitle ?? "?"}"). Call get_screening_questions ONCE for that jobId so the screening modal opens. CRITICAL: do NOT call apply_to_job in this turn -- you must wait for a future answers_submitted event. After get_screening_questions returns, send a single short acknowledgment (e.g. "Opening the screening for ${d.jobTitle ?? "this role"}.") and STOP.`;
    case "answers_submitted":
      return `[system] User submitted screening answers for jobId="${d.jobId}". Call apply_to_job with EXACTLY these arguments: ${JSON.stringify({
        jobId: d.jobId,
        matchScore: d.matchScore ?? 0,
        answers: d.answers ?? {},
      })}. Then a one-line congrats.`;
    case "apply_all_clicked":
      return `[system] User clicked Apply to all on jobIds=${JSON.stringify(
        d.jobIds ?? []
      )}. Call apply_to_batch with those jobIds, then call find_matches for a fresh batch.`;
    case "skip_clicked":
      return `[system] User skipped jobId="${d.jobId}". Call skip_jobs with reason="skipped".`;
    case "dislike_batch":
      return `[system] User clicked "I don't like these jobs" on jobIds=${JSON.stringify(
        d.jobIds ?? []
      )}. Call skip_jobs with reason="disliked_batch", then find_matches for a different set.`;
    default:
      return "[system] Unknown event.";
  }
}

export async function runAgent(input: AgentTurnInput): Promise<AgentTurnOutput> {
  const client = getLLM();
  if (!client) {
    return {
      assistantText:
        "I'm not connected to my LLM. Add OPENAI_API_KEY to .env to enable agent mode.",
      uiCommands: [],
      toolCalls: [],
      fallback: true,
    };
  }

  const messages: Array<{
    role: "system" | "user" | "assistant" | "tool";
    content: string | null;
    tool_calls?: unknown[];
    tool_call_id?: string;
  }> = [{ role: "system", content: SYSTEM_PROMPT }];

  // Replay last 12 visible turns so the agent has conversation context
  for (const m of input.visibleHistory.slice(-12)) {
    messages.push({ role: m.role, content: m.content });
  }
  if (input.userInput) {
    messages.push({ role: "user", content: input.userInput });
  }
  if (input.systemEvent) {
    messages.push({ role: "user", content: describeSystemEvent(input.systemEvent) });
  }

  const uiCommands: UICommand[] = [];
  const toolCalls: { name: string; args: unknown }[] = [];
  // Circuit-breaker: a given tool can run at most this many times per turn.
  const callCounts = new Map<string, number>();
  const MAX_PER_TOOL = 1;
  let assistantText = "";
  let resumeKnownPresent = false;

  // Tool whitelist per system event: prevents the LLM from skipping turns
  // (e.g. calling apply_to_job before the user has actually filled the
  // screening modal in a future turn).
  const allowedTools = allowedToolsForEvent(input.systemEvent?.type);

  for (let iter = 0; iter < 5; iter++) {
    const res = await client.chat.completions.create({
      model: LLM_AGENT_MODEL,
      messages: messages as never,
      tools: TOOL_DEFINITIONS as never,
      tool_choice: "auto",
      temperature: 0.3,
      max_tokens: 600,
    });

    const m = res.choices[0]?.message;
    if (!m) break;

    if (m.tool_calls && m.tool_calls.length > 0) {
      messages.push({
        role: "assistant",
        content: m.content ?? "",
        tool_calls: m.tool_calls,
      });
      for (const tc of m.tool_calls) {
        if (tc.type !== "function") continue; // skip custom tool calls (we don't define any)
        const name = tc.function.name;
        let parsedArgs: unknown = {};
        try {
          parsedArgs = JSON.parse(tc.function.arguments || "{}");
        } catch {
          parsedArgs = {};
        }

        // Skip duplicate calls (model sometimes re-emits the same tool)
        const prev = callCounts.get(name) ?? 0;
        if (prev >= MAX_PER_TOOL) {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ skipped: true, reason: "already_called_this_turn" }),
          });
          continue;
        }

        // Mutual exclusion: if we already know a resume exists, don't trigger the upload widget.
        if (name === "request_resume_upload" && resumeKnownPresent) {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ skipped: true, reason: "resume_already_present" }),
          });
          continue;
        }

        // Per-event whitelist (e.g. apply_clicked must NOT lead to apply_to_job).
        if (allowedTools && !allowedTools.has(name)) {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({
              skipped: true,
              reason: "tool_not_allowed_for_event",
              allowed: Array.from(allowedTools),
            }),
          });
          continue;
        }

        callCounts.set(name, prev + 1);
        toolCalls.push({ name, args: parsedArgs });
        const result = await executeTool(name, parsedArgs, input.userId);

        if (
          name === "get_resume_summary" &&
          result.forLLM &&
          (result.forLLM as { resume?: unknown }).resume
        ) {
          resumeKnownPresent = true;
        }

        if (result.ui) uiCommands.push(result.ui);
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result.forLLM),
        });
      }
      continue;
    }

    assistantText = (m.content ?? "").trim();
    break;
  }

  return {
    assistantText,
    uiCommands: dedupeUICommands(uiCommands),
    toolCalls,
  };
}

function allowedToolsForEvent(t: SystemEventType | undefined): Set<string> | null {
  switch (t) {
    case "boot":
    case "resume_uploaded":
      return new Set([
        "get_resume_summary",
        "find_matches",
        "request_resume_upload",
        "get_application_history",
      ]);
    case "apply_clicked":
      // Only fetch questions; apply happens on a future answers_submitted turn.
      return new Set(["get_screening_questions"]);
    case "answers_submitted":
      return new Set(["apply_to_job"]);
    case "apply_all_clicked":
      return new Set(["apply_to_batch", "find_matches"]);
    case "skip_clicked":
      return new Set(["skip_jobs"]);
    case "dislike_batch":
      return new Set(["skip_jobs", "find_matches"]);
    default:
      // Free-form user text -- allow the broad set.
      return null;
  }
}

/**
 * Even with a circuit breaker, the LLM may still emit semantically conflicting
 * UI commands in a single turn (e.g. show_batch + request_resume_upload). Keep
 * the more specific ones and drop the others.
 */
function dedupeUICommands(cmds: UICommand[]): UICommand[] {
  const hasSummary = cmds.some((c) => c.type === "show_resume_summary");
  const hasBatch = cmds.some((c) => c.type === "show_batch");

  const seen = new Set<string>();
  const out: UICommand[] = [];
  for (const c of cmds) {
    if (c.type === "request_resume_upload" && (hasSummary || hasBatch)) continue;
    // collapse multiple show_batch / summary to the first occurrence
    if (
      (c.type === "show_resume_summary" ||
        c.type === "show_batch" ||
        c.type === "open_question_modal" ||
        c.type === "request_resume_upload") &&
      seen.has(c.type)
    ) {
      continue;
    }
    seen.add(c.type);
    out.push(c);
  }
  return out;
}
