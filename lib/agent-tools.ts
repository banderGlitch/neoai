import { prisma } from "./db";
import { buildUserSignals, scoreJob, type RawJob } from "./job-matcher";
import type { JobCardDTO, ParsedResume, ScreeningQuestionDTO } from "./types";

// ---------------------------------------------------------------------
// UI Commands -- side effects emitted by tools, rendered by the chat UI
// ---------------------------------------------------------------------
export type UICommand =
  | { type: "request_resume_upload"; data: Record<string, never> }
  | {
      type: "show_resume_summary";
      data: {
        primaryRole: string | null;
        totalYears: number;
        skillCount: number;
        topSkills: { display: string; years: number }[];
      };
    }
  | { type: "show_batch"; data: JobCardDTO[] }
  | {
      type: "open_question_modal";
      data: {
        jobId: string;
        jobTitle: string;
        company: string;
        questions: ScreeningQuestionDTO[];
      };
    }
  | {
      type: "show_applied";
      data: {
        id: string;
        title: string;
        company: string;
        location: string;
        workMode: string;
        status: "applied" | "pending";
      };
    }
  | { type: "show_skipped"; data: { count: number; reason: string } }
  | {
      type: "show_application_history";
      data: {
        applications: {
          jobTitle: string;
          company: string;
          status: string;
          score: number;
        }[];
      };
    };

export interface ToolResult {
  forLLM: unknown;
  ui?: UICommand;
}

// ---------------------------------------------------------------------
// Tool definitions -- OpenAI / Groq compatible function schemas
// ---------------------------------------------------------------------
export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "request_resume_upload",
      description:
        "Render the resume upload widget in the chat. Use exactly once when the candidate has not uploaded a resume yet.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_resume_summary",
      description:
        "Read the candidate's parsed resume (years of experience, primary role, top skills). Returns null if no resume is on file. ALWAYS call this before find_matches if you have not seen the resume yet in this conversation.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "find_matches",
      description:
        "Find the top job matches for the candidate based on their resume, preferences, and feedback signals. Renders the jobs as cards in the chat. Returns a compact list for you to reason about.",
      parameters: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "How many jobs to return (default 8, max 15).",
          },
          excludeApplied: {
            type: "boolean",
            description: "Exclude already applied jobs (default true).",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_screening_questions",
      description:
        "Fetch screening questions for a single job AND open the screening modal in the UI. Use this when the user clicks Apply on a job card.",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string" },
        },
        required: ["jobId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "apply_to_job",
      description:
        "Submit a single application. Pass the answers map (questionId -> answer string/array/number) when the user has filled the screening form. The UI shows a green applied confirmation card.",
      parameters: {
        type: "object",
        properties: {
          jobId: { type: "string" },
          matchScore: { type: "number" },
          answers: {
            type: "object",
            description:
              "Map from screening question id to answer (string, array of strings, or number).",
          },
        },
        required: ["jobId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "apply_to_batch",
      description:
        "Submit applications to multiple jobs at once (the 'Apply to all' flow). Status is 'pending' for jobs with required questions; the candidate can fill them later.",
      parameters: {
        type: "object",
        properties: {
          jobIds: { type: "array", items: { type: "string" } },
        },
        required: ["jobIds"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "skip_jobs",
      description:
        "Skip one or more jobs. Use reason='disliked_batch' when the candidate clicked 'I don't like these jobs' so future matches are biased away.",
      parameters: {
        type: "object",
        properties: {
          jobIds: { type: "array", items: { type: "string" } },
          reason: {
            type: "string",
            enum: ["skipped", "disliked_batch"],
          },
        },
        required: ["jobIds"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_preferences",
      description:
        "Update candidate preferences. All fields optional - only set the ones the user mentioned.",
      parameters: {
        type: "object",
        properties: {
          remoteOnly: { type: "boolean" },
          preferredLocations: {
            type: "string",
            description: "Comma separated list e.g. 'Bengaluru, Pune, Remote'.",
          },
          excludedCompanies: { type: "string" },
          minSalaryLpa: { type: "number" },
          roleType: {
            type: "string",
            enum: ["fulltime", "contract", "intern"],
          },
          autoApply: { type: "boolean" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_application_history",
      description:
        "List the candidate's recent applications and their statuses (applied / pending / skipped).",
      parameters: { type: "object", properties: {} },
    },
  },
];

// ---------------------------------------------------------------------
// Tool executors
// ---------------------------------------------------------------------
export async function executeTool(
  name: string,
  rawArgs: unknown,
  userId: string
): Promise<ToolResult> {
  const args = (rawArgs && typeof rawArgs === "object" ? rawArgs : {}) as Record<string, unknown>;

  switch (name) {
    case "request_resume_upload":
      return {
        forLLM: { ok: true, note: "Upload widget rendered." },
        ui: { type: "request_resume_upload", data: {} },
      };

    case "get_resume_summary": {
      const r = await prisma.resume.findUnique({ where: { userId } });
      if (!r) return { forLLM: { resume: null } };
      const skills = JSON.parse(r.skillsJson || "[]") as Array<{
        display: string;
        years: number;
        level: string;
        primary: boolean;
      }>;
      return {
        forLLM: {
          resume: {
            primaryRole: r.primaryRole,
            totalYears: r.totalYears,
            skillCount: skills.length,
            topSkills: skills
              .slice(0, 8)
              .map((s) => `${s.display} (${s.years}y)`),
          },
        },
        ui: {
          type: "show_resume_summary",
          data: {
            primaryRole: r.primaryRole,
            totalYears: r.totalYears,
            skillCount: skills.length,
            topSkills: skills.slice(0, 8),
          },
        },
      };
    }

    case "find_matches": {
      const limit = Math.min(15, Math.max(3, Number(args.limit ?? 8)));
      const excludeApplied = args.excludeApplied !== false;

      const [resume, prefs, jobs, applications, feedback] = await Promise.all([
        prisma.resume.findUnique({ where: { userId } }),
        prisma.preferences.findUnique({ where: { userId } }),
        prisma.job.findMany({}),
        prisma.application.findMany({ where: { userId } }),
        prisma.feedback.findMany({ where: { userId } }),
      ]);
      if (!resume) {
        return { forLLM: { error: "no_resume", note: "Ask the user to upload first." } };
      }

      const parsed: ParsedResume = {
        rawText: resume.rawText,
        fileName: resume.fileName ?? undefined,
        skills: JSON.parse(resume.skillsJson || "[]"),
        experience: JSON.parse(resume.experienceJson || "[]"),
        projects: JSON.parse(resume.projectsJson || "[]"),
        education: JSON.parse(resume.educationJson || "[]"),
        totalYears: resume.totalYears,
        primaryRole: resume.primaryRole,
      };
      const seenJobIds = new Set(applications.map((a) => a.jobId));
      const signals = buildUserSignals(feedback);
      const preferences = {
        remoteOnly: prefs?.remoteOnly ?? false,
        preferredLocations: (prefs?.preferredLocations ?? "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
        excludedCompanies: (prefs?.excludedCompanies ?? "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      };

      const scored = jobs
        .filter((j) => !preferences.excludedCompanies.includes(j.company.toLowerCase()))
        .filter((j) => !excludeApplied || !seenJobIds.has(j.id))
        .map((j) => {
          const raw: RawJob = {
            id: j.id,
            title: j.title,
            category: j.category,
            level: j.level,
            minYears: j.minYears,
            maxYears: j.maxYears,
            workMode: j.workMode,
            location: j.location,
            requiredSkills: JSON.parse(j.requiredSkillsJson || "[]"),
            niceToHaveSkills: JSON.parse(j.niceToHaveSkillsJson || "[]"),
          };
          const score = scoreJob(raw, parsed, preferences, signals);
          const card: JobCardDTO = {
            id: j.id,
            title: j.title,
            company: j.company,
            companyType: j.companyType,
            location: j.location,
            workMode: j.workMode,
            level: j.level,
            category: j.category,
            tagline: j.tagline,
            minYears: j.minYears,
            maxYears: j.maxYears,
            salaryLpaMin: j.salaryLpaMin ?? null,
            salaryLpaMax: j.salaryLpaMax ?? null,
            description: j.description,
            requiredSkills: raw.requiredSkills,
            niceToHaveSkills: raw.niceToHaveSkills,
            matchScore: score.total,
            matchReasons: score.reasons,
          };
          return card;
        })
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, limit);

      const compact = scored.map((c) => ({
        id: c.id,
        title: c.title,
        company: c.company,
        category: c.category,
        score: c.matchScore,
        loc: c.workMode === "remote" ? "Remote" : c.location,
        why: c.matchReasons.slice(0, 2),
      }));
      return {
        forLLM: { count: scored.length, jobs: compact },
        ui: { type: "show_batch", data: scored },
      };
    }

    case "get_screening_questions": {
      const jobId = String(args.jobId ?? "");
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        include: { questions: { orderBy: { order: "asc" } } },
      });
      if (!job) return { forLLM: { error: "job_not_found" } };
      const questions: ScreeningQuestionDTO[] = job.questions.map((q) => ({
        id: q.id,
        question: q.question,
        type: q.type as ScreeningQuestionDTO["type"],
        options: JSON.parse(q.optionsJson || "[]"),
        required: q.required,
      }));
      return {
        forLLM: {
          jobId: job.id,
          jobTitle: job.title,
          company: job.company,
          questionCount: questions.length,
          note: "Modal opened. Wait for answers_submitted event before calling apply_to_job.",
        },
        ui: {
          type: "open_question_modal",
          data: {
            jobId: job.id,
            jobTitle: job.title,
            company: job.company,
            questions,
          },
        },
      };
    }

    case "apply_to_job": {
      const jobId = String(args.jobId ?? "");
      const answers = (args.answers ?? {}) as Record<string, unknown>;
      const matchScore = Number(args.matchScore ?? 0);
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        include: { questions: { where: { required: true } } },
      });
      if (!job) return { forLLM: { error: "job_not_found" } };
      const requiredQs = job.questions.length;
      const answered = Object.keys(answers).length;
      const status: "applied" | "pending" = answered >= requiredQs ? "applied" : "pending";
      await prisma.application.upsert({
        where: { userId_jobId: { userId, jobId } },
        create: {
          userId,
          jobId,
          status,
          matchScore,
          answersJson: JSON.stringify(answers),
        },
        update: {
          status,
          matchScore: matchScore || undefined,
          answersJson: JSON.stringify(answers),
        },
      });
      await prisma.feedback.create({
        data: {
          userId,
          jobId,
          signal: "applied",
          category: job.category,
          skillsJson: job.requiredSkillsJson,
        },
      });
      return {
        forLLM: { ok: true, status, jobId, jobTitle: job.title, company: job.company },
        ui: {
          type: "show_applied",
          data: {
            id: jobId,
            title: job.title,
            company: job.company,
            location: job.location,
            workMode: job.workMode,
            status,
          },
        },
      };
    }

    case "apply_to_batch": {
      const jobIds = Array.isArray(args.jobIds) ? (args.jobIds as unknown[]).map(String) : [];
      const jobs = await prisma.job.findMany({
        where: { id: { in: jobIds } },
        include: { questions: { where: { required: true } } },
      });
      const results: Array<{ jobId: string; jobTitle: string; status: string; company: string }> = [];
      for (const j of jobs) {
        const requiredQs = j.questions.length;
        const status: "applied" | "pending" = requiredQs > 0 ? "pending" : "applied";
        await prisma.application.upsert({
          where: { userId_jobId: { userId, jobId: j.id } },
          create: {
            userId,
            jobId: j.id,
            status,
            matchScore: 0,
            answersJson: "{}",
          },
          update: { status },
        });
        await prisma.feedback.create({
          data: {
            userId,
            jobId: j.id,
            signal: "applied",
            category: j.category,
            skillsJson: j.requiredSkillsJson,
          },
        });
        results.push({ jobId: j.id, jobTitle: j.title, company: j.company, status });
      }
      return { forLLM: { ok: true, count: results.length, results } };
    }

    case "skip_jobs": {
      const jobIds = Array.isArray(args.jobIds) ? (args.jobIds as unknown[]).map(String) : [];
      const reason = (args.reason as string) ?? "skipped";
      const jobs = await prisma.job.findMany({ where: { id: { in: jobIds } } });
      for (const j of jobs) {
        await prisma.application.upsert({
          where: { userId_jobId: { userId, jobId: j.id } },
          create: {
            userId,
            jobId: j.id,
            status: "skipped",
            matchScore: 0,
          },
          update: { status: "skipped" },
        });
        await prisma.feedback.create({
          data: {
            userId,
            jobId: j.id,
            signal: reason === "disliked_batch" ? "disliked_batch" : "skipped",
            category: j.category,
            skillsJson: j.requiredSkillsJson,
          },
        });
      }
      return {
        forLLM: { ok: true, skipped: jobs.length, reason },
        ui: { type: "show_skipped", data: { count: jobs.length, reason } },
      };
    }

    case "update_preferences": {
      const data: Record<string, unknown> = {};
      for (const k of [
        "remoteOnly",
        "preferredLocations",
        "excludedCompanies",
        "minSalaryLpa",
        "roleType",
        "autoApply",
      ]) {
        if (args[k] !== undefined) data[k] = args[k];
      }
      const updated = await prisma.preferences.upsert({
        where: { userId },
        create: { userId, ...(data as object) },
        update: data as object,
      });
      return { forLLM: { ok: true, preferences: updated } };
    }

    case "get_application_history": {
      const apps = await prisma.application.findMany({
        where: { userId },
        include: { job: true },
        orderBy: { updatedAt: "desc" },
        take: 20,
      });
      const list = apps.map((a) => ({
        jobTitle: a.job.title,
        company: a.job.company,
        status: a.status,
        score: a.matchScore,
      }));
      return {
        forLLM: { count: list.length, applications: list },
        ui: { type: "show_application_history", data: { applications: list } },
      };
    }

    default:
      return { forLLM: { error: `unknown_tool:${name}` } };
  }
}
