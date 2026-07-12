import problemData from "@/data/problems.json";

export const languageOptions = [
  { id: "javascript", label: "JavaScript", monaco: "javascript" },
  { id: "python", label: "Python", monaco: "python" },
  { id: "cpp", label: "C++", monaco: "cpp" },
  { id: "go", label: "Go", monaco: "go" },
] as const;

export type Language = (typeof languageOptions)[number]["id"];

export type Problem = {
  id: string;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium";
  acceptance: string;
  content: string;
  tags: string[];
  hint: string;
  starters: Record<Language, string>;
};

export const problems = problemData as Problem[];
