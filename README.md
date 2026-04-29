# Neo Jobs — AI Job Application Assistant

A self-contained, full-stack AI agent that mirrors the Naukri Neo experience:
upload a resume, get a curated batch of matching jobs in a conversational UI,
answer recruiter screening questions, and auto-apply.

Built in a single Next.js 14 app (App Router) with TypeScript, Tailwind,
SQLite + Prisma, and Groq (via the OpenAI-compatible API) for the agent loop.

---

## Features

| # | Feature | Where |
|---|---------|-------|
| 1 | Resume Intelligence (PDF/DOCX/TXT → structured skills, projects, education, per-skill years) | `lib/resume-parser.ts`, `app/api/resume/upload` |
| 2 | Job dataset (150 jobs across Frontend, Backend, AI/ML, DevOps, Data, Mobile, QA, Design, Product) | `prisma/seed.ts` |
| 3 | Weighted matching engine (skills × experience × prefs × feedback) | `lib/job-matcher.ts`, `app/api/jobs/match` |
| 4 | Dynamic role-specific recruiter questions + optional Groq follow-ups | `lib/question-generator.ts`, `app/api/jobs/[id]/questions` |
| 5 | Conversational Neo-style chat UI with batch cards, "Apply to all", "I don't like these jobs" | `components/ChatShell.tsx`, `app/chat` |
| 6 | Auto-apply with status tracking (Applied / Skipped / Pending) | `app/api/apply`, `app/api/skip` |
| 7 | Recruiter dashboard with applicants ranked by match score | `app/recruiter` |
| 8 | Personalization feedback loop (rerank by applied/skipped categories + skills) | `lib/job-matcher.ts#buildUserSignals` |
| 9 | Profile editor (manual skill edits, preferences, auto-apply toggle) | `app/profile` |

---

## Quick start

```bash
cd neo-jobs
npm install
npx prisma db push          # creates dev.db
npm run db:seed             # 150 jobs + demo user
npm run dev                 # http://localhost:3000
```

Then visit:

- `/` — landing page with feature overview
- `/chat` — Neo conversational agent (drop a resume here)
- `/profile` — edit parsed skills + preferences
- `/recruiter` — recruiter dashboard
- `/recruiter/jobs/[id]` — see applicants ranked by match score

### Configure Groq

The agent loop and dynamic question generator both use Groq via its
OpenAI-compatible API. Grab a key from https://console.groq.com/keys and add it:

```bash
# .env
GROQ_API_KEY="gsk_..."
GROQ_AGENT_MODEL="llama-3.3-70b-versatile"
GROQ_MODEL="llama-3.3-70b-versatile"
```

Without a key, the chat shows a friendly fallback message and the question
templates fall back to deterministic per-category presets.

Trigger fresh, LLM-generated questions for any job:

```bash
curl -X POST http://localhost:3000/api/jobs/<jobId>/questions
```

---

## How matching works

```
total = 0.55 * skillScore     # 85 from required, 15 from nice-to-haves; sharp penalty for 0/N required
      + 0.25 * experienceScore # tight band on minYears..maxYears
      + 0.10 * prefScore       # preferred locations / remote-only
      + 0.10 * feedbackScore   # +applied category/skill, –skipped
```

`buildUserSignals` reads the `Feedback` table and turns it into per-category
and per-skill weights. Each "Apply", "Skip" or "I don't like these jobs"
emits a feedback row, so subsequent `/api/jobs/match` calls bias the ranking.

---

## Architecture

```
app/
  page.tsx                      Landing
  chat/                         Neo conversational UI
  profile/                      Resume edits + preferences
  recruiter/                    Dashboard + per-job applicants
  api/
    resume/upload               PDF/DOCX/TXT → ParsedResume
    resume/manual               Manual skill edits
    resume                      Get current parsed resume
    jobs/match                  Top N ranked jobs for the demo user
    jobs/[id]/questions         Get / regenerate screening questions
    apply                       Submit application (auto "pending" if Qs unanswered)
    skip                        Batch skip + feedback
    preferences                 Get/save user preferences
    applications                List user's applications
    recruiter/jobs              List jobs + applicant counts
    recruiter/jobs/[id]/applicants   Applicants for a job, ranked

components/
  ChatShell.tsx                 Stateful chat orchestrator (the Naukri Neo flow)
  JobCard.tsx                   Job card UI with score ring, pills
  QuestionModal.tsx             Bottom sheet for screening questions
  ResumeUpload.tsx              Drag-drop uploader

lib/
  db.ts                         Prisma singleton + ensureDemoUser
  skills-graph.ts               Canonical skill nodes + aliases + extraction
  resume-parser.ts              PDF/DOCX text + structured extraction
  job-matcher.ts                Weighted scoring + signal builder
  question-generator.ts         Per-category templates + Groq overlay
  llm.ts                        Safe Groq JSON helper (OpenAI-compatible client, returns null on failure)
  agent.ts                      LLM agent loop (tool calling + circuit breaker)
  agent-tools.ts                Tool catalog + executors used by the agent

prisma/
  schema.prisma                 SQLite schema
  seed.ts                       150 diverse jobs across 10 templates × 50 companies
```

---

## Data model

- **User**: `id` (cuid), `name`, `email`, has-one Resume + Preferences
- **Resume**: structured JSON columns (`skillsJson`, `experienceJson`, `projectsJson`, `educationJson`) plus `totalYears`, `primaryRole`
- **Job**: `title`, `company`, `companyType`, `level`, `category`, `minYears`/`maxYears`, `requiredSkillsJson`, `niceToHaveSkillsJson`, plus `tagline` and salary range
- **ScreeningQuestion**: per-job, ordered, typed (`single_choice`, `multi_choice`, `text`, `numeric`)
- **Application**: per (user, job) — `status` (applied / skipped / pending), `matchScore`, `answersJson`
- **Feedback**: append-only signal log used by the matcher

The MVP is single-tenant: `DEMO_USER_ID="demo-user"` in `.env`. The schema is
multi-user ready — wiring up auth would only require swapping `ensureDemoUser`
for the authenticated user id in API routes.

---

## Demo flow

1. Open `/chat`. Neo asks for your resume.
2. Drop a PDF/DOCX. Within ~1s you see "Detected Senior Frontend Engineer with 6 years and 18 skills".
3. Neo posts a batch of ranked jobs (cards mimic the screenshots — company avatar, level, "Multiple vacancy" pill, match score, tagline).
4. Tap **Apply now** on any card → bottom-sheet screening questions appear.
   - Answer required ones (notice period, expected CTC, role-specific) → "Successfully applied" message + green checkmark card in the chat.
5. Tap **Apply to all** → submits the whole visible batch (status defaults to `pending` for jobs with required questions; you can fill them later from the chat).
6. Tap **I don't like these jobs** → batch skip + feedback signal; Neo pulls a new batch biased away from those skills/categories.
7. Visit `/recruiter` → see all jobs with applicant counts. Open any job to see candidates sorted by match score, including their answers.

---

## Smoke tests run

```
home            200
chat            200
profile         200
recruiter       200
recruiter/jobs/[id]  200
GET  /api/jobs/match?limit=5    → top 5 frontend jobs at 92-95 match
POST /api/resume/upload         → 24 skills extracted, primaryRole="Frontend Engineer"
POST /api/apply                 → status "pending" while Qs unanswered
POST /api/skip (batch)          → next match call rebalances away from skipped skills
```

---

## Notes & extension hooks

- **Groq powers the agent.** Without a key, the chat shows a friendly fallback message and screening questions fall back to deterministic templates; everything else (parsing, matching, recruiter dashboard) still works.
- **Add a candidate** (e.g. multi-user testing): create a `User` row and switch `DEMO_USER_ID`.
- **Swap providers**: `lib/llm.ts` is the only call site -- it uses the OpenAI SDK pointed at Groq's `/openai/v1` endpoint, so swapping to OpenAI/Anthropic/Gemini is a one-file change.
- **Extend skill graph**: add nodes to `SKILL_GRAPH` in `lib/skills-graph.ts`. Aliases are case-insensitive and word-boundary matched.
