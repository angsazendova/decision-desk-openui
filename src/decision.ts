import { z } from "zod/v4";

export const criterionSchema = z.object({
  name: z.string(),
  hint: z.string(),
});

export const optionSchema = z.object({
  name: z.string(),
  label: z.string(),
  scores: z.array(z.number()),
  pros: z.array(z.string()),
  cons: z.array(z.string()),
});

export type Criterion = z.infer<typeof criterionSchema>;
export type Option = z.infer<typeof optionSchema>;
export const DEFAULT_WEIGHT = 3;

export function weightAt(weights: number[] | undefined, index: number) {
  return Math.max(0, Math.min(5, weights?.[index] ?? DEFAULT_WEIGHT));
}

export function scoreAt(option: Option, index: number) {
  return Math.max(0, Math.min(10, option.scores?.[index] ?? 0));
}

export function rankOptions(options: Option[], criteria: Criterion[], weights: number[] | undefined) {
  const included = criteria
    .map((_, index) => index)
    .filter((index) => options.every((option) => Number.isFinite(option.scores?.[index])));
  const total = included.reduce((sum, index) => sum + weightAt(weights, index), 0);
  return options
    .map((option, index) => ({
      option,
      index,
      score: total > 0
        ? included.reduce((sum, i) => sum + weightAt(weights, i) * scoreAt(option, i), 0) / total * 10
        : null,
    }))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
