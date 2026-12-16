import { z } from "zod/v4";

export const requestSchema = z.object({
  decision: z.string().trim().min(5).max(450),
  refinement: z.string().trim().min(3).max(400).optional(),
  previous: z.string().min(1).max(16_000).optional(),
}).refine(({ refinement, previous }) => Boolean(refinement) === Boolean(previous));

export type DecisionRequest = z.infer<typeof requestSchema>;

export async function* readLines(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) yield line.replace(/\r$/, "");
    }
    pending += decoder.decode();
    if (pending) yield pending.replace(/\r$/, "");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
