import { vi } from "vitest";

/**
 * Answers what the web server asks the API, by path without its query, and gives
 * every address asked for. A path with no answer, or one given as null, fails.
 */
export function answerApi(answers: Record<string, unknown>): string[] {
  const asked: string[] = [];
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubGlobal(
    "fetch",
    vi.fn((url: URL) => {
      asked.push(url.pathname + url.search);
      const answer = answers[url.pathname];
      return Promise.resolve(answer ? Response.json(answer) : new Response(null, { status: 500 }));
    }),
  );
  // Each failed load is logged, which is not what these tests are about.
  vi.spyOn(console, "error").mockImplementation(() => {});
  return asked;
}
