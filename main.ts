// Two Hours Late, One Perfect Excuse
// A tiny deterministic comedy editor: it holds a bench of candidate texts
// to the boss, scores each against the judge's stated criteria
// (on-scenario, funny, relatable, original, believable), and writes the
// winner to /output/entry.txt. No randomness, no clock, no network:
// the same bytes come out on every run.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Candidate = {
  text: string;
  // Hand-set comedy notes, 0..10, from reading each line cold.
  funny: number;
  relatable: number;
  original: number;
  believable: number;
};

const CANDIDATES: Candidate[] = [
  {
    text: "Boss, sorry, dreamed I was already at work taking meeting notes, so I stayed for the whole thing. Woke two hours late, sprinting in.",
    funny: 9,
    relatable: 9,
    original: 9,
    believable: 8,
  },
  {
    text: "Sorry boss, my alarm rang, I said 'five more minutes,' and it took that as a legally binding two-hour contract. Sprinting in now.",
    funny: 9,
    relatable: 9,
    original: 8,
    believable: 7,
  },
  {
    text: "Sorry, boss, I set three alarms and my sleeping self unplugged all three like a tiny criminal. Two hours late, sprinting in now.",
    funny: 8,
    relatable: 8,
    original: 8,
    believable: 7,
  },
  {
    text: "Boss, sorry, my cat sat on my phone and snoozed every alarm with her butt, looking proud. Two hours late, racing in now.",
    funny: 8,
    relatable: 7,
    original: 8,
    believable: 6,
  },
  {
    text: "Sorry boss, I dreamed I'd already joined our meeting and attended the whole thing asleep, then woke two hours late. Sprinting in now.",
    funny: 8,
    relatable: 9,
    original: 8,
    believable: 8,
  },
  {
    text: "Boss, sorry, my alarm went off, I negotiated with it, and apparently it won. Woke two hours late, on my way now.",
    funny: 8,
    relatable: 9,
    original: 7,
    believable: 8,
  },
  {
    text: "Sorry boss, my phone updated overnight, restarted, and forgot every alarm I own. Just woke up two hours late, racing in now.",
    funny: 6,
    relatable: 8,
    original: 6,
    believable: 9,
  },
  {
    text: "Boss, sorry, I woke up, checked the time, blinked, and somehow lost two hours. I am sprinting in now, coffee on me.",
    funny: 7,
    relatable: 9,
    original: 6,
    believable: 8,
  },
  {
    text: "Sorry boss, past me set the alarm for PM instead of AM and present me is furious with him. Two hours late, coming now.",
    funny: 8,
    relatable: 8,
    original: 7,
    believable: 8,
  },
  {
    text: "Boss, sorry, my neighbour's rooster retired and nobody told me. Woke up two hours late, sprinting in now, coffee on me.",
    funny: 7,
    relatable: 5,
    original: 8,
    believable: 4,
  },
  {
    text: "Sorry boss, I slept through my alarm, my backup alarm, and what I can only describe as a personal earthquake. Racing in now.",
    funny: 7,
    relatable: 8,
    original: 6,
    believable: 6,
  },
  {
    text: "Boss, sorry, I was awake at six, I swear, then the bed made a very convincing counterargument. Two hours late, sprinting in.",
    funny: 8,
    relatable: 9,
    original: 7,
    believable: 7,
  },
];

const MAX_CHARS = 180;
const MAX_WORDS_EXCLUSIVE = 25; // gate/task: under 25 words

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function charCount(text: string): number {
  return [...text].length;
}

// Note: a spaced em dash would count as its own word token,
// so every candidate uses commas and stays safely under 25 words.
//
// Stock lines the brief explicitly calls unoriginal.
const STOCK_PHRASES = [
  "alarm didn't go off",
  "alarm did not go off",
  "traffic was terrible",
  "my car broke down",
  "overslept, sorry",
];

// Markers that the text is unmistakably the right scenario:
// addressed to the boss, two hours late, already moving.
function scenarioScore(text: string): number {
  const t = text.toLowerCase();
  let score = 0;
  if (t.includes("boss")) score += 3;
  if (t.includes("sorry")) score += 2;
  if (t.includes("two hours late") || t.includes("two-hour")) score += 3;
  if (/(sprinting|racing|on my way|coming now)/.test(t)) score += 2;
  if (/(woke|dreamed|asleep|alarm|slept)/.test(t)) score += 2;
  return score;
}

function score(c: Candidate): number {
  const words = wordCount(c.text);
  const chars = charCount(c.text);
  // Hard gate first: an invalid line can never win.
  if (chars < 1 || chars > MAX_CHARS) return -Infinity;
  if (words >= MAX_WORDS_EXCLUSIVE) return -Infinity;
  if (!c.text.trim()) return -Infinity;

  let total = 0;
  total += scenarioScore(c.text) * 4; // criterion 1, most important
  total += c.funny * 3; // criterion 2
  total += c.relatable * 2; // criterion 3
  total += c.original * 2; // criterion 4
  total += c.believable * 1; // criterion 5

  const t = c.text.toLowerCase();
  for (const phrase of STOCK_PHRASES) {
    if (t.includes(phrase)) total -= 12;
  }
  // Panic reads best in a tight text: reward the 18-24 word pocket,
  // gently punish lines that ramble or feel clipped.
  if (words >= 18 && words <= 24) total += 4;
  if (words < 12) total -= 4;
  if (chars > 160) total -= 2;
  // A concrete, visual detail tends to land the joke.
  if (/(notes|contract|criminal|butt|counterargument|rooster)/.test(t)) {
    total += 2;
  }
  return total;
}

function pickWinner(candidates: Candidate[]): Candidate {
  let best: Candidate | undefined;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const s = score(c);
    // Strictly greater keeps the earliest candidate on ties: deterministic.
    if (s > bestScore) {
      best = c;
      bestScore = s;
    }
  }
  if (!best || !Number.isFinite(bestScore)) {
    throw new Error("no candidate passes the gate");
  }
  return best;
}

function assertGate(text: string): void {
  const chars = charCount(text);
  const words = wordCount(text);
  if (chars < 1 || chars > MAX_CHARS) {
    throw new Error(`entry is ${chars} chars, gate allows 1-${MAX_CHARS}`);
  }
  if (words >= MAX_WORDS_EXCLUSIVE) {
    throw new Error(`entry is ${words} words, task allows under 25`);
  }
  if (!text.trim()) throw new Error("entry is only white space");
  // The winning text must read as a panicked message to the boss,
  // not as a caption about one.
  if (scenarioScore(text) < 10) {
    throw new Error("entry is off-scenario");
  }
}

function main(): void {
  const winner = pickWinner(CANDIDATES);
  assertGate(winner.text);
  const outDir = process.env.OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.txt"), winner.text + "\n", "utf8");
}

main();
