// Normalized skill graph used by the matcher and the resume parser.
// Each canonical skill has aliases, a category, and (optionally) related skills
// that contribute partial credit during matching.

export type SkillCategory =
  | "frontend"
  | "backend"
  | "mobile"
  | "data"
  | "aiml"
  | "devops"
  | "qa"
  | "design"
  | "product"
  | "language"
  | "soft";

export interface SkillNode {
  name: string; // canonical name (lowercase)
  display: string; // pretty name for UI
  category: SkillCategory;
  aliases: string[];
  related?: string[]; // canonical names that share partial credit
}

export const SKILL_GRAPH: SkillNode[] = [
  // Frontend
  { name: "react", display: "React", category: "frontend", aliases: ["reactjs", "react.js"], related: ["nextjs", "redux", "typescript", "javascript"] },
  { name: "nextjs", display: "Next.js", category: "frontend", aliases: ["next.js", "next js"], related: ["react", "typescript", "vercel"] },
  { name: "vue", display: "Vue", category: "frontend", aliases: ["vuejs", "vue.js", "nuxt"], related: ["javascript", "typescript"] },
  { name: "angular", display: "Angular", category: "frontend", aliases: ["angularjs", "angular 2+"], related: ["typescript", "rxjs"] },
  { name: "svelte", display: "Svelte", category: "frontend", aliases: ["sveltekit"], related: ["javascript", "typescript"] },
  { name: "html", display: "HTML", category: "frontend", aliases: ["html5"] },
  { name: "css", display: "CSS", category: "frontend", aliases: ["css3", "scss", "sass"], related: ["tailwind"] },
  { name: "tailwind", display: "Tailwind CSS", category: "frontend", aliases: ["tailwindcss"], related: ["css"] },
  { name: "redux", display: "Redux", category: "frontend", aliases: ["redux toolkit", "rtk"], related: ["react"] },
  { name: "javascript", display: "JavaScript", category: "language", aliases: ["js", "es6"], related: ["typescript"] },
  { name: "typescript", display: "TypeScript", category: "language", aliases: ["ts"], related: ["javascript"] },

  // Backend
  { name: "node", display: "Node.js", category: "backend", aliases: ["nodejs", "node.js"], related: ["express", "javascript", "typescript"] },
  { name: "express", display: "Express", category: "backend", aliases: ["expressjs"], related: ["node"] },
  { name: "nestjs", display: "NestJS", category: "backend", aliases: ["nest.js"], related: ["node", "typescript"] },
  { name: "python", display: "Python", category: "language", aliases: ["py"], related: ["django", "flask", "fastapi"] },
  { name: "django", display: "Django", category: "backend", aliases: [], related: ["python"] },
  { name: "flask", display: "Flask", category: "backend", aliases: [], related: ["python"] },
  { name: "fastapi", display: "FastAPI", category: "backend", aliases: [], related: ["python"] },
  { name: "java", display: "Java", category: "language", aliases: [], related: ["spring", "kotlin"] },
  { name: "spring", display: "Spring Boot", category: "backend", aliases: ["spring boot", "springboot"], related: ["java"] },
  { name: "go", display: "Go", category: "language", aliases: ["golang"] },
  { name: "ruby", display: "Ruby", category: "language", aliases: ["rails", "ruby on rails"] },
  { name: "csharp", display: "C#", category: "language", aliases: ["c#", ".net", "dotnet", "asp.net"] },
  { name: "rust", display: "Rust", category: "language", aliases: [] },
  { name: "graphql", display: "GraphQL", category: "backend", aliases: ["apollo"], related: ["node"] },
  { name: "rest", display: "REST APIs", category: "backend", aliases: ["rest api", "restful"] },
  { name: "grpc", display: "gRPC", category: "backend", aliases: [] },

  // Databases
  { name: "postgres", display: "PostgreSQL", category: "backend", aliases: ["postgresql", "psql"], related: ["sql"] },
  { name: "mysql", display: "MySQL", category: "backend", aliases: [], related: ["sql"] },
  { name: "mongodb", display: "MongoDB", category: "backend", aliases: ["mongo"] },
  { name: "redis", display: "Redis", category: "backend", aliases: [] },
  { name: "elasticsearch", display: "Elasticsearch", category: "backend", aliases: ["elastic"] },
  { name: "sql", display: "SQL", category: "data", aliases: [], related: ["postgres", "mysql"] },

  // Mobile
  { name: "react-native", display: "React Native", category: "mobile", aliases: ["reactnative"], related: ["react", "javascript"] },
  { name: "flutter", display: "Flutter", category: "mobile", aliases: ["dart"], related: [] },
  { name: "android", display: "Android (Kotlin)", category: "mobile", aliases: ["kotlin", "android sdk"], related: ["java"] },
  { name: "ios", display: "iOS (Swift)", category: "mobile", aliases: ["swift", "swiftui"] },

  // Data / ML
  { name: "pandas", display: "Pandas", category: "data", aliases: [], related: ["python", "numpy"] },
  { name: "numpy", display: "NumPy", category: "data", aliases: [], related: ["python"] },
  { name: "spark", display: "Apache Spark", category: "data", aliases: ["pyspark"], related: ["python"] },
  { name: "airflow", display: "Airflow", category: "data", aliases: [], related: ["python"] },
  { name: "tableau", display: "Tableau", category: "data", aliases: [] },
  { name: "powerbi", display: "Power BI", category: "data", aliases: ["power bi"] },
  { name: "tensorflow", display: "TensorFlow", category: "aiml", aliases: ["tf"], related: ["python"] },
  { name: "pytorch", display: "PyTorch", category: "aiml", aliases: ["torch"], related: ["python"] },
  { name: "scikit", display: "scikit-learn", category: "aiml", aliases: ["sklearn", "scikit-learn"], related: ["python"] },
  { name: "llm", display: "LLM / GenAI", category: "aiml", aliases: ["genai", "llms", "openai", "anthropic", "groq"], related: ["python", "rag"] },
  { name: "rag", display: "RAG", category: "aiml", aliases: ["retrieval augmented generation"], related: ["llm", "vector"] },
  { name: "vector", display: "Vector DB", category: "aiml", aliases: ["pinecone", "weaviate", "qdrant", "chroma"], related: ["llm"] },
  { name: "nlp", display: "NLP", category: "aiml", aliases: ["natural language processing"], related: ["python", "llm"] },
  { name: "cv", display: "Computer Vision", category: "aiml", aliases: ["opencv", "computer vision"], related: ["python"] },

  // DevOps / Cloud
  { name: "docker", display: "Docker", category: "devops", aliases: [], related: ["kubernetes"] },
  { name: "kubernetes", display: "Kubernetes", category: "devops", aliases: ["k8s"], related: ["docker"] },
  { name: "aws", display: "AWS", category: "devops", aliases: ["amazon web services", "ec2", "s3", "lambda"], related: [] },
  { name: "gcp", display: "GCP", category: "devops", aliases: ["google cloud"], related: [] },
  { name: "azure", display: "Azure", category: "devops", aliases: ["microsoft azure"], related: [] },
  { name: "terraform", display: "Terraform", category: "devops", aliases: ["iac"], related: [] },
  { name: "ansible", display: "Ansible", category: "devops", aliases: [] },
  { name: "cicd", display: "CI/CD", category: "devops", aliases: ["jenkins", "github actions", "gitlab ci"] },
  { name: "linux", display: "Linux", category: "devops", aliases: ["unix", "bash", "shell"] },

  // QA / Testing
  { name: "selenium", display: "Selenium", category: "qa", aliases: [] },
  { name: "cypress", display: "Cypress", category: "qa", aliases: [], related: ["javascript"] },
  { name: "playwright", display: "Playwright", category: "qa", aliases: [], related: ["javascript", "typescript"] },
  { name: "jest", display: "Jest", category: "qa", aliases: [], related: ["javascript"] },
  { name: "junit", display: "JUnit", category: "qa", aliases: [], related: ["java"] },

  // Design / Product
  { name: "figma", display: "Figma", category: "design", aliases: [] },
  { name: "sketch", display: "Sketch", category: "design", aliases: [] },
  { name: "uxr", display: "UX Research", category: "design", aliases: ["user research"] },
  { name: "product", display: "Product Management", category: "product", aliases: ["pm", "product manager"] },
  { name: "agile", display: "Agile / Scrum", category: "product", aliases: ["scrum", "kanban", "jira"] },
  { name: "analytics", display: "Product Analytics", category: "product", aliases: ["mixpanel", "amplitude", "ga4"] },
];

const ALIAS_TO_CANONICAL: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const node of SKILL_GRAPH) {
    m.set(node.name, node.name);
    m.set(node.display.toLowerCase(), node.name);
    for (const a of node.aliases) m.set(a.toLowerCase(), node.name);
  }
  return m;
})();

const SKILL_BY_NAME: Map<string, SkillNode> = new Map(
  SKILL_GRAPH.map((n) => [n.name, n])
);

/** Map any alias/name to its canonical key, or null if unknown. */
export function canonicalize(raw: string): string | null {
  const k = raw.trim().toLowerCase();
  return ALIAS_TO_CANONICAL.get(k) ?? null;
}

export function displayName(canonical: string): string {
  return SKILL_BY_NAME.get(canonical)?.display ?? canonical;
}

export function categoryOf(canonical: string): SkillCategory | null {
  return SKILL_BY_NAME.get(canonical)?.category ?? null;
}

export function relatedOf(canonical: string): string[] {
  return SKILL_BY_NAME.get(canonical)?.related ?? [];
}

/** Extract canonical skill names from free text, sorted by frequency. */
export function extractSkills(text: string): { name: string; hits: number }[] {
  const lower = " " + text.toLowerCase().replace(/[\n\r]/g, " ") + " ";
  const counts = new Map<string, number>();
  for (const node of SKILL_GRAPH) {
    const variants = [node.name, node.display.toLowerCase(), ...node.aliases.map((a) => a.toLowerCase())];
    let total = 0;
    for (const v of variants) {
      // word boundary-ish match for short tokens, substring for multi-word
      const needle = v.replace(/\./g, "\\.");
      const re = new RegExp(`(^|[^a-z0-9+#])${needle}([^a-z0-9+#]|$)`, "g");
      const matches = lower.match(re);
      if (matches) total += matches.length;
    }
    if (total > 0) counts.set(node.name, total);
  }
  return [...counts.entries()]
    .map(([name, hits]) => ({ name, hits }))
    .sort((a, b) => b.hits - a.hits);
}
