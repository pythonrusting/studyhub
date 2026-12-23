export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ChapterProblem {
  id: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  prompt: string;
  hint: string;
  solution: string;
}

export interface AiGenerationResult {
  mode: "quiz" | "problems";
  source: "gemini" | "offline-fallback";
  items: QuizQuestion[] | ChapterProblem[];
}

function buildOfflineQuiz(
  subject: string,
  chapter: string,
  difficulty: string,
  focusNotes: string
): QuizQuestion[] {
  const topic = `${chapter} (${subject})`;
  const noteHint = focusNotes ? ` Focus note: ${focusNotes}.` : "";
  return [
    {
      id: "q1",
      question: `What is the primary goal when studying "${chapter}" in ${subject}?`,
      options: [
        `Understanding core definitions, relationships, and applying them to ${difficulty}-level problems`,
        "Memorizing page numbers without solving examples",
        "Skipping foundational rules and only reading summaries",
        "Avoiding worked examples until the final exam",
      ],
      correctIndex: 0,
      explanation: `Mastering ${topic} requires connecting foundational definitions to step-by-step problem solving.${noteHint}`,
    },
    {
      id: "q2",
      question: `When tackling a ${difficulty}-level question from "${chapter}", what should your first step be?`,
      options: [
        "Guess an answer immediately without checking given values",
        "Identify the given information, target variable, and applicable principle/theorem",
        "Rewrite the entire textbook chapter verbatim",
        "Ignore units, constraints, or boundary conditions",
      ],
      correctIndex: 1,
      explanation:
        "Listing given data, constraints, and the exact principle needed prevents 80% of common exam mistakes.",
    },
    {
      id: "q3",
      question: `Which study strategy is most effective for clearing "${chapter}" from your backlog?`,
      options: [
        "Passive re-reading of highlighted text for 3 hours straight",
        "Active recall: 25-minute focused study + solving 5–10 unseen problems without notes",
        "Copying a friend's notes without testing yourself",
        "Studying only the easiest definitions",
      ],
      correctIndex: 1,
      explanation:
        "Active recall combined with immediate problem practice builds durable understanding and reveals gaps fast.",
    },
    {
      id: "q4",
      question: `How can you verify that your solution to a "${chapter}" problem in ${subject} is valid?`,
      options: [
        "Check limiting/edge cases, units/dimensions, and substitute back into the original condition",
        "Assume it is correct if the number looks neat",
        "Only compare the final digit with a classmate",
        "Skip verification to save time",
      ],
      correctIndex: 0,
      explanation:
        "Sanity-checking edge cases, units, and back-substitution catches sign and algebra errors immediately.",
    },
    {
      id: "q5",
      question: `If you get stuck mid-way through a problem in "${chapter}", what is the best next move?`,
      options: [
        "Abandon the chapter permanently",
        "Break the problem into a simpler sub-case, draw a diagram, and review the core theorem",
        "Look at the final answer first and memorize it",
        "Change the problem statement to make it easier",
      ],
      correctIndex: 1,
      explanation:
        "Visualizing the problem and testing a simpler case bridges the gap between theory and application.",
    },
  ];
}

function buildOfflineProblems(
  subject: string,
  chapter: string,
  difficulty: string,
  focusNotes: string
): ChapterProblem[] {
  const noteText = focusNotes
    ? ` (Tailored to your note: "${focusNotes}")`
    : "";
  return [
    {
      id: "p1",
      title: `Core Concept Breakdown — ${chapter}`,
      difficulty: "easy",
      prompt: `Write a concise 3-part summary of "${chapter}" in ${subject}: (1) key definitions, (2) main formula/rule, and (3) one real-world or classroom example.${noteText}`,
      hint: "Keep each part under 3 sentences so it fits on a single sticky note.",
      solution:
        "1) State the exact definition with all conditions.\n2) Write the governing rule/formula and label every symbol.\n3) Walk through one concrete example showing inputs -> rule -> output.",
    },
    {
      id: "p2",
      title: `Standard Application — ${chapter}`,
      difficulty: difficulty === "hard" ? "medium" : "easy",
      prompt: `Construct and solve a standard ${subject} problem from "${chapter}" where two variables interact and one constraint must be satisfied.`,
      hint: "Start by listing Knowns, Unknowns, and the single equation or rule connecting them.",
      solution:
        "Step 1: Define variables clearly.\nStep 2: Apply the primary principle of the chapter.\nStep 3: Solve algebraically/logically before plugging in values.\nStep 4: Verify units and boundary conditions.",
    },
    {
      id: "p3",
      title: `Common Trap & Error Analysis`,
      difficulty: "medium",
      prompt: `Identify the #1 mistake students make in "${chapter}" (${subject}), show an example of that wrong approach, and write the corrected solution.`,
      hint: "Think about sign errors, forgotten edge cases, or misapplied assumptions.",
      solution:
        "State the false assumption explicitly, demonstrate why it leads to a contradiction or wrong unit, then re-solve using the valid condition.",
    },
    {
      id: "p4",
      title: `Exam-Style Synthesis Challenge`,
      difficulty: "hard",
      prompt: `Combine "${chapter}" with an earlier chapter in ${subject} to solve a multi-step problem requiring justification at each step.`,
      hint: "Split the problem into Stage A (earlier concept) and Stage B (current chapter).",
      solution:
        "Stage A produces an intermediate result. Feed that result cleanly into Stage B's theorem/method, and write a 1-sentence conclusion interpreting the final result.",
    },
  ];
}

export async function generateStudyContent(params: {
  subject: string;
  chapter: string;
  mode: "quiz" | "problems";
  difficulty: "easy" | "medium" | "hard";
  focusNotes?: string;
}): Promise<AiGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const focusNotes = (params.focusNotes || "").trim();

  if (!apiKey) {
    return {
      mode: params.mode,
      source: "offline-fallback",
      items:
        params.mode === "quiz"
          ? buildOfflineQuiz(
              params.subject,
              params.chapter,
              params.difficulty,
              focusNotes
            )
          : buildOfflineProblems(
              params.subject,
              params.chapter,
              params.difficulty,
              focusNotes
            ),
    };
  }

  const prompt =
    params.mode === "quiz"
      ? `You are a helpful tutor. Generate exactly 5 multiple-choice quiz questions for a student studying Subject: "${params.subject}", Chapter: "${params.chapter}", Difficulty: "${params.difficulty}". ${
          focusNotes ? `Additional student focus notes: "${focusNotes}".` : ""
        }
Return ONLY valid JSON matching this schema:
{
  "items": [
    {
      "id": "q1",
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correctIndex": 0,
      "explanation": "..."
    }
  ]
}`
      : `You are a helpful tutor. Generate exactly 4 chapter-related practice problems with hints and step-by-step solutions for a student studying Subject: "${params.subject}", Chapter: "${params.chapter}", Difficulty: "${params.difficulty}". ${
          focusNotes ? `Additional student focus notes: "${focusNotes}".` : ""
        }
Return ONLY valid JSON matching this schema:
{
  "items": [
    {
      "id": "p1",
      "title": "...",
      "difficulty": "easy" | "medium" | "hard",
      "prompt": "...",
      "hint": "...",
      "solution": "..."
    }
  ]
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error("Empty Gemini response");

    const parsed = JSON.parse(rawText) as {
      items?: QuizQuestion[] | ChapterProblem[];
    };
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      throw new Error("Invalid Gemini JSON items");
    }

    return {
      mode: params.mode,
      source: "gemini",
      items: parsed.items,
    };
  } catch (err) {
    console.warn("Gemini fallback triggered:", err);
    return {
      mode: params.mode,
      source: "offline-fallback",
      items:
        params.mode === "quiz"
          ? buildOfflineQuiz(
              params.subject,
              params.chapter,
              params.difficulty,
              focusNotes
            )
          : buildOfflineProblems(
              params.subject,
              params.chapter,
              params.difficulty,
              focusNotes
            ),
    };
  }
}
