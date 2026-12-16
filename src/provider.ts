export const FREE_MODEL = "google/gemini-4-hydrogen-free";

export function configureProvider(env: NodeJS.ProcessEnv) {
  if (env.LLM_BASE_URL || env.LLM_MODEL) {
    if (!env.LLM_BASE_URL || !env.LLM_MODEL) {
      throw new Error("Local mode needs both LLM_BASE_URL and LLM_MODEL.");
    }
    let url: URL;
    try {
      url = new URL(env.LLM_BASE_URL);
    } catch {
      throw new Error("LLM_BASE_URL must be a loopback HTTP URL ending in /v1.");
    }
    if (!["http:", "https:"].includes(url.protocol) ||
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname.replace(/\/$/, "") !== "/v1" || url.username || url.password || url.search || url.hash) {
      throw new Error("LLM_BASE_URL must be a loopback HTTP URL ending in /v1.");
    }
    return { baseURL: url.href.replace(/\/$/, ""), model: env.LLM_MODEL, local: true as const };
  }

  const apiKey = env.THESYS_API_KEY?.trim();
  if (!apiKey) throw new Error("No inference configured. Set THESYS_API_KEY or start a local model.");
  return { baseURL: "https://api.thesys.dev/v1", model: FREE_MODEL, apiKey, local: false as const };
}
