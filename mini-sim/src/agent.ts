import { calculator, now } from "./tools.js";

type Msg = { role: "system" | "user" | "assistant"; content: string };

export async function runAgent(opts: {
  baseUrl: string;
  model: string;
  userInput: string;
}) {
  const { baseUrl, model, userInput } = opts;

  // System prompt: teach the model simple JSON tool calls.
  const system =
    `You are a minimal agent. You can optionally call one tool at a time.\n` +
    `If a tool is useful, reply ONLY with a single JSON object:\n` +
    `{"tool":"calculator","args":{"expression":"(2+3)*7"}}\n` +
    `or {"tool":"now","args":{}}.\n` +
    `Otherwise reply with the final answer in plain text.`;

  const messages: Msg[] = [
    { role: "system", content: system },
    { role: "user", content: userInput }
  ];

  const trace: Array<{ type: string; data: any }> = [];

  for (let step = 0; step < 3; step++) {
    const ai = await chat(baseUrl, model, messages);
    trace.push({ type: "assistant", data: ai });

    // Try to detect a tool call in assistant text
    const toolCall = extractJson(ai);
    if (!toolCall) {
      return { text: ai, trace };
    }

    const toolName = String(toolCall.tool || "").toLowerCase();
    const args = toolCall.args || {};

    let toolResult: any;

    if (toolName === "calculator") {
      toolResult = calculator(String(args.expression ?? ""));
    } else if (toolName === "now") {
      toolResult = now();
    } else {
      // Unknown tool – return raw
      return { text: ai, trace };
    }

    trace.push({ type: "tool", data: { tool: toolName, args, result: toolResult } });

    // Feed tool result back to the model and ask for a final answer.
    messages.push({
      role: "assistant",
      content: JSON.stringify(toolCall)
    });
    messages.push({
      role: "user",
      content: `Tool "${toolName}" returned: ${JSON.stringify(toolResult)}\nPlease give the final answer.`
    });
  }

  return { text: "Tool loop finished without a final answer.", trace };
}

async function chat(baseUrl: string, model: string, messages: Msg[]): Promise<string> {
  const r = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages
    })
  });

  if (!r.ok) {
    const t = await r.text().catch(() => "");
    throw new Error(`Ollama chat failed: ${r.status} ${r.statusText} ${t}`);
  }

  const data = await r.json();
  // Ollama returns { message: { content } } or { message: { role, content } }
  const content: string =
    data?.message?.content ??
    (Array.isArray(data?.messages) ? data.messages.at(-1)?.content : "") ??
    "";
  return String(content);
}

function extractJson(text: string): any | null {
  // Try to find the first JSON object in the text (best-effort).
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
