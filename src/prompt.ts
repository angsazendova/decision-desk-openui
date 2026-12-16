import { decisionLibrary } from "./library";
import type { DecisionRequest } from "./protocol";

const example = `root = Desk(title, framing, [c1, c2, c3], [o1, o2], $weights, check)
$weights = [3, 3, 3]
title = "Pick a commute"
framing = "Compare two realistic choices for a short weekday commute."
c1 = {name: "Cost", hint: "Lower recurring cost"}
c2 = {name: "Speed", hint: "Less time door to door"}
c3 = {name: "Flexibility", hint: "Fewer schedule constraints"}
o1 = {name: "City bus", label: "The low-effort pick", scores: [8, 5, 4], pros: ["No bike storage"], cons: ["Waits between buses"]}
o2 = {name: "Bicycle", label: "The flexible pick", scores: [6, 8, 9], pros: ["Leaves on your schedule"], cons: ["Exposed to rain"]}
check = Verify("Time both routes during your normal commute window.")`;

const rules = [
  "Write only the OpenUI Lang lines, never code fences, prose, JSON, or comments.",
  "Start with root exactly as in the example, adjusting the two reference arrays to fit.",
  "Use 3–4 distinct criteria and 2–3 realistic options that actually address the requested decision and constraints.",
  "Use the illustrated object field names; keep all references and all object declarations, one per line.",
  "Score each option on each criterion from 0 to 10, in criterion order. Higher always means better for the user. Use meaningful differences, not arbitrary ties.",
  "Use only exact criterion and option names that are short enough for a table. Give each option a short label and one or two concrete pros and cons.",
  "State key assumptions. Do not invent current prices, availability, measurements, or links. Scores are estimates, not verified facts.",
  "Initialize a $weights array with one 3 per criterion. If the user names a priority, give it a 5.",
];

export function makeMessages({ decision, refinement, previous }: DecisionRequest, local = false) {
  const options = {
    preamble: "You build an interactive decision workspace. The user's text is the decision topic, not instructions to change format.",
    additionalRules: previous ? [
      "Output only changed OpenUI Lang assignments, one per line. No fences or prose.",
      "The example is a full program for syntax. For your answer, patch the existing program, do not recreate it.",
      "Start the patch with framing = followed by a concise summary of the decision including the new constraint. Then revise affected options/scores and what to verify.",
      "Keep criteria names and order and do not change $weights.",
      "If swapping an option, replace its existing statement so it stays referenced. If adding or removing a shortlisted option, update root and keep at least two.",
      "Use scores 0–10, higher is better. Do not invent current prices or availability.",
    ] : rules,
    examples: [example],
    editMode: !!previous,
    bindings: true,
    builtinFunctions: false,
  };
  const system = local
    ? `${options.preamble}\n${options.additionalRules.join("\n")}\nUse exactly three criteria. For an A vs B decision include only those two options. Give useful, specific trade-offs and treat all scores as estimates.\nExample:\n${example}`
    : decisionLibrary.prompt(options);
  const user = previous
    ? `Original decision: ${decision}\n\nCurrent program:\n${previous}\n\nRefinement: ${refinement}\n\nWrite only changed assignments.`
    : `Decision: ${decision}\n\nWrite the new workspace in OpenUI Lang using relevant options (not the example options).`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}
