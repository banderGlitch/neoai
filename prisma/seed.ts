import { PrismaClient } from "@prisma/client";
import { generateQuestionsForJob } from "../lib/question-generator";

const prisma = new PrismaClient();

interface Template {
  category: string;
  titles: string[];
  required: string[][]; // sets of required skills
  nice: string[];
  description: string;
}

const TEMPLATES: Template[] = [
  {
    category: "frontend",
    titles: ["Frontend Developer", "UI Engineer", "React Developer", "Senior Frontend Engineer", "Web Developer"],
    required: [
      ["react", "javascript", "typescript", "html", "css"],
      ["react", "redux", "typescript", "tailwind"],
      ["nextjs", "react", "typescript"],
      ["angular", "typescript", "rxjs", "html"],
      ["vue", "javascript", "typescript"],
    ],
    nice: ["graphql", "jest", "cypress", "figma"],
    description: "Build performant, accessible web interfaces. Collaborate closely with design and product to ship customer-facing features end-to-end.",
  },
  {
    category: "backend",
    titles: ["Backend Engineer", "Software Engineer (Cloud)", "Java Backend Developer", "Node.js Engineer", "Python Backend Developer"],
    required: [
      ["node", "express", "postgres", "rest"],
      ["java", "spring", "mysql", "rest"],
      ["python", "django", "postgres", "rest"],
      ["python", "fastapi", "redis", "postgres"],
      ["node", "nestjs", "mongodb", "graphql"],
      ["go", "postgres", "grpc"],
      ["csharp", "sql", "rest"],
    ],
    nice: ["docker", "kubernetes", "aws", "redis", "elasticsearch"],
    description: "Design and own backend services that power product features. Work on APIs, data models, observability and reliability.",
  },
  {
    category: "fullstack",
    titles: ["Full Stack Engineer", "Software Engineer", "Senior Full Stack Developer", "MERN Stack Developer"],
    required: [
      ["react", "node", "typescript", "postgres"],
      ["react", "python", "django", "postgres"],
      ["nextjs", "node", "mongodb", "typescript"],
      ["vue", "node", "mysql"],
    ],
    nice: ["docker", "aws", "graphql", "jest"],
    description: "Own features end-to-end across the stack. You'll touch frontend, backend, and infra to deliver impactful changes quickly.",
  },
  {
    category: "mobile",
    titles: ["Mobile Engineer", "Android Developer", "iOS Developer", "React Native Engineer", "Flutter Developer"],
    required: [
      ["android", "java"],
      ["ios", "javascript"],
      ["react-native", "react", "typescript"],
      ["flutter"],
    ],
    nice: ["rest", "graphql", "firebase"],
    description: "Build delightful, performant mobile apps used by millions. Collaborate with design and backend to ship cross-platform features.",
  },
  {
    category: "aiml",
    titles: ["Machine Learning Engineer", "AI Engineer", "Data Scientist", "Senior ML Engineer", "Applied Scientist", "GenAI Engineer"],
    required: [
      ["python", "pytorch", "scikit", "nlp"],
      ["python", "tensorflow", "cv"],
      ["python", "pandas", "scikit"],
      ["python", "llm", "rag", "vector"],
    ],
    nice: ["docker", "aws", "spark", "airflow"],
    description: "Build ML systems that move business metrics: data prep, modeling, evaluation, deployment and monitoring.",
  },
  {
    category: "devops",
    titles: ["DevOps Engineer", "Site Reliability Engineer", "Cloud Engineer", "Platform Engineer", "Senior DevOps Engineer"],
    required: [
      ["aws", "docker", "kubernetes", "terraform"],
      ["gcp", "kubernetes", "cicd", "linux"],
      ["azure", "terraform", "cicd"],
      ["aws", "ansible", "linux"],
    ],
    nice: ["python", "go", "grafana"],
    description: "Run and improve our cloud infrastructure. Automate everything, reduce toil, and keep production reliable.",
  },
  {
    category: "data",
    titles: ["Data Engineer", "Analytics Engineer", "BI Developer", "Senior Data Engineer", "Data Analyst"],
    required: [
      ["python", "spark", "airflow", "sql"],
      ["sql", "tableau", "python"],
      ["sql", "powerbi"],
      ["python", "airflow", "postgres", "sql"],
    ],
    nice: ["aws", "dbt", "snowflake", "kafka"],
    description: "Build robust data pipelines and models that the whole company depends on. Bring rigor to data quality and observability.",
  },
  {
    category: "qa",
    titles: ["QA Engineer", "SDET", "Automation Test Engineer", "Senior QA Engineer", "Test Lead"],
    required: [
      ["selenium", "java", "junit"],
      ["cypress", "javascript"],
      ["playwright", "typescript"],
      ["selenium", "python"],
    ],
    nice: ["jenkins", "docker", "rest"],
    description: "Champion quality across the product. Build automation frameworks, run integration suites, and partner with engineers on testability.",
  },
  {
    category: "design",
    titles: ["Product Designer", "UX Designer", "UI Designer", "Senior Product Designer", "Design Lead"],
    required: [
      ["figma", "uxr"],
      ["figma", "sketch"],
    ],
    nice: ["product", "analytics"],
    description: "Shape the product experience from research to polished pixels. Partner with PM and engineering across the design lifecycle.",
  },
  {
    category: "product",
    titles: ["Product Manager", "Senior Product Manager", "Associate Product Manager", "Group Product Manager"],
    required: [
      ["product", "agile", "analytics"],
      ["product", "agile"],
    ],
    nice: ["sql", "figma"],
    description: "Own a product area end-to-end. Define strategy, prioritize roadmap, and partner with engineering and design to ship.",
  },
];

const COMPANIES: Array<{ name: string; type: string; tagline: string }> = [
  { name: "Tech Mahindra", type: "mnc", tagline: "Global tech leader with strong telecom focus" },
  { name: "Infosys", type: "mnc", tagline: "Top-tier services and digital transformation" },
  { name: "TCS", type: "mnc", tagline: "Worlds largest IT services player" },
  { name: "Wipro", type: "mnc", tagline: "Hybrid roles across BFSI and retail" },
  { name: "Cognizant", type: "mnc", tagline: "Modern apps for Fortune 500 clients" },
  { name: "Capgemini", type: "mnc", tagline: "Cloud transformation programs" },
  { name: "Accenture", type: "mnc", tagline: "Strategy + tech consulting at scale" },
  { name: "HCLTech", type: "mnc", tagline: "Engineering services across geographies" },
  { name: "IBM", type: "mnc", tagline: "Hybrid cloud and AI for enterprise" },
  { name: "Microsoft", type: "mnc", tagline: "Build for Azure and M365 customers" },
  { name: "Google", type: "mnc", tagline: "Hyperscale systems with global impact" },
  { name: "Amazon", type: "mnc", tagline: "Customer obsession at planet scale" },
  { name: "Meta", type: "mnc", tagline: "Connect billions with great products" },
  { name: "Atlassian", type: "midsize", tagline: "Tools that power modern software teams" },
  { name: "Salesforce", type: "mnc", tagline: "CRM and platform innovation" },
  { name: "Oracle", type: "mnc", tagline: "Database, ERP and cloud infra" },
  { name: "Adobe", type: "mnc", tagline: "Creative + experience cloud" },
  { name: "ServiceNow", type: "mnc", tagline: "Enterprise workflow automation" },
  { name: "Cisco", type: "mnc", tagline: "Network, security and observability" },
  { name: "VMware", type: "mnc", tagline: "Multi-cloud platform engineering" },
  { name: "Razorpay", type: "unicorn", tagline: "Payments infra for the internet" },
  { name: "CRED", type: "unicorn", tagline: "Premium fintech experiences" },
  { name: "Zerodha", type: "midsize", tagline: "India's largest stockbroker" },
  { name: "Swiggy", type: "unicorn", tagline: "Hyperlocal commerce at scale" },
  { name: "Zomato", type: "unicorn", tagline: "Food + dining super-app" },
  { name: "Flipkart", type: "unicorn", tagline: "India's commerce flywheel" },
  { name: "PhonePe", type: "unicorn", tagline: "Digital payments and commerce" },
  { name: "Paytm", type: "unicorn", tagline: "Payments and merchant services" },
  { name: "Ola", type: "unicorn", tagline: "Mobility platform" },
  { name: "Meesho", type: "unicorn", tagline: "Social commerce for Bharat" },
  { name: "Postman", type: "unicorn", tagline: "API-first developer platform" },
  { name: "Freshworks", type: "midsize", tagline: "SaaS for customer engagement" },
  { name: "Zoho", type: "midsize", tagline: "Privately built SaaS suite" },
  { name: "Browserstack", type: "unicorn", tagline: "Cross-browser testing platform" },
  { name: "InVideo", type: "startup", tagline: "AI video creation for everyone" },
  { name: "Hasura", type: "startup", tagline: "Instant APIs over your data" },
  { name: "Atlan", type: "unicorn", tagline: "Modern data collaboration" },
  { name: "Sarvam AI", type: "startup", tagline: "Indic-first GenAI" },
  { name: "Krutrim", type: "unicorn", tagline: "Indian AI ecosystem" },
  { name: "Yellow.ai", type: "midsize", tagline: "Conversational AI for enterprise" },
  { name: "Inshorts", type: "midsize", tagline: "News in 60 words" },
  { name: "Slice", type: "unicorn", tagline: "Reimagined cards and credit" },
  { name: "Cleartax", type: "midsize", tagline: "Tax and finance platform" },
  { name: "Groww", type: "unicorn", tagline: "Investing for next-gen India" },
  { name: "Contours Consulting Edge", type: "startup", tagline: "Startup environment with SaaS focus" },
  { name: "Fortified Infotech EDI", type: "startup", tagline: "Established IT firm since 2015 with product cult" },
  { name: "BlueOcean Labs", type: "startup", tagline: "Early-stage labs - ship fast, learn faster" },
  { name: "Northwind Systems", type: "midsize", tagline: "Industrial software for energy" },
  { name: "Ridgeline Tech", type: "agency", tagline: "Boutique digital agency" },
  { name: "Crestpoint Digital", type: "agency", tagline: "Custom software for SMBs" },
  { name: "PixelForge Studio", type: "agency", tagline: "Design + dev studio for D2C brands" },
];

const LOCATIONS = [
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Mumbai",
  "Delhi NCR",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
  "Remote",
];

const WORK_MODES = ["hybrid", "hybrid", "remote", "onsite"]; // hybrid biased
const LEVELS: Array<{ id: string; min: number; max: number }> = [
  { id: "entry", min: 0, max: 2 },
  { id: "mid", min: 2, max: 5 },
  { id: "senior", min: 5, max: 9 },
  { id: "lead", min: 8, max: 14 },
];

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function rngFromSeed(seed: number): () => number {
  // Mulberry32
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function buildJobs(): Array<{
  title: string;
  company: string;
  companyType: string;
  tagline: string;
  location: string;
  workMode: string;
  level: string;
  category: string;
  minYears: number;
  maxYears: number;
  salaryLpaMin: number;
  salaryLpaMax: number;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
}> {
  const rng = rngFromSeed(42);
  const out: ReturnType<typeof buildJobs> = [];
  const target = 150;
  let i = 0;
  while (out.length < target) {
    const tpl = TEMPLATES[i % TEMPLATES.length];
    const company = pick(COMPANIES, rng);
    const reqSet = pick(tpl.required, rng);
    const titleBase = pick(tpl.titles, rng);
    const lvl = pick(LEVELS, rng);
    const isLead = lvl.id === "lead";
    const title = isLead && !/lead|senior|principal/i.test(titleBase) ? `Lead ${titleBase}` : titleBase;
    const minYears = lvl.min;
    const maxYears = lvl.max;
    const baseSalary = 4 + minYears * 2.2 + (company.type === "startup" ? 1 : company.type === "unicorn" ? 4 : company.type === "mnc" ? 2 : 0);
    const salaryLpaMin = Math.round(baseSalary * 10) / 10;
    const salaryLpaMax = Math.round((baseSalary + 4 + maxYears * 1.4) * 10) / 10;

    out.push({
      title,
      company: company.name,
      companyType: company.type,
      tagline: company.tagline,
      location: pick(LOCATIONS, rng),
      workMode: pick(WORK_MODES, rng),
      level: lvl.id,
      category: tpl.category === "fullstack" ? "frontend" : tpl.category, // keep matcher happy; tag full stack as frontend by default
      minYears,
      maxYears,
      salaryLpaMin,
      salaryLpaMax,
      description: tpl.description,
      requiredSkills: reqSet,
      niceToHaveSkills: tpl.nice,
    });
    i++;
  }
  return out;
}

async function main() {
  console.log("[seed] clearing existing jobs...");
  await prisma.application.deleteMany({});
  await prisma.feedback.deleteMany({});
  await prisma.screeningQuestion.deleteMany({});
  await prisma.job.deleteMany({});

  const jobs = buildJobs();
  console.log(`[seed] inserting ${jobs.length} jobs...`);
  for (const job of jobs) {
    const created = await prisma.job.create({
      data: {
        title: job.title,
        company: job.company,
        companyType: job.companyType,
        location: job.location,
        workMode: job.workMode,
        minYears: job.minYears,
        maxYears: job.maxYears,
        salaryLpaMin: job.salaryLpaMin,
        salaryLpaMax: job.salaryLpaMax,
        description: job.description,
        tagline: job.tagline,
        level: job.level,
        category: job.category,
        requiredSkillsJson: JSON.stringify(job.requiredSkills),
        niceToHaveSkillsJson: JSON.stringify(job.niceToHaveSkills),
      },
    });
    const qs = generateQuestionsForJob({
      category: job.category,
      level: job.level,
      requiredSkills: job.requiredSkills,
      title: job.title,
    });
    await prisma.screeningQuestion.createMany({
      data: qs.map((q, idx) => ({
        jobId: created.id,
        question: q.question,
        type: q.type,
        optionsJson: JSON.stringify(q.options),
        required: q.required,
        order: idx,
      })),
    });
  }

  console.log("[seed] ensuring demo user...");
  await prisma.user.upsert({
    where: { id: "demo-user" },
    create: {
      id: "demo-user",
      name: "Demo Candidate",
      email: "demo@neo.jobs",
      preferences: {
        create: {
          remoteOnly: false,
          preferredLocations: "Bengaluru,Pune,Hyderabad,Remote",
          autoApply: false,
        },
      },
    },
    update: {},
  });

  console.log("[seed] done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
