import { createParser, mergeStatements } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { criterionSchema, optionSchema } from "./decision";
import { decisionLibrary } from "./library";

const parser = createParser(decisionLibrary.toJSONSchema(), "Desk");
const propsSchema = z.object({
  title: z.string().trim().min(1),
  framing: z.string().trim().min(1),
  criteria: z.array(criterionSchema).min(3).max(4),
  options: z.array(optionSchema).min(2).max(3),
  weights: z.object({ k: z.literal("StateRef"), n: z.literal("$weights") }),
});

export function completeProgram(previous: string | undefined, output: string) {
  const patch = output.trim();
  if (!patch) throw new Error("Empty workspace");
  const program = previous ? mergeStatements(previous, patch) : patch;
  const { root, meta, stateDeclarations } = parser.parse(program);
  if (root?.typeName !== "Desk" || root.partial || meta.incomplete || meta.unresolved.length || meta.errors.length) {
    throw new Error("Incomplete workspace");
  }
  const { criteria, options } = propsSchema.parse(root.props);
  const weights = z.array(z.number().int().min(0).max(5)).parse(stateDeclarations.$weights);
  if (weights.length !== criteria.length || options.some((option) =>
    option.scores.length !== criteria.length || option.scores.some((score) => score < 0 || score > 10))) {
    throw new Error("Inconsistent workspace scores");
  }
  if (previous) {
    const prior = propsSchema.parse(parser.parse(previous).root?.props);
    if (prior.criteria.length !== criteria.length || prior.criteria.some((criterion, index) => criterion.name !== criteria[index].name)) {
      throw new Error("Refinement changed the criterion mapping");
    }
  }
  return program;
}
