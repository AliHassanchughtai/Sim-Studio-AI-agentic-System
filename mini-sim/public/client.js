/* global mermaid */
const form = document.getElementById("f");
const q = document.getElementById("q");
const answerEl = document.getElementById("answer");
const eventsEl = document.getElementById("events");
const graphEl = document.getElementById("graph");

mermaid.initialize({ startOnLoad: false });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const prompt = q.value.trim();
  if (!prompt) return;

  // Reset UI
  answerEl.textContent = "…";
  eventsEl.innerHTML = "";
  graphEl.innerHTML = "";

  const res = await fetch("/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  const data = await res.json();
  if (data.error) {
    answerEl.textContent = `Error: ${data.error}`;
    return;
  }

  // Text answer
  answerEl.textContent = data.answer || "—";

  // Text trace
  (data.events || []).forEach((ev) => {
    const li = document.createElement("li");
    const head =
      ev.type === "tool"
        ? `tool:${ev.name ?? "unknown"}`
        : ev.type === "tool_result"
        ? `tool_result:${ev.name ?? "unknown"}`
        : ev.role || ev.type || "event";
    const txt =
      (ev.text ?? ev.content ?? ev.result ?? "")
        .toString()
        .replace(/\s+/g, " ")
        .slice(0, 180) + (ev.text && ev.text.length > 180 ? "…" : "");
    li.textContent = `${head} → ${txt}`;
    eventsEl.appendChild(li);
  });

  // Graph trace (Mermaid)
  renderGraph(prompt, data.events || []);
});

function renderGraph(userPrompt, events) {
  // Build nodes in order. Start with user and model.
  const lines = [];
  lines.push("flowchart TD");
  lines.push('  U([User]):::u');
  lines.push('  M([LLM]):::m');

  // First edge: User -> LLM with prompt
  lines.push(`  U -->|"${escapeLabel(userPrompt)}"| M`);

  let prev = "M";
  let step = 1;

  for (const ev of events) {
    const id = `S${step++}`;
    if (ev.type === "tool" || ev.type === "tool_call") {
      const name = ev.name || "tool";
      const label =
        `${name}\\n` +
        (ev.args ? pretty(ev.args).slice(0, 60) : (ev.text ?? ev.content ?? ""))
          .toString()
          .replace(/\n/g, " ")
          .slice(0, 60);
      lines.push(`  ${id}([🛠 ${escapeLabel(label)}]):::t`);
      lines.push(`  ${prev} --> ${id}`);
      prev = id;
    } else if (ev.type === "tool_result") {
      const label = (ev.result ?? ev.text ?? ev.content ?? "")
        .toString()
        .replace(/\n/g, " ")
        .slice(0, 60);
      lines.push(`  ${id}[[📦 ${escapeLabel(label)}]]:::r`);
      lines.push(`  ${prev} --> ${id}`);
      // After a result, go back to LLM for the next reasoning step
      lines.push(`  ${id} --> M`);
      prev = "M";
    } else {
      // assistant/user/system messages
      const role = (ev.role || ev.type || "msg").toUpperCase();
      const label = (ev.text ?? ev.content ?? "")
        .toString()
        .replace(/\n/g, " ")
        .slice(0, 60);
      lines.push(`  ${id}([${escapeLabel(role)}]):::a`);
      lines.push(`  ${prev} --> ${id}`);
      prev = id;
    }
  }

  // Final node: Answer
  lines.push('  OUT([Answer]):::out');
  lines.push(`  ${prev} --> OUT`);

  // Style classes
  lines.push("classDef u fill:#eef,stroke:#99f,stroke-width:1px;");
  lines.push("classDef m fill:#efe,stroke:#6c6,stroke-width:1px;");
  lines.push("classDef t fill:#ffe,stroke:#cc6,stroke-width:1px;");
  lines.push("classDef r fill:#fef,stroke:#c6c,stroke-width:1px;");
  lines.push("classDef a fill:#eee,stroke:#bbb,stroke-width:1px;");
  lines.push("classDef out fill:#e8faff,stroke:#5ab4ff,stroke-width:1px;");

  const def = lines.join("\n");

  // Render to SVG
  mermaid
    .render("graphSvg", def)
    .then(({ svg }) => {
      graphEl.innerHTML = svg;
    })
    .catch((err) => {
      graphEl.textContent = "Graph render error: " + err?.message;
      console.error(def);
      console.error(err);
    });
}

function escapeLabel(s) {
  return String(s).replace(/["<>|]/g, (m) => ({ '"': '\\"', "<": "\\<", ">": "\\>", "|": "\\|" }[m]));
}
function pretty(v) {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}
