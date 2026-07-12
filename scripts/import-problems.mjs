import { mkdir, readFile, writeFile } from "node:fs/promises";

const API = "https://alfa-leetcode-api.onrender.com";
const languages = { javascript: "javascript", python: "python3", cpp: "cpp", go: "golang" };

async function getJson(url, retries = 3) {
  const response = await fetch(url);
  if (response.ok) return response.json();
  if (retries === 0) throw new Error(`${response.status} ${url}`);
  await new Promise((resolve) => setTimeout(resolve, 2 ** (5 - Math.min(retries, 5)) * 5000));
  return getJson(url, retries - 1);
}

async function getProblem(slug) {
  const path = `data/import-cache/${slug}.json`;
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    const response = await fetch("https://leetcode.com/graphql/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: "query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { questionFrontendId title titleSlug content difficulty isPaidOnly topicTags { name slug } codeSnippets { lang langSlug code } stats } }",
        variables: { titleSlug: slug },
      }),
    });
    if (!response.ok) throw new Error(`${response.status} while importing ${slug}`);
    const payload = await response.json();
    const result = { question: payload.data.question };
    await writeFile(path, JSON.stringify(result));
    await new Promise((resolve) => setTimeout(resolve, 450));
    return result;
  }
}

function techniqueHint(tags) {
  const names = new Set(tags.map((tag) => tag.name));
  const techniques = [
    ["Sliding Window", "Use a sliding window: maintain a valid contiguous range and move its left edge only when the constraint is broken."],
    ["Two Pointers", "Use two pointers to avoid checking every pair; move the pointer whose value or condition limits the current result."],
    ["Binary Search", "Use binary search over the sorted search space (or over the answer) and discard half the possibilities at each step."],
    ["Dynamic Programming", "Use dynamic programming: define each state from the smallest subproblem needed, then build toward the requested result."],
    ["Backtracking", "Use backtracking to build one candidate at a time, pruning a branch as soon as it can no longer produce a valid answer."],
    ["Breadth-First Search", "Use breadth-first search to explore states level by level, which finds the shortest unweighted path or minimum number of steps."],
    ["Depth-First Search", "Use depth-first search to fully explore each component or decision branch while tracking visited state."],
    ["Topological Sort", "Model dependencies as a directed graph and use topological sorting based on indegrees to process prerequisites first."],
    ["Union Find", "Use a disjoint-set union structure to merge connected items and query whether they belong to the same component."],
    ["Monotonic Stack", "Use a monotonic stack so each element is pushed and popped at most once while finding the next relevant boundary."],
    ["Heap (Priority Queue)", "Use a heap to repeatedly access the smallest or largest active candidate without sorting the entire collection."],
    ["Trie", "Use a trie to share prefixes and make each word or prefix lookup proportional to its length."],
    ["Prefix Sum", "Build prefix sums so each range total or balance can be derived in constant time after linear preprocessing."],
    ["Greedy", "Use a greedy choice that preserves the best possible future outcome, updating the answer in one pass."],
    ["Hash Table", "Use a hash map or set to turn repeated membership and lookup operations into average O(1) work."],
    ["Stack", "Use a stack to preserve unresolved items in order and resolve them when their matching boundary appears."],
    ["Tree", "Traverse the tree once while returning exactly the information each parent needs from its children."],
    ["Graph", "Represent the relationships as a graph and traverse each node and edge once while recording visited state."],
    ["Linked List", "Use pointer manipulation, often with a sentinel node or fast/slow pointers, to avoid extra array storage."],
    ["Sorting", "Sort first to expose useful ordering, then scan once to group values or make local decisions."],
    ["Array", "Use a single linear scan while maintaining only the state needed to update the answer."],
    ["String", "Scan the string once while maintaining compact character or prefix state instead of generating every substring."],
  ];
  return techniques.find(([tag]) => names.has(tag))?.[1] ?? "Look for a linear-time traversal that stores only the state needed to avoid repeating work.";
}

async function mapConcurrent(items, limit, mapper) {
  const output = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      output[index] = await mapper(items[index], index);
      process.stdout.write(`\rImported ${output.filter(Boolean).length}/${items.length}`);
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return output;
}

await mkdir("data/import-cache", { recursive: true });
const pages = await Promise.all([
  getJson(`${API}/problems?difficulty=EASY&limit=100&skip=0`),
  getJson(`${API}/problems?difficulty=EASY&limit=100&skip=100`),
  getJson(`${API}/problems?difficulty=MEDIUM&limit=100&skip=0`),
  getJson(`${API}/problems?difficulty=MEDIUM&limit=100&skip=100`),
]);

const selected = pages.flatMap((page) => page.problemsetQuestionList)
  .filter((problem) => !problem.isPaidOnly)
  .sort((a, b) => Number(a.questionFrontendId) - Number(b.questionFrontendId))
  .slice(0, 240);

const imported = await mapConcurrent(selected, 2, async (summary) => {
  const { question } = await getProblem(summary.titleSlug);
  const snippets = Object.fromEntries(
    Object.entries(languages).map(([key, slug]) => [key, question.codeSnippets.find((item) => item.langSlug === slug)?.code ?? "// Starter code unavailable"]),
  );
  return {
    id: question.questionFrontendId,
    slug: question.titleSlug,
    title: question.title,
    difficulty: question.difficulty,
    acceptance: `${summary.acRate.toFixed(1)}%`,
    content: question.content,
    tags: question.topicTags.map((tag) => tag.name),
    hint: techniqueHint(question.topicTags),
    starters: snippets,
  };
});
const problems = imported.filter((problem) => Object.values(problem.starters).every((starter) => starter !== "// Starter code unavailable"));

await mkdir("data", { recursive: true });
await writeFile("data/problems.json", JSON.stringify(problems));
console.log(`\nWrote ${problems.length} verified problems to data/problems.json`);
