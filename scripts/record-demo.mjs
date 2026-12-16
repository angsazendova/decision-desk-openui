import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const docs = fileURLToPath(new URL("../docs/", import.meta.url));
const output = join(docs, process.argv.includes("--gateway") ? "demo.mp4" : "demo-local.mp4");
const viewport = { width: 1280, height: 720 };
const mobileWidth = 390;
const modelTimeout = 155_000;
const hold = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function aim(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await locator.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 15 });
}

async function scrollTo(locator, block = "start") {
  await locator.evaluate((element, alignment) =>
    element.scrollIntoView({ behavior: "smooth", block: alignment }), block);
  await hold(0.8);
}

function prepWeights(rows, cost, original) {
  const gap = (weights) => rows.reduce((sum, [left, right], index) =>
    sum + (left - right) * weights[index], 0);
  let best;
  function consider(weights, index) {
    if (index === rows.length) {
      const before = gap(weights);
      const after = gap(weights.map((weight, i) => i === cost ? 5 : weight));
      if (before * after >= 0) return;
      const changes = weights.reduce((total, weight, i) => total + Math.abs(weight - original[i]), 0);
      if (!best || changes < best.changes) best = { weights, changes };
      return;
    }
    for (let weight = 0; weight <= (index === cost ? 4 : 5); weight++) {
      consider([...weights, weight], index + 1);
    }
  }
  consider([], 0);
  assert(best, "This live comparison did not generate a trade-off that can flip by raising cost alone.");
  return best.weights;
}

async function record(browser, rawDir) {
  const context = await browser.newContext({ viewport, recordVideo: { dir: rawDir, size: viewport } });
  const start = performance.now();
  const page = await context.newPage();
  const video = page.video();
  const mark = () => (performance.now() - start) / 1000;
  const cuts = [];
  let from = 0;
  const cut = (caption, target, mobile = false, end = mark()) => {
    cuts.push({ from, end, caption, target, mobile });
    from = end;
  };
  const errors = [];
  let requests = 0;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/decision") requests++; });

  try {
    await page.goto(process.env.APP_URL || "http://127.0.0.1:5173");
    await page.addStyleTag({ content: ".skeleton-lines i, .skeleton-winner > div:first-child, .spinner { animation-timing-function: steps(8); }" });
    const status = page.locator(".generation-state");
    const winner = page.getByTestId("winner");
    const workspace = page.getByRole("region", { name: "Decision workspace" });
    const example = page.getByRole("button", { name: "Jakarta vs Bali" });
    await expect(example).toBeVisible();
    await page.evaluate(() => {
      const pointer = document.createElement("div");
      pointer.style.cssText = "position:fixed;z-index:9999;width:20px;height:20px;border:2px solid #d5f686;border-radius:50%;box-shadow:0 0 0 2px #111;pointer-events:none;opacity:0;transform:translate(-50%,-50%)";
      document.body.append(pointer);
      window.addEventListener("mousemove", (event) => {
        Object.assign(pointer.style, { left: event.clientX + "px", top: event.clientY + "px", opacity: "1" });
      });
      window.addEventListener("mousedown", () => { pointer.style.background = "#d5f68680"; });
      window.addEventListener("mouseup", () => { pointer.style.background = "transparent"; });
    });
    await hold(6);
    await aim(page, example);
    await hold(1);
    cut("Decision Desk  |  Less chat. Better choices.");
    await page.mouse.down();
    await hold(0.15);
    await page.mouse.up();
    await expect(status).toHaveText(/Building workspace/);
    await hold(1);
    cut("Pick a real decision  |  Jakarta or Bali?");
    await expect(status).toHaveText(/Ready to explore/, { timeout: modelTimeout });
    cut("OpenUI streams the workspace  |  Wait condensed", 4.5);
    await expect(workspace).toBeVisible();
    await hold(6);

    const costSlider = page.getByRole("slider", { name: /cost|budget|affordab|expense|price|spend/i }).first();
    const sliders = workspace.getByRole("slider");
    const weights = await sliders.evaluateAll((inputs) => inputs.map((input) => Number(input.value)));
    const cost = await costSlider.evaluate((input) => Number(input.id.split("-").at(-1)));
    const names = (await workspace.locator("thead th").allTextContents()).slice(1);
    assert.equal(names.length, 2, "The Jakarta/Bali demo needs exactly two options.");
    const rows = await workspace.locator("tbody tr").evaluateAll((elements) => elements.map((row) =>
      Array.from(row.querySelectorAll("td"), (cell) => Number(cell.textContent.trim()))));
    const setup = prepWeights(rows, cost, weights);
    await scrollTo(page.getByRole("region", { name: "Current result" }));
    cut("A live recommendation, weighted matrix, and scores");
    for (let i = 0; i < setup.length; i++) {
      if (setup[i] === weights[i]) continue;
      const slider = sliders.nth(i);
      await aim(page, slider);
      await slider.press("Home");
      for (let weight = 0; weight < setup[i]; weight++) await slider.press("ArrowRight");
      await hold(0.3);
    }
    const before = await winner.innerText();
    assert(names.includes(before), "Expected a front-runner before the cost drag.");
    await costSlider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await costSlider.boundingBox();
    const cy = y + height / 2;
    await page.mouse.move(x + 7 + (width - 14) * setup[cost] / 5, cy, { steps: 15 });
    await hold(2);
    await page.mouse.down();
    for (let step = 1; step <= 12; step++) {
      await page.mouse.move(x + 7 + (width - 14) * (setup[cost] + (5 - setup[cost]) * step / 12) / 5, cy);
      await hold(0.12);
    }
    await page.mouse.up();
    await expect(costSlider).toHaveValue("5");
    await expect(winner).toHaveText(names.find((name) => name !== before));
    assert.equal(requests, 1, "Re-ranking must not call the model.");
    await hold(5);
    cut("Drag the cost weight. New winner, no model call.");

    const cards = page.getByRole("region", { name: "Option cards" });
    await scrollTo(cards);
    await hold(6);
    cut("Compare the pros and cons behind the scores");
    const framing = await page.locator(".workspace-title p").innerText();
    const refine = page.getByRole("textbox", { name: "Refine the decision" });
    await scrollTo(refine, "center");
    await aim(page, refine);
    await refine.click();
    await refine.pressSequentially("I have video calls every morning, so account for backup internet and quiet workspaces.", { delay: 45 });
    await hold(2);
    await aim(page, page.getByRole("button", { name: "Apply" }));
    cut("Add a constraint  |  Quiet spaces and backup internet");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(status).toHaveText(/Applying refinement/);
    await scrollTo(page.locator(".workspace-meta"));
    await expect(status).toHaveText(/Refined · v2/, { timeout: modelTimeout });
    cut("Applying a patch to the same workspace  |  Wait condensed", 4.5);
    await expect(page.locator(".workspace-title p")).not.toHaveText(framing);
    await expect(page.locator(".workspace-title p")).toHaveText(/video|internet|quiet|calls/i);
    for (let i = 0; i < setup.length; i++) {
      await expect(sliders.nth(i)).toHaveValue(String(i === cost ? 5 : setup[i]));
    }
    assert.equal(requests, 2);
    await hold(7);
    cut("Refined in place. Your weights stay put.");

    await page.setViewportSize({ width: mobileWidth, height: viewport.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(winner).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), mobileWidth);
    await hold(0.5);
    from = mark();
    await hold(3);
    await scrollTo(page.getByRole("heading", { name: "What matters most" }));
    await hold(4);
    cut("Decision Desk  |  The same live workspace on mobile", undefined, true, mark() - 0.35);
    assert.deepEqual(errors, [], "Chrome console and page errors");
    console.log(`Chrome: ${errors.length} console/page errors; ${requests} inference requests; winner changed from ${before} during the cost drag.`);
  } finally {
    await context.close();
  }
  return { source: await video.path(), cuts };
}

function encode(source, cuts) {
  const filters = cuts.map(({ from, end, caption, target, mobile }, index) => {
    const scale = target ? Math.min(1, target / (end - from)) : 1;
    const crop = mobile ? `,crop=${mobileWidth}:720:0:0` : "";
    return `[0:v]trim=start=${from.toFixed(3)}:end=${end.toFixed(3)},setpts=${scale.toFixed(5)}*(PTS-STARTPTS),fps=30${crop},scale=-2:675,pad=1280:720:(ow-iw)/2:0:0x101513,setsar=1,drawtext=fontcolor=white:fontsize=24:x=(w-tw)/2:y=675+(45-th)/2:text='${caption}'[shot${index}]`;
  });
  filters.push(cuts.map((_, index) => `[shot${index}]`).join("") + `concat=n=${cuts.length}:v=1:a=0[out]`);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", source,
    "-filter_complex_threads", "2", "-filter_complex", filters.join(";"), "-map", "[out]",
    "-c:v", "libx264", "-threads", "2", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", output], { stdio: "inherit" });
}

await mkdir(dirname(output), { recursive: true });
const rawDir = await mkdtemp(join(docs, ".demo-"));
try {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
  let recording;
  try {
    recording = await record(browser, rawDir);
  } finally {
    await browser.close();
  }
  encode(recording.source, recording.cuts);
  console.log(`Saved ${output}`);
} finally {
  await rm(rawDir, { recursive: true, force: true });
}
