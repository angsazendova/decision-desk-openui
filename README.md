# Decision Desk

Decision Desk turns a decision into an interactive workspace rather than a chat thread. Compare a shortlist, shift the weight of any criterion, then add a constraint to refine the same workspace.

**Burn The Chat — Application / Slow Burn.** Scores are estimates, not live prices or measured facts. Each workspace includes one thing to verify before deciding.

## Run it

Requires Node.js 22+.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5173. Configure one inference option first:

### OpenUI Gateway (default)

Create an inference key on the [Thesys Free plan](https://console.thesys.dev/keys/create?from=agent) and set `THESYS_API_KEY` in the server's `.env` or runtime secret store. Leave `LLM_BASE_URL` and `LLM_MODEL` unset. The route uses only `google/gemini-4-hydrogen-free` through the OpenAI-compatible Gateway. It does not use credit-funded/paid fallbacks, billable tools, or Autofix. If the free quota is unavailable, the workspace reports an error instead of switching models.

### Local, no account or key

Install or [build llama.cpp](https://github.com/ggml-org/llama.cpp/blob/master/docs/build.md) with the server target. Download the public [Qwen2.5-3B-Instruct Q4_K_M GGUF](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF). For example:

```sh
curl --fail --location -o qwen2.5-3b-instruct-q4_k_m.gguf \
  'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf'
llama-server --model qwen2.5-3b-instruct-q4_k_m.gguf --alias qwen-local \
  --host 127.0.0.1 --port 8080 --ctx-size 8192 --threads 4 --parallel 1
```

With llama.cpp running, set these in `.env` and restart the app:

```dotenv
LLM_BASE_URL=http://127.0.0.1:8080/v1
LLM_MODEL=qwen-local
```

Local mode is keyless and restricted to loopback. The local model writes OpenUI Lang directly using llama.cpp's grammar-constrained sampling; the grammar fixes the syntax, not what the model recommends. CPU generation can take a minute or more. The small model may miss nuances or make inaccurate trade-offs; check the suggestions before acting.

### Production and checks

```sh
npm test
npm run build
npm start
```

The production server serves the built static frontend and the same streaming API. Keep `THESYS_API_KEY` out of the client bundle and do not commit `.env`. The server binds to loopback by default. For public hosting, put it behind infrastructure with abuse controls so a public demo cannot exhaust the free quota.

For live Chrome verification, start the app and model, then run `npx playwright install chromium` and `npm run test:e2e`. Set `CHROME_EXECUTABLE` if using an existing Chrome binary. Set `CAPTURE_SCREENSHOTS=1` to save screenshots in `docs/`.

## How OpenUI does the work

- `src/library.tsx` defines custom `Desk` and `Verify` components and their Zod schemas with `defineComponent` / `createLibrary`.
- `POST /api/decision` feeds the model the workspace syntax, forwards text deltas from the provider, validates the finished OpenUI Lang, and returns the accepted program. `Renderer` renders the streamed program, progressively resolving criteria and options.
- The model binds the criteria sliders to the OpenUI Lang `$weights` variable. Each input uses OpenUI's `useStateField` to update the binding. The matrix, bar chart, and leading option recompute a weighted mean locally without an inference call.
- On refinement, the model emits changed statements. The server applies `mergeStatements` and validates the result before replacing the workspace. The old comparison stays interactive during the update, and the criterion mapping stays fixed so the current slider values remain meaningful.
