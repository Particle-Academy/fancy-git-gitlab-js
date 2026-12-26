/**
 * The rules every fancy-git adapter shares, in PHP, Node and Python: a draft is
 * opened as a draft, no state means every state, and a page size is always one
 * the host takes.
 */
import { describe, expect, it } from "vitest";
import { GitLabProvider } from "../src/index.js";
import { FakeGitLab, TOKEN } from "./support/fake-gitlab.js";

const REF = { provider: "gitlab" as const, owner: "group", name: "app" };
const MR = { id: 1, iid: 1, title: "T", state: "opened", web_url: "x", source_branch: "f", target_branch: "main" };

async function sentTitle(title: string, draft: unknown): Promise<string> {
  const gitlab = new FakeGitLab([FakeGitLab.json(MR, 201)]);
  await new GitLabProvider({ token: TOKEN, fetch: gitlab.fetch }).createReview(REF, { title, sourceBranch: "f", targetBranch: "main", draft: draft as boolean });
  return JSON.parse(gitlab.request().body).title;
}

async function sentQuery(query: Record<string, unknown>): Promise<Record<string, string>> {
  const gitlab = new FakeGitLab([FakeGitLab.json([])]);
  await new GitLabProvider({ token: TOKEN, fetch: gitlab.fetch }).listReviews(REF, query);
  return gitlab.query();
}

describe("a draft is marked in the title, which is where GitLab reads it", () => {
  it.each(["Add it", "Drafting a plan", "Fix the draft: list", "WIP: Add it"])("%s is marked", async (title) => {
    expect(await sentTitle(title, true)).toBe(`Draft: ${title}`);
  });

  it.each(["Draft: Add it", "draft: add it", "[Draft] Add it", "(draft) Add it", "  Draft: Add it"])("%s is not marked twice", async (title) => {
    expect(await sentTitle(title, true)).toBe(title);
  });

  it.each([undefined, false, null, "false"])("draft %s keeps the title", async (draft) => {
    expect(await sentTitle("Add it", draft)).toBe("Add it");
  });
});

describe("the review list", () => {
  it("lists every state when none is given, and the open ones for open and draft", async () => {
    expect(await sentQuery({})).toEqual({ per_page: "30" });
    expect(await sentQuery({ state: "open" })).toEqual({ state: "opened", per_page: "30" });
    expect(await sentQuery({ state: "draft" })).toEqual({ state: "opened", per_page: "30" });
  });

  it.each(["abc", "7x", "", true, Number.NaN, [5]])("a limit of %s is not a number, so it is the default", async (limit) => {
    expect((await sentQuery({ limit })).per_page).toBe("30");
  });

  it.each([
    [undefined, "30"],
    [null, "30"],
    [500, "100"],
    [Number.POSITIVE_INFINITY, "100"],
    [0, "1"],
    [-5, "1"],
    ["20", "20"],
    [7.9, "7"],
  ])("a limit of %s is held to %s", async (limit, perPage) => {
    expect((await sentQuery({ limit })).per_page).toBe(perPage);
  });
});
