import assert from "node:assert/strict";
import { test } from "node:test";
import { rankOptions } from "../src/decision";
import { makeMessages } from "../src/prompt";
import { completeProgram } from "../src/program";
import { configureProvider, FREE_MODEL } from "../src/provider";

const criteria = [{ name: "Speed", hint: "" }, { name: "Cost", hint: "" }];
const options = [
  { name: "Rail", label: "", scores: [9, 4], pros: [], cons: [] },
  { name: "Bus", label: "", scores: [5, 9], pros: [], cons: [] },
];

test("ranking flips after prioritizing speed, without changing the source scores", () => {
  assert.equal(rankOptions(options, criteria, [3, 3])[0].option.name, "Bus");
  assert.deepEqual(rankOptions(options, criteria, [5, 0]).map(({ option, score }) => [option.name, score]), [["Rail", 90], ["Bus", 50]]);
  assert.deepEqual(rankOptions(options, criteria, [0, 0]).map(({ score }) => score), [null, null]);
});

test("Gateway only selects the explicit free model, or can use a keyless loopback override", () => {
  assert.equal(configureProvider({ THESYS_API_KEY: "test-only" }).model, FREE_MODEL);
  assert.deepEqual(configureProvider({ LLM_BASE_URL: "http://127.0.0.1:8080/v1/", LLM_MODEL: "qwen-local", THESYS_API_KEY: "test-only" }),
    { baseURL: "http://127.0.0.1:8080/v1", model: "qwen-local", local: true });
  assert.throws(() => configureProvider({ LLM_BASE_URL: "https://some-provider.com/v1", LLM_MODEL: "premium" }), /loopback/);
  assert.throws(() => configureProvider({ LLM_MODEL: "qwen-local" }), /both/);
});

test("OpenUI patches keep the workspace and reject a changed criterion mapping", () => {
  const sample = makeMessages({ decision: "Pick a commute" }, true)[0].content.split("Example:\n")[1];
  const initial = completeProgram(undefined, sample);
  const refined = completeProgram(initial, 'framing = "Compare routes during rush hour."');
  assert.match(refined, /Compare routes during rush hour/);
  assert.match(refined, /o1 = .*City bus/);
  assert.match(refined, /\$weights = \[3, 3, 3\]/);
  assert.throws(() => completeProgram(initial, 'c2 = {name: "Capacity", hint: "Number of seats"}'), /criterion mapping/);
});
