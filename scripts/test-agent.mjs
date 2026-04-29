// End-to-end smoke test for the LLM agent loop.
// Hits /api/agent/turn with the same events the chat UI sends.
const BASE = process.env.BASE || "http://localhost:3002";

async function turn(label, body) {
  const r = await fetch(`${BASE}/api/agent/turn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  console.log(`\n=== ${label} ===`);
  console.log("TEXT :", (j.assistantText || "").slice(0, 220));
  console.log("TOOLS:", (j.toolCalls || []).map((t) => t.name).join(" -> ") || "(none)");
  console.log(
    "UI   :",
    (j.uiCommands || [])
      .map((c) => c.type + (Array.isArray(c.data) ? `(${c.data.length})` : ""))
      .join(", ") || "(none)"
  );
  return j;
}

async function main() {
  // 1. Boot
  let h = [];
  const bootRes = await turn("boot", {
    visibleHistory: h,
    systemEvent: { type: "boot" },
  });
  if (bootRes.assistantText) h.push({ role: "assistant", content: bootRes.assistantText });

  const batch = bootRes.uiCommands.find((c) => c.type === "show_batch");
  if (!batch) {
    console.error("No batch returned -- aborting");
    process.exit(1);
  }
  const jobs = batch.data;
  const top = jobs[0];

  // 2. apply_clicked
  const clickRes = await turn("apply_clicked", {
    visibleHistory: h,
    systemEvent: {
      type: "apply_clicked",
      data: { jobId: top.id, jobTitle: top.title },
    },
  });
  if (clickRes.assistantText) h.push({ role: "assistant", content: clickRes.assistantText });

  const modal = clickRes.uiCommands.find((c) => c.type === "open_question_modal");
  if (!modal) {
    console.error("Expected open_question_modal");
    process.exit(1);
  }

  // 3. answers_submitted (mock answers for required questions)
  const answers = {};
  for (const q of modal.data.questions) {
    if (!q.required) continue;
    if (q.type === "single_choice") answers[q.id] = q.options[0];
    else if (q.type === "multi_choice") answers[q.id] = [q.options[0]];
    else if (q.type === "numeric") answers[q.id] = 12;
    else answers[q.id] = "Sample answer";
  }
  const submitRes = await turn("answers_submitted", {
    visibleHistory: h,
    systemEvent: {
      type: "answers_submitted",
      data: { jobId: top.id, answers, matchScore: top.matchScore },
    },
  });
  if (submitRes.assistantText) h.push({ role: "assistant", content: submitRes.assistantText });

  // 4. skip_clicked on a different job
  const skipTarget = jobs[1];
  await turn("skip_clicked", {
    visibleHistory: h,
    systemEvent: { type: "skip_clicked", data: { jobId: skipTarget.id } },
  });

  // 5. dislike_batch
  await turn("dislike_batch", {
    visibleHistory: h,
    systemEvent: {
      type: "dislike_batch",
      data: { jobIds: jobs.slice(2, 5).map((j) => j.id) },
    },
  });

  // 6. apply_all_clicked
  await turn("apply_all_clicked", {
    visibleHistory: h,
    systemEvent: {
      type: "apply_all_clicked",
      data: { jobIds: jobs.slice(5, 8).map((j) => j.id) },
    },
  });

  // 7. Free-form
  await turn("free-form: only remote", {
    visibleHistory: h,
    userInput: "Can you show me only remote jobs?",
  });

  // 8. Free-form: history
  await turn("free-form: history", {
    visibleHistory: h,
    userInput: "What did I apply to today?",
  });

  console.log("\n--- DB state ---");
  const apps = await fetch(`${BASE}/api/applications`).then((r) => r.json());
  console.log(`applications=${apps.applications.length}`);
  apps.applications.slice(0, 8).forEach((a) =>
    console.log(`  ${a.status.padEnd(7)} ${a.matchScore.toString().padStart(3)} | ${a.job.title} @ ${a.job.company}`)
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
