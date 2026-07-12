"use client";

import Editor from "@monaco-editor/react";
import { BookOpen, Check, ChevronLeft, ChevronRight, Code2, Eye, EyeOff, FileCode2, Lightbulb, List, Moon, NotebookPen, RotateCcw, Search, Sun, WandSparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { languageOptions, type Language, problems } from "@/lib/problems";

const storageKey = (slug: string, language: Language) => `codestudy:attempt:${slug}:${language}`;
const noteStorageKey = (slug: string) => `codestudy:notes:${slug}`;

function buildOutline(starter: string, language: Language, hint: string, tags: string[]) {
  const prefix = language === "python" ? "#" : "//";
  const inputPatterns: Record<Language, RegExp> = {
    javascript: /function(?:\s+\w+)?\s*\(\s*(\w+)/,
    python: /def\s+\w+\(\s*(?:self,\s*)?(\w+)/,
    cpp: /\(\s*(?:vector<[^>]+>|string|int|long long)\s*&?\s*(\w+)/,
    go: /func\s+\w+\(\s*(\w+)/,
  };
  const input = starter.match(inputPatterns[language])?.[1] ?? "input";
  const has = (tag: string) => tags.includes(tag);
  let lines: string[];

  if (has("Two Pointers") || has("Sliding Window")) {
    lines = language === "python"
      ? [`left = 0`, `for right, value in enumerate(${input}):`, `    # Shrink from the left until the window is valid.`, `    while left < right and False:`, `        left += 1`, `    # Update the answer from ${input}[left:right + 1].`]
      : language === "cpp"
        ? [`int left = 0;`, `for (int right = 0; right < static_cast<int>(${input}.size()); ++right) {`, `    // Shrink from the left until the window is valid.`, `    while (left < right && false) ++left;`, `    // Update the answer using the current window.`, `}`]
        : language === "go"
          ? [`left := 0`, `for right, value := range ${input} {`, `    _ = value`, `    // Shrink from the left until the window is valid.`, `    for left < right && false { left++ }`, `    // Update the answer using the current window.`, `}`]
          : [`let left = 0;`, `for (let right = 0; right < ${input}.length; right++) {`, `  // Shrink from the left until the window is valid.`, `  while (left < right && false) left++;`, `  // Update the answer using the current window.`, `}`];
  } else if (has("Hash Table") || has("Prefix Sum")) {
    lines = language === "python"
      ? [`seen = {}`, `for index, value in enumerate(${input}):`, `    needed = None  # Derive the value/state needed for a match.`, `    if needed in seen:`, `        pass  # Use the matching index or accumulated state.`, `    seen[value] = index`]
      : language === "cpp"
        ? [`unordered_map<int, int> seen;`, `for (int index = 0; index < static_cast<int>(${input}.size()); ++index) {`, `    auto value = ${input}[index];`, `    // Derive and look up the complementary value/state.`, `    seen[value] = index;`, `}`]
        : language === "go"
          ? [`seen := make(map[int]int)`, `for index, value := range ${input} {`, `    // Derive and look up the complementary value/state.`, `    seen[value] = index`, `}`]
          : [`const seen = new Map();`, `for (let index = 0; index < ${input}.length; index++) {`, `  const value = ${input}[index];`, `  // Derive and look up the complementary value/state.`, `  seen.set(value, index);`, `}`];
  } else if (has("Depth-First Search") || has("Breadth-First Search") || has("Graph") || has("Tree")) {
    lines = language === "python"
      ? [`visited = set()`, `work = [${input}]`, `while work:`, `    node = work.pop()`, `    if node in visited:`, `        continue`, `    visited.add(node)`, `    # Add each valid, unvisited neighbor or child to work.`]
      : language === "cpp"
        ? [`unordered_set<int> visited;`, `vector<int> work = {${input}};`, `while (!work.empty()) {`, `    auto node = work.back();`, `    work.pop_back();`, `    // Skip visited nodes, process this node, then add neighbors.`, `}`]
        : language === "go"
          ? [`visited := make(map[int]bool)`, `work := []int{${input}}`, `for len(work) > 0 {`, `    node := work[len(work)-1]`, `    work = work[:len(work)-1]`, `    _ = node`, `    // Skip visited nodes, process this node, then add neighbors.`, `}`]
          : [`const visited = new Set();`, `const work = [${input}];`, `while (work.length) {`, `  const node = work.pop();`, `  if (visited.has(node)) continue;`, `  visited.add(node);`, `  // Process this node and add each valid neighbor or child.`, `}`];
  } else {
    lines = language === "python"
      ? [`answer = 0`, `for value in ${input}:`, `    # Update the running state and best answer.`, `    pass`]
      : language === "cpp"
        ? [`int answer = 0;`, `for (const auto& value : ${input}) {`, `    // Update the running state and best answer.`, `}`]
        : language === "go"
          ? [`answer := 0`, `for _, value := range ${input} {`, `    _ = value`, `    // Update the running state and best answer.`, `}`, `_ = answer`]
          : [`let answer = 0;`, `for (const value of ${input}) {`, `  // Update the running state and best answer.`, `}`];
  }

  const header = `${prefix} ${tags.slice(0, 3).join(" + ")} outline\n${prefix} ${hint}`;
  const indent = language === "python" ? "        " : language === "javascript" ? "  " : "        ";
  const body = lines.map((line) => `${indent}${line}`).join("\n");
  let scaffold = starter.trimEnd();
  if (language === "python") scaffold = `${scaffold}\n${body}`;
  else if (language === "javascript") scaffold = scaffold.replace(/\n};$/, `\n${body}\n};`);
  else if (language === "cpp") scaffold = scaffold.replace(/\n    }\n};$/, `\n${body}\n    }\n};`);
  else scaffold = scaffold.replace(/\n}$/, `\n${body}\n}`);
  return `${header}\n\n${scaffold}`;
}

export default function StudyWorkspace() {
  const [problemIndex, setProblemIndex] = useState(0);
  const [language, setLanguage] = useState<Language>("javascript");
  const [code, setCode] = useState(problems[0].starters.javascript);
  const [showHint, setShowHint] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [dark, setDark] = useState(true);
  const [saved, setSaved] = useState(false);
  const [showProblemList, setShowProblemList] = useState(false);
  const [query, setQuery] = useState("");
  const [rightTab, setRightTab] = useState<"code" | "outline" | "notes">("code");
  const [notes, setNotes] = useState("");
  const editorRef = useRef<{ getAction: (id: string) => { run: () => Promise<void> } | null } | null>(null);
  const problem = problems[problemIndex];
  const languageOption = languageOptions.find((option) => option.id === language)!;
  const outline = buildOutline(problem.starters[language], language, problem.hint, problem.tags);
  const visibleProblems = problems.filter((item) => `${item.id} ${item.title} ${item.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    const storedTheme = localStorage.getItem("codestudy:theme");
    const storedLanguage = localStorage.getItem("codestudy:language") as Language | null;
    const useDark = storedTheme ? storedTheme === "dark" : true;
    setDark(useDark);
    document.documentElement.dataset.theme = useDark ? "dark" : "light";
    if (languageOptions.some((option) => option.id === storedLanguage)) setLanguage(storedLanguage!);
    localStorage.setItem("codestudy:catalog", JSON.stringify(problems.map(({ id, slug, title, difficulty, tags }) => ({ id, slug, title, difficulty, tags }))));
  }, []);

  useEffect(() => {
    setCode(localStorage.getItem(storageKey(problem.slug, language)) ?? problem.starters[language]);
    setShowHint(false);
    setShowTags(false);
  }, [problem, language]);

  useEffect(() => {
    setNotes(localStorage.getItem(noteStorageKey(problem.slug)) ?? "");
  }, [problem.slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(storageKey(problem.slug, language), code);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1200);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [code, language, problem.slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(noteStorageKey(problem.slug), notes);
      if (rightTab === "notes") {
        setSaved(true);
        window.setTimeout(() => setSaved(false), 1200);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [notes, problem.slug, rightTab]);

  function changeLanguage(next: Language) {
    localStorage.setItem("codestudy:language", next);
    setLanguage(next);
  }

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    localStorage.setItem("codestudy:theme", next ? "dark" : "light");
    document.documentElement.dataset.theme = next ? "dark" : "light";
  }

  function moveProblem(direction: number) {
    setProblemIndex((current) => (current + direction + problems.length) % problems.length);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark"><Code2 size={18} /></span><span>code<span>study</span></span></div>
        <nav className="problem-nav" aria-label="Problem navigation">
          <button onClick={() => moveProblem(-1)} aria-label="Previous problem"><ChevronLeft size={18} /></button>
          <button className="problem-list" onClick={() => setShowProblemList(true)}><List size={16} /> Problem List <span className="problem-count">{problemIndex + 1}/{problems.length}</span></button>
          <button onClick={() => moveProblem(1)} aria-label="Next problem"><ChevronRight size={18} /></button>
        </nav>
        <div className="top-actions">
          <span className={`save-state ${saved ? "visible" : ""}`}><Check size={14} /> Saved locally</span>
          <button onClick={toggleTheme} aria-label="Toggle color theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </div>
      </header>

      <section className="workspace">
        <article className="panel problem-panel">
          <div className="panel-tabs"><button className="active"><BookOpen size={16} /> Description</button></div>
          <div className="problem-content">
            <div className="problem-heading">
              <div><span className="eyebrow">Problem {problem.id}</span><h1>{problem.id}. {problem.title}</h1></div>
              <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
            </div>

            <div className="problem-tools">
              <button className={showHint ? "selected" : ""} onClick={() => setShowHint(!showHint)}><Lightbulb size={16} /> {showHint ? "Hide hint" : "Technique hint"}</button>
              <button className={showTags ? "selected" : ""} onClick={() => setShowTags(!showTags)}>{showTags ? <EyeOff size={16} /> : <Eye size={16} />} {showTags ? "Hide tags" : "Reveal tags"}</button>
            </div>

            {showHint && <aside className="hint"><div><Lightbulb size={18} /></div><p><strong>Optimal approach</strong>{problem.hint}</p></aside>}
            {showTags && <div className="tags">{problem.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}

            <div className="description official-content" dangerouslySetInnerHTML={{ __html: problem.content }} />
          </div>
        </article>

        <section className="panel editor-panel">
          <div className="editor-header">
            <div className="editor-tabs">
              <button className={rightTab === "code" ? "active" : ""} onClick={() => setRightTab("code")}><Code2 size={16} /> Code</button>
              <button className={rightTab === "outline" ? "active" : ""} onClick={() => setRightTab("outline")}><FileCode2 size={16} /> Outline</button>
              <button className={rightTab === "notes" ? "active" : ""} onClick={() => setRightTab("notes")}><NotebookPen size={16} /> Notes</button>
            </div>
            {rightTab !== "notes" && <div className="editor-actions">
              <select value={language} onChange={(event) => changeLanguage(event.target.value as Language)} aria-label="Programming language">
                {languageOptions.map((option) => <option value={option.id} key={option.id}>{option.label}</option>)}
              </select>
              {rightTab === "code" && <><button onClick={() => editorRef.current?.getAction("editor.action.formatDocument")?.run()} title="Format code"><WandSparkles size={15} /> Format</button>
              <button onClick={() => setCode(problem.starters[language])} title="Reset to starter code"><RotateCcw size={15} /> Reset</button></>}
            </div>}
          </div>
          {rightTab === "code" && <div className="editor-wrap">
            <Editor
              height="100%"
              language={languageOption.monaco}
              theme={dark ? "vs-dark" : "light"}
              value={code}
              onChange={(value) => setCode(value ?? "")}
              onMount={(editor) => { editorRef.current = editor; }}
              options={{ minimap: { enabled: false }, fontFamily: "var(--font-mono)", fontSize: 14, lineHeight: 24, padding: { top: 20 }, scrollBeyondLastLine: false, tabSize: 2, wordWrap: "on", automaticLayout: true }}
            />
          </div>}
          {rightTab === "outline" && <div className="editor-wrap outline-editor">
            <Editor
              height="100%"
              language={languageOption.monaco}
              theme={dark ? "vs-dark" : "light"}
              value={outline}
              options={{ readOnly: true, domReadOnly: true, minimap: { enabled: false }, fontFamily: "var(--font-mono)", fontSize: 14, lineHeight: 24, padding: { top: 20 }, scrollBeyondLastLine: false, wordWrap: "on", automaticLayout: true }}
            />
          </div>}
          {rightTab === "notes" && <div className="notes-wrap">
            <div className="notes-heading"><span className="eyebrow">Study notes</span><h2>{problem.id}. {problem.title}</h2><p>Record observations, edge cases, and what you want to remember next time.</p></div>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Start writing notes for this problem..." aria-label={`Notes for ${problem.title}`} />
          </div>}
          <footer className="editor-footer"><span><span className="status-dot" /> {rightTab === "notes" ? "Notes saved automatically" : rightTab === "outline" ? "Read-only optimal approach" : "Your work is saved automatically"}</span><span>{rightTab === "notes" ? `${notes.length} characters` : rightTab === "outline" ? `${languageOption.label} outline` : `Ln ${code.split("\n").length} · ${languageOption.label}`}</span></footer>
        </section>
      </section>

      {showProblemList && <div className="modal-backdrop" onMouseDown={() => setShowProblemList(false)}>
        <section className="problem-modal" role="dialog" aria-modal="true" aria-label="Problem list" onMouseDown={(event) => event.stopPropagation()}>
          <header><div><span className="eyebrow">Local library</span><h2>{problems.length} Problems</h2></div><button onClick={() => setShowProblemList(false)} aria-label="Close problem list"><X size={19} /></button></header>
          <label className="search-box"><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search number, title, or tag" /></label>
          <div className="problem-table">
            {visibleProblems.map((item) => <button key={item.slug} className={item.slug === problem.slug ? "current" : ""} onClick={() => { setProblemIndex(problems.indexOf(item)); setShowProblemList(false); }}>
              <span className="table-id">{item.id}</span><span className="table-problem"><span className="table-title">{item.title}</span><span className="table-tags">{item.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</span></span><span className={`difficulty ${item.difficulty.toLowerCase()}`}>{item.difficulty}</span>
            </button>)}
          </div>
        </section>
      </div>}
    </main>
  );
}
