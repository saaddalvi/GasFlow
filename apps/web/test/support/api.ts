import { vi } from "vitest";

/**
 * Answers what the web server asks the API, or a screen the web app, by path without its query, and gives
 * every address asked for. A path with no answer, or one given as null, fails. An answer
 * given as a promise is held back until that settles.
 */
export function answerApi(answers: Record<string, unknown>): string[] {
  const asked: string[] = [];
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (address: URL | string) => {
      // A screen asks this web app by path alone.
      const url = new URL(address, "http://web.test");
      asked.push(url.pathname + url.search);
      const answer = await answers[url.pathname];
      return answer ? Response.json(answer) : new Response(null, { status: 500 });
    }),
  );
  // Each failed load is logged, which is not what these tests are about.
  vi.spyOn(console, "error").mockImplementation(() => {});
  return asked;
}
