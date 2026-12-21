import { describe, expect, it } from "vitest";
import { GitError } from "@particle-academy/fancy-git";
import { GitLabClient } from "../src/index.js";
import { FakeGitLab } from "./support/fake-gitlab.js";

/**
 * A server, or a proxy in front of it, that echoes the request's credential back
 * must not get it into an error message. The token here has no recognisable
 * shape, so fancy-git's generic redaction (which knows `glpat-`) cannot stand in
 * for the client's own scrub of the exact token it holds. The PHP twin and the
 * Python port hold the same cases.
 */

const OPAQUE = "Zq7Lm2Vx9Pw4-opaque";

async function caught(call: () => Promise<unknown>): Promise<GitError> {
  try {
    await call();
  } catch (error) {
    expect(error).toBeInstanceOf(GitError);
    return error as GitError;
  }
  throw new Error("Expected a GitError, and none was thrown.");
}

function client(gitlab: FakeGitLab): GitLabClient {
  return new GitLabClient({ token: OPAQUE, fetch: gitlab.fetch });
}

describe("the token is scrubbed from every message built from a response", () => {
  for (const [label, body, status] of [
    ["message", { message: `bad ${OPAQUE}` }, 401],
    ["message list", { message: { token: [`is ${OPAQUE}`] } }, 400],
    ["error_description", { error_description: `saw ${OPAQUE}` }, 403],
    ["error", { error: `${OPAQUE}${OPAQUE}` }, 429],
  ] as const) {
    it(`an error body (${label}) that echoes the token`, async () => {
      const error = await caught(() => client(new FakeGitLab([FakeGitLab.json(body, status)])).post("projects", { name: "x" }));
      expect(error.message).not.toContain(OPAQUE);
      expect(error.message).toContain("[REDACTED]");
    });
  }

  it("no prefix of the token survives the 500-character cut", async () => {
    const gitlab = new FakeGitLab([FakeGitLab.json({ message: "x".repeat(495) + OPAQUE }, 401)]);
    expect((await caught(() => client(gitlab).post("projects", {}))).message).not.toContain("Zq7Lm");
  });

  it("a network failure that names the token", async () => {
    const gitlab = new FakeGitLab([new TypeError(`fetch failed: ${OPAQUE}`, { cause: new Error(`proxy saw PRIVATE-TOKEN ${OPAQUE}`) })]);
    const error = await caught(() => client(gitlab).post("projects", {}));
    expect(error.message).not.toContain(OPAQUE);
  });

  it("a non-JSON answer whose Content-Type echoes the token", async () => {
    const gitlab = new FakeGitLab([new Response("<html>", { status: 200, headers: { "content-type": `text/html; t=${OPAQUE}` } })]);
    expect((await caught(() => client(gitlab).get("projects"))).message).not.toContain(OPAQUE);
  });
});
