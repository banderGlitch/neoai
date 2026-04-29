import type { ScreeningQuestionDTO } from "./types";
import { llmJson } from "./llm";
import { displayName } from "./skills-graph";

interface QuestionTemplate {
  question: string;
  type: ScreeningQuestionDTO["type"];
  options: string[];
  required: boolean;
}

const NOTICE_OPTIONS = [
  "15 Days or less",
  "1 Month",
  "2 Months",
  "3 Months",
  "More than 3 Months",
  "Serving Notice Period",
];

const YEARS_OPTIONS = ["0-1 years", "1-3 years", "3-5 years", "5-8 years", "8+ years"];

function commonQuestions(): QuestionTemplate[] {
  return [
    {
      question: "What is your notice period?",
      type: "single_choice",
      options: NOTICE_OPTIONS,
      required: true,
    },
    {
      question: "What is your current annual CTC (in LPA)?",
      type: "numeric",
      options: [],
      required: false,
    },
    {
      question: "What is your expected annual CTC (in LPA)?",
      type: "numeric",
      options: [],
      required: true,
    },
  ];
}

function categoryQuestions(category: string, requiredSkills: string[], primary: string): QuestionTemplate[] {
  const primaryDisplay = displayName(primary);
  switch (category) {
    case "frontend":
      return [
        {
          question: `How many years of experience do you have with ${primaryDisplay}?`,
          type: "single_choice",
          options: YEARS_OPTIONS,
          required: true,
        },
        {
          question: "Describe a UI component or feature you built that you are most proud of, and the trade-offs you made.",
          type: "text",
          options: [],
          required: false,
        },
        {
          question: "Are you comfortable with responsive design and accessibility (WCAG)?",
          type: "single_choice",
          options: ["Yes, extensively", "Some experience", "Limited", "No"],
          required: true,
        },
      ];
    case "backend":
      return [
        {
          question: `Rate your hands-on experience with ${primaryDisplay} (1-5).`,
          type: "single_choice",
          options: ["1 - Beginner", "2", "3 - Intermediate", "4", "5 - Expert"],
          required: true,
        },
        {
          question: "Walk us through how you would design a rate-limited API for a public service.",
          type: "text",
          options: [],
          required: false,
        },
        {
          question: "Which databases have you worked with at production scale?",
          type: "multi_choice",
          options: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "DynamoDB", "None"],
          required: true,
        },
      ];
    case "aiml":
      return [
        {
          question: "Have you shipped a model or AI feature to production?",
          type: "single_choice",
          options: ["Yes, multiple", "Yes, one", "Internal/POC only", "No"],
          required: true,
        },
        {
          question: "Which areas have you worked on hands-on?",
          type: "multi_choice",
          options: ["NLP / LLMs", "Computer Vision", "Recommender Systems", "Forecasting", "Tabular ML", "RAG / Vector DBs"],
          required: true,
        },
        {
          question: "Describe a project where you used machine learning to solve a real business problem.",
          type: "text",
          options: [],
          required: false,
        },
      ];
    case "devops":
      return [
        {
          question: "Which cloud platforms are you most comfortable with?",
          type: "multi_choice",
          options: ["AWS", "GCP", "Azure", "On-prem", "Other"],
          required: true,
        },
        {
          question: "Have you written and maintained Infrastructure as Code (Terraform / Pulumi / CDK)?",
          type: "single_choice",
          options: ["Daily", "Weekly", "Occasionally", "Never"],
          required: true,
        },
        {
          question: "Describe an incident you led to resolution and what you changed afterwards.",
          type: "text",
          options: [],
          required: false,
        },
      ];
    case "data":
      return [
        {
          question: "Which data tools do you use day-to-day?",
          type: "multi_choice",
          options: ["SQL", "Python", "Spark / PySpark", "Airflow", "dbt", "Tableau / Power BI", "Snowflake / BigQuery / Redshift"],
          required: true,
        },
        {
          question: "Describe a data pipeline you built end-to-end, including its volume.",
          type: "text",
          options: [],
          required: false,
        },
        {
          question: `How many years of SQL experience do you have?`,
          type: "single_choice",
          options: YEARS_OPTIONS,
          required: true,
        },
      ];
    case "mobile":
      return [
        {
          question: "Which platforms have you shipped apps on?",
          type: "multi_choice",
          options: ["Android (Kotlin/Java)", "iOS (Swift)", "React Native", "Flutter"],
          required: true,
        },
        {
          question: "Have you published an app to the App Store / Play Store?",
          type: "single_choice",
          options: ["Yes, multiple", "Yes, one", "Internal distribution only", "No"],
          required: true,
        },
        {
          question: "Describe how you handle offline-first behavior in mobile apps.",
          type: "text",
          options: [],
          required: false,
        },
      ];
    case "qa":
      return [
        {
          question: "Which test automation tools have you used?",
          type: "multi_choice",
          options: ["Selenium", "Cypress", "Playwright", "Appium", "JUnit / TestNG", "Postman / REST Assured"],
          required: true,
        },
        {
          question: "What is your experience with performance / load testing?",
          type: "single_choice",
          options: ["Extensive", "Some", "None"],
          required: true,
        },
        {
          question: "Describe your approach to building a test plan for a new feature.",
          type: "text",
          options: [],
          required: false,
        },
      ];
    case "design":
      return [
        {
          question: "Which design tools are you proficient in?",
          type: "multi_choice",
          options: ["Figma", "Sketch", "Adobe XD", "Photoshop", "Illustrator", "Framer"],
          required: true,
        },
        {
          question: "Share a link to your portfolio (or describe a recent flow you designed).",
          type: "text",
          options: [],
          required: true,
        },
        {
          question: "How do you incorporate user research into your designs?",
          type: "text",
          options: [],
          required: false,
        },
      ];
    case "product":
      return [
        {
          question: "How many products / features have you shipped end-to-end?",
          type: "single_choice",
          options: ["10+", "5-10", "2-5", "0-1"],
          required: true,
        },
        {
          question: "Describe a metric you owned and how you moved it.",
          type: "text",
          options: [],
          required: true,
        },
        {
          question: "Which product analytics tools have you used?",
          type: "multi_choice",
          options: ["Mixpanel", "Amplitude", "GA4", "Heap", "Pendo", "Custom"],
          required: false,
        },
      ];
    default:
      return [
        {
          question: `How many years of experience do you have with ${primaryDisplay}?`,
          type: "single_choice",
          options: YEARS_OPTIONS,
          required: true,
        },
        {
          question: "Describe a project where you used the required tech stack.",
          type: "text",
          options: [],
          required: false,
        },
      ];
  }
}

export function generateQuestionsForJob(args: {
  category: string;
  level: string;
  requiredSkills: string[];
  title: string;
}): QuestionTemplate[] {
  const primary = args.requiredSkills[0] ?? "";
  const list = [
    ...commonQuestions(),
    ...categoryQuestions(args.category, args.requiredSkills, primary),
  ];
  // For senior+ roles, add a leadership question
  if (args.level === "senior" || args.level === "lead") {
    list.push({
      question: "Have you led / mentored a team of engineers?",
      type: "single_choice",
      options: ["Led 5+ engineers", "Led 2-4 engineers", "Mentored peers", "No"],
      required: true,
    });
  }
  return list;
}

/**
 * Optionally polish/diversify the static template using Groq. Falls back to the
 * heuristic list if Groq is not configured or returns invalid JSON.
 */
export async function dynamicQuestionsForJob(args: {
  category: string;
  level: string;
  requiredSkills: string[];
  title: string;
  company: string;
}): Promise<QuestionTemplate[]> {
  const base = generateQuestionsForJob(args);
  const ai = await llmJson<{ questions: QuestionTemplate[] }>(
    "You generate concise, role-specific recruiter screening questions. Output strict JSON.",
    `Job title: ${args.title}\nCompany: ${args.company}\nCategory: ${args.category}\nLevel: ${args.level}\nRequired skills: ${args.requiredSkills.join(", ")}\n\nReturn JSON of shape: {"questions": [{"question": string, "type": "single_choice"|"multi_choice"|"text"|"numeric", "options": string[], "required": boolean}]}\n\nRules:\n- 4 to 6 questions total.\n- At least one numeric or single_choice question about experience with the primary required skill.\n- Always include a notice-period question with the standard options.\n- Always include an expected CTC question (numeric).\n- One open-ended "describe a project" style text question that mentions a required skill by name.\n- Vary phrasing - do not reuse the literal templates the user has seen before.`,
    { temperature: 0.6, maxTokens: 700 }
  );
  if (ai && Array.isArray(ai.questions) && ai.questions.length >= 3) {
    // sanitize
    return ai.questions
      .filter((q) => q && typeof q.question === "string" && q.question.length < 300)
      .slice(0, 6)
      .map((q) => ({
        question: q.question,
        type: ["single_choice", "multi_choice", "text", "numeric"].includes(q.type) ? q.type : "text",
        options: Array.isArray(q.options) ? q.options.slice(0, 8).map(String) : [],
        required: !!q.required,
      }));
  }
  return base;
}
