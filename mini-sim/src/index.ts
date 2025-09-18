import express, { Request, Response } from "express";
import path from "path";
import { runAgent } from "./agent.js";

const app = express();
app.use(express.json());

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const MODEL = process.env.MODEL || "llama3:8b";

// health check
app.get("/health", (_req: Request, res: Response) =>
  res.json({ ok: true, model: MODEL, ollama: OLLAMA_BASE_URL })
);

// run agent
app.post("/run", async (req: Request, res: Response) => {
  const prompt = String(req.body?.prompt ?? "").trim();
  if (!prompt) return res.status(400).json({ error: "Missing 'prompt'." });

  try {
    const out = await runAgent({
      baseUrl: OLLAMA_BASE_URL,
      model: MODEL,
      userInput: prompt
    });
    res.json(out);
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? String(e) });
  }
});

// serve static UI (public under the app workdir)
app.use("/", express.static(path.join(process.cwd(), "public")));

app.listen(PORT, () => {
  console.log(
    `[mini-sim] http://localhost:${PORT}  (model=${MODEL}, ollama=${OLLAMA_BASE_URL})`
  );
});
