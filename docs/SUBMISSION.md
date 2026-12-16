# Burn The Chat submission

| Field | Value |
| --- | --- |
| Project title | Decision Desk |
| One-line description | Turn a hard choice into an interactive decision workspace: compare options, drag weights to rerank them instantly, and refine the comparison without starting over. |
| Track | Application |
| Public repo URL | `https://github.com/<owner>/decision-desk-openui` |
| Demo URL | `<public YouTube or Loom demo URL>` |

Replace the URL placeholders before submitting. After saving the entry, copy the contest-generated project link from the Share step into your post. On LinkedIn, select the [OpenUI page](https://www.linkedin.com/showcase/openui-com/) from the mention picker so the tag is live.

## X

```text
Jakarta or Bali? Skip the chat wall. Decision Desk uses @openuidev to stream a live comparison. Drag a weight and the winner can flip instantly, no AI call. Add a constraint and the workspace updates in place. [project link]
```

## LinkedIn

```text
Jakarta or Bali for two weeks of remote work? I wanted a way to weigh the trade-offs, not another wall of chat.

I built Decision Desk for Burn The Chat with @OpenUI. Ask a question and it streams option cards, pros and cons, and a weighted comparison. Drag a slider to see the rankings change instantly without a model call. Add a constraint like needing a quiet place for morning calls, and the same workspace updates without losing your weights.

Watch the winner flip: [project link]
```

## Record the demo

With Decision Desk running, choose the command that matches your provider:

```sh
APP_URL=http://127.0.0.1:5173 node scripts/record-demo.mjs
APP_URL=http://127.0.0.1:5173 node scripts/record-demo.mjs --gateway
```

Requires system FFmpeg with `drawtext` and Playwright's recording binary (`npx playwright install ffmpeg`). Install Chromium with `npx playwright install chromium`, or set `CHROME_EXECUTABLE` to an existing Chrome binary. The script writes `docs/demo-local.mp4` by default or `docs/demo.mp4` with `--gateway`. Upload the MP4 to YouTube or Loom and use the public link above.
