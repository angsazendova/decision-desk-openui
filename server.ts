import { existsSync } from "node:fs";
import { resolve } from "node:path";
import express from "express";
import { localGrammar } from "./src/local-grammar";
import { completeProgram } from "./src/program";
import { makeMessages } from "./src/prompt";
import { configureProvider } from "./src/provider";
import { readLines, requestSchema } from "./src/protocol";

const app = express();
const production = process.argv.includes("--production");
if (existsSync(".env")) process.loadEnvFile();
app.disable("x-powered-by");

app.post("/api/decision", express.json({ limit: "75kb" }), async (request, response) => {
  const input = requestSchema.safeParse(request.body);
  if (!input.success) {
    response.status(400).json({ error: "Enter a decision or a short refinement." });
    return;
  }

  let provider;
  try {
    provider = configureProvider(process.env);
  } catch (error) {
    response.status(503).json({ error: (error as Error).message });
    return;
  }

  const upstreamAbort = new AbortController();
  response.on("close", () => upstreamAbort.abort());
  const signal = AbortSignal.any([upstreamAbort.signal, AbortSignal.timeout(150_000)]);
  const send = (event: { delta: string } | { program: string } | { error: string }) =>
    response.write(JSON.stringify(event) + "\n");

  try {
    const upstream = await fetch(`${provider.baseURL}/chat/completions`, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(!provider.local && { Authorization: `Bearer ${provider.apiKey}` }),
      },
      body: JSON.stringify({
        model: provider.model,
        messages: makeMessages(input.data, provider.local),
        stream: true,
        temperature: 0.2,
        max_tokens: provider.local ? 1600 : 4096,
        ...(provider.local && { grammar: localGrammar(Boolean(input.data.previous)) }),
      }),
      signal,
    });

    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      const error = upstream.status === 429
        ? "The free model is at its limit. Try again later."
        : "The model is unavailable. Check your inference setup and try again.";
      response.status(upstream.status === 429 ? 429 : 502).json({ error });
      return;
    }

    response.set({
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    response.flushHeaders();

    let output = "";
    for await (const line of readLines(upstream.body)) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") break;
      const event = JSON.parse(data);
      if (event.error || event.choices?.[0]?.finish_reason === "length") throw new Error("Incomplete model response");
      const delta = event.choices?.[0]?.delta?.content;
      if (typeof delta !== "string" || !delta) continue;
      output += delta;
      if (output.length > 16_000) throw new Error("Workspace exceeds size limit");
      send({ delta });
    }
    send({ program: completeProgram(input.data.previous, output) });
  } catch {
    if (upstreamAbort.signal.aborted) return;
    const error = signal.aborted
      ? "The model took too long. Try a shorter decision."
      : "The model couldn’t finish the workspace. Try again or refine your request.";
    if (!response.headersSent) response.status(502).json({ error });
    else send({ error });
  } finally {
    if (!response.writableEnded && !response.destroyed) response.end();
  }
});

if (production) {
  app.use(express.static(resolve("dist")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
  app.use(vite.middlewares);
}

const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || "127.0.0.1";
app.listen(port, host, () => console.info(`Decision Desk listening at http://${host}:${port}`));
