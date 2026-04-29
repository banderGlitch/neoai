export interface SkillEntry {
  name: string; // canonical
  display: string;
  level: "beginner" | "intermediate" | "advanced" | "expert";
  years: number;
  primary: boolean;
}

export interface ExperienceEntry {
  company: string;
  title: string;
  startYear?: number;
  endYear?: number; // undefined => present
  description: string;
  skills: string[]; // canonical
}

export interface ProjectEntry {
  name: string;
  description: string;
  skills: string[];
}

export interface EducationEntry {
  institution: string;
  degree: string;
  field?: string;
  year?: number;
}

export interface ParsedResume {
  rawText: string;
  fileName?: string;
  skills: SkillEntry[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  education: EducationEntry[];
  totalYears: number;
  primaryRole: string | null;
}

export interface JobCardDTO {
  id: string;
  title: string;
  company: string;
  companyType: string;
  location: string;
  workMode: string;
  level: string;
  category: string;
  tagline: string;
  minYears: number;
  maxYears: number;
  salaryLpaMin: number | null;
  salaryLpaMax: number | null;
  description: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  matchScore: number;
  matchReasons: string[];
}

export interface ScreeningQuestionDTO {
  id: string;
  question: string;
  type: "single_choice" | "multi_choice" | "text" | "numeric";
  options: string[];
  required: boolean;
}
